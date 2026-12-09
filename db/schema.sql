-- =====================================================================
--  OPD Wait Center เขตสุขภาพที่ 10 — PostgreSQL 16 schema
--  ใช้ร่วมกับ Data Dictionary และเว็บแอป OPD Wait Center
--
--  วิธีใช้:  createdb opd_wait
--            psql -d opd_wait -f opd_wait_center_schema.sql
--
--  ทั้งไฟล์รันซ้ำได้ (idempotent) ยกเว้นส่วน pg_cron ท้ายไฟล์ที่ต้องเปิดเอง
-- =====================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;          -- สำหรับแฮช API key

CREATE SCHEMA IF NOT EXISTS opd;
SET search_path = opd, public;

-- ---------------------------------------------------------------------
-- 1) ตารางอ้างอิง
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ref_hospital (
  hcode        char(5)     PRIMARY KEY CHECK (hcode ~ '^[0-9]{5}$'),
  name         text        NOT NULL,
  province     text        NOT NULL,
  his_type     varchar(20),
  api_key_hash text        NOT NULL,              -- encode(digest(key,'sha256'),'hex')
  active       boolean     NOT NULL DEFAULT true,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ref_clinic (
  clinic_code varchar(10) PRIMARY KEY,
  name_th     text        NOT NULL,
  note        text,
  slot_enabled boolean    NOT NULL DEFAULT true   -- WALKIN = false
);

INSERT INTO ref_clinic (clinic_code, name_th, note, slot_enabled) VALUES
  ('MED',    'อายุรกรรม',            'อายุรกรรมทั่วไปและอนุสาขา', true),
  ('SURG',   'ศัลยกรรม',             'ศัลยกรรมทั่วไปและอนุสาขา',  true),
  ('ORTHO',  'ศัลยกรรมกระดูก',       NULL,                       true),
  ('ENT',    'หู คอ จมูก',           NULL,                       true),
  ('EYE',    'จักษุ',                NULL,                       true),
  ('OBG',    'สูติ-นรีเวช',          'รวม ANC',                  true),
  ('PED',    'กุมารเวช',             'รวม WCC',                  true),
  ('NCD',    'คลินิกโรคเรื้อรัง',     'เบาหวาน ความดัน',          true),
  ('WALKIN', 'ตรวจโรคทั่วไป',         'ผู้ป่วยไม่มีนัด',            false),
  ('DENT',   'ทันตกรรม',             NULL,                       true)
ON CONFLICT (clinic_code) DO UPDATE
  SET name_th = EXCLUDED.name_th, note = EXCLUDED.note, slot_enabled = EXCLUDED.slot_enabled;

CREATE TABLE IF NOT EXISTS map_clinic (
  hcode        char(5)     NOT NULL REFERENCES ref_hospital ON UPDATE CASCADE,
  local_clinic varchar(20) NOT NULL,
  clinic_code  varchar(10) NOT NULL REFERENCES ref_clinic,
  PRIMARY KEY (hcode, local_clinic)
);

-- ---------------------------------------------------------------------
-- 2) opd_visit — ข้อมูลรายครั้ง แบ่ง partition รายเดือน
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS opd_visit (
  hcode          char(5)     NOT NULL REFERENCES ref_hospital ON UPDATE CASCADE,
  visit_date     date        NOT NULL,
  visit_id       varchar(64) NOT NULL CHECK (length(visit_id) >= 16),
  clinic_code    varchar(10) NOT NULL REFERENCES ref_clinic,
  local_clinic   varchar(20),
  visit_type     char(1)     NOT NULL CHECK (visit_type IN ('A','W','R')),
  appt_time      time,
  register_time  time        NOT NULL CHECK (register_time BETWEEN '05:00' AND '20:00'),
  arrive_time    time,
  screen_start   time        NOT NULL,
  screen_end     time        NOT NULL,
  doctor_start   time        NOT NULL,
  doctor_end     time        NOT NULL,
  rx_time        time,
  discharge_time time,
  his_type       varchar(20),
  received_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (hcode, visit_date, visit_id, clinic_code),
  CONSTRAINT appt_required  CHECK (visit_type <> 'A' OR appt_time IS NOT NULL),
  CONSTRAINT time_sequence  CHECK (register_time <= screen_start
                               AND screen_start  <= screen_end
                               AND screen_end    <= doctor_start
                               AND doctor_start  <= doctor_end),
  CONSTRAINT arrive_before  CHECK (arrive_time    IS NULL OR arrive_time    <= register_time),
  CONSTRAINT rx_after       CHECK (rx_time        IS NULL OR rx_time        >= doctor_end),
  CONSTRAINT discharge_after CHECK (discharge_time IS NULL OR discharge_time >= doctor_end)
) PARTITION BY RANGE (visit_date);

CREATE TABLE IF NOT EXISTS opd_visit_default PARTITION OF opd_visit DEFAULT;

-- สร้าง partition ของเดือนที่ระบุ (เรียกซ้ำได้)
CREATE OR REPLACE FUNCTION create_opd_partition(p_month date)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  m_start date := date_trunc('month', p_month)::date;
  m_end   date := (date_trunc('month', p_month) + interval '1 month')::date;
  t_name  text := format('opd_visit_%s', to_char(m_start, 'YYYY_MM'));
BEGIN
  IF to_regclass('opd.' || t_name) IS NULL THEN
    EXECUTE format('CREATE TABLE opd.%I PARTITION OF opd.opd_visit FOR VALUES FROM (%L) TO (%L)',
                   t_name, m_start, m_end);
  END IF;
END $$;

-- เตรียม partition ต.ค. 2569 – ธ.ค. 2570 (ปีงบ 2570 + 3 เดือน)
DO $$
DECLARE d date;
BEGIN
  FOR d IN SELECT generate_series('2026-10-01'::date, '2027-12-01'::date, interval '1 month')::date LOOP
    PERFORM opd.create_opd_partition(d);
  END LOOP;
END $$;

CREATE INDEX IF NOT EXISTS opd_visit_clinic_idx ON opd_visit (clinic_code, visit_date);
CREATE INDEX IF NOT EXISTS opd_visit_recv_idx   ON opd_visit (received_at);
CREATE INDEX IF NOT EXISTS opd_visit_date_idx   ON opd_visit (visit_date, hcode);

-- ---------------------------------------------------------------------
-- 3) clinic_slot — สล็อตนัด (DoQ ระดับเขต)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS clinic_slot (
  hcode        char(5)     NOT NULL REFERENCES ref_hospital ON UPDATE CASCADE,
  clinic_code  varchar(10) NOT NULL REFERENCES ref_clinic,
  slot_date    date        NOT NULL,
  slot_start   time        NOT NULL CHECK (extract(minute FROM slot_start) IN (0,30)),
  slot_minutes smallint    NOT NULL CHECK (slot_minutes IN (30,60)),
  capacity     int         NOT NULL CHECK (capacity >= 0),
  booked       int         NOT NULL CHECK (booked >= 0),
  doctor_count int         CHECK (doctor_count >= 0),
  open_region  boolean     NOT NULL DEFAULT false,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (hcode, clinic_code, slot_date, slot_start),
  CONSTRAINT booked_le_capacity CHECK (booked <= capacity)
);
CREATE INDEX IF NOT EXISTS clinic_slot_find_idx
  ON clinic_slot (clinic_code, slot_date) WHERE open_region;

-- ---------------------------------------------------------------------
-- 4) submit_log — บันทึกทุกการส่ง
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS submit_log (
  id          bigserial   PRIMARY KEY,
  hcode       char(5)     NOT NULL,
  dataset     text        NOT NULL CHECK (dataset IN ('opd_visit','clinic_slot')),
  rows_in     int         NOT NULL,
  rows_ok     int         NOT NULL,
  rows_err    int         NOT NULL,
  errors      jsonb,                                  -- [{"row":14,"msg":["..."]}]
  received_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS submit_log_h_idx ON submit_log (hcode, received_at DESC);

-- ---------------------------------------------------------------------
-- 5) ฟังก์ชันรับข้อมูลจาก API (upsert แบบ batch จาก JSON array)
--    API ต้องตรวจตามกติกา R1–R11 ก่อน ส่งเข้าฟังก์ชันเฉพาะแถวที่ผ่าน
--    ถ้ามีแถวผิด CHECK หลุดมา ทั้ง batch จะ rollback
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION upsert_opd_visits(p_hcode char(5), p_his text, p_rows jsonb)
RETURNS int LANGUAGE sql AS $$
  WITH ins AS (
    INSERT INTO opd.opd_visit AS v (
      hcode, visit_date, visit_id, clinic_code, local_clinic, visit_type,
      appt_time, register_time, arrive_time, screen_start, screen_end,
      doctor_start, doctor_end, rx_time, discharge_time, his_type)
    SELECT p_hcode, r.visit_date, r.visit_id, r.clinic_code, r.local_clinic, r.visit_type,
           r.appt_time, r.register_time, r.arrive_time, r.screen_start, r.screen_end,
           r.doctor_start, r.doctor_end, r.rx_time, r.discharge_time, coalesce(r.his_type, p_his)
    FROM jsonb_to_recordset(p_rows) AS r(
      visit_date date, visit_id text, clinic_code text, local_clinic text, visit_type char(1),
      appt_time time, register_time time, arrive_time time, screen_start time, screen_end time,
      doctor_start time, doctor_end time, rx_time time, discharge_time time, his_type text)
    ON CONFLICT (hcode, visit_date, visit_id, clinic_code) DO UPDATE SET
      local_clinic = EXCLUDED.local_clinic,   visit_type     = EXCLUDED.visit_type,
      appt_time    = EXCLUDED.appt_time,      register_time  = EXCLUDED.register_time,
      arrive_time  = EXCLUDED.arrive_time,    screen_start   = EXCLUDED.screen_start,
      screen_end   = EXCLUDED.screen_end,     doctor_start   = EXCLUDED.doctor_start,
      doctor_end   = EXCLUDED.doctor_end,     rx_time        = EXCLUDED.rx_time,
      discharge_time = EXCLUDED.discharge_time, his_type     = EXCLUDED.his_type,
      received_at  = now()
    RETURNING 1)
  SELECT count(*)::int FROM ins;
$$;

CREATE OR REPLACE FUNCTION upsert_clinic_slots(p_hcode char(5), p_rows jsonb)
RETURNS int LANGUAGE sql AS $$
  WITH ins AS (
    INSERT INTO opd.clinic_slot (hcode, clinic_code, slot_date, slot_start, slot_minutes,
                                 capacity, booked, doctor_count, open_region)
    SELECT p_hcode, r.clinic_code, r.slot_date, r.slot_start, r.slot_minutes,
           r.capacity, r.booked, r.doctor_count, coalesce(r.open_region, 0) = 1
    FROM jsonb_to_recordset(p_rows) AS r(
      clinic_code text, slot_date date, slot_start time, slot_minutes smallint,
      capacity int, booked int, doctor_count int, open_region int)
    ON CONFLICT (hcode, clinic_code, slot_date, slot_start) DO UPDATE SET
      slot_minutes = EXCLUDED.slot_minutes, capacity    = EXCLUDED.capacity,
      booked       = EXCLUDED.booked,       doctor_count = EXCLUDED.doctor_count,
      open_region  = EXCLUDED.open_region,  updated_at  = now()
    RETURNING 1)
  SELECT count(*)::int FROM ins;
$$;

-- ตรวจ API key: คืน true ถ้า key ตรงกับ รพ. ที่ active
CREATE OR REPLACE FUNCTION check_api_key(p_hcode char(5), p_key text)
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM opd.ref_hospital
                 WHERE hcode = p_hcode AND active
                   AND api_key_hash = encode(digest(p_key, 'sha256'), 'hex'));
$$;

-- ---------------------------------------------------------------------
-- 6) ตัวชี้วัดรายครั้ง
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_opd_wait AS
SELECT v.*,
  extract(hour FROM v.register_time)::int                         AS reg_hour,
  GREATEST(v.register_time,
           CASE WHEN v.visit_type = 'A' THEN v.appt_time END)      AS t0,
  CASE WHEN v.visit_type = 'A' AND v.appt_time > v.register_time
       THEN extract(epoch FROM v.appt_time - v.register_time) / 60
       ELSE 0 END                                                  AS early_min,
  extract(epoch FROM v.screen_start - v.register_time) / 60        AS q_screen_min,
  extract(epoch FROM v.screen_end   - v.screen_start)  / 60        AS screen_min,
  extract(epoch FROM v.doctor_start - v.screen_end)    / 60        AS q_doctor_min,
  extract(epoch FROM v.doctor_end   - v.doctor_start)  / 60        AS consult_min,
  extract(epoch FROM v.discharge_time - v.doctor_end)  / 60        AS after_doctor_min,
  -- KPI นับถึงเริ่มพบแพทย์
  -- ได้พบแพทย์ก่อนเวลานัด = รอ 0 นาที
  GREATEST(0, extract(epoch FROM v.doctor_start - GREATEST(v.register_time,
          CASE WHEN v.visit_type = 'A' THEN v.appt_time END)) / 60) AS wait_doc_min,
  -- KPI นับถึงออกจาก OPD (NULL ถ้าไม่มี discharge_time)
  GREATEST(0, extract(epoch FROM v.discharge_time - GREATEST(v.register_time,
          CASE WHEN v.visit_type = 'A' THEN v.appt_time END)) / 60) AS wait_out_min
FROM opd.opd_visit v;

-- ---------------------------------------------------------------------
-- 7) Hot Map สรุป รพ. × คลินิก × ชั่วโมงเปิดบัตร × วัน
--    เก็บรายวันเพื่อกรองช่วงวันที่ได้ แล้วค่อยรวมเป็นเดือนใน v_hotmap_month
-- ---------------------------------------------------------------------
DROP MATERIALIZED VIEW IF EXISTS mv_hotmap CASCADE;
CREATE MATERIALIZED VIEW mv_hotmap AS
SELECT hcode, clinic_code, visit_date, reg_hour,
  count(*) FILTER (WHERE wait_doc_min BETWEEN 0 AND 720)                     AS n_doc,
  percentile_cont(0.5) WITHIN GROUP (ORDER BY wait_doc_min)
    FILTER (WHERE wait_doc_min BETWEEN 0 AND 720)                            AS median_doc_min,
  percentile_cont(0.9) WITHIN GROUP (ORDER BY wait_doc_min)
    FILTER (WHERE wait_doc_min BETWEEN 0 AND 720)                            AS p90_doc_min,
  count(*) FILTER (WHERE wait_doc_min > 120 AND wait_doc_min <= 720)         AS over120_doc,
  count(*) FILTER (WHERE wait_out_min BETWEEN 0 AND 720)                     AS n_out,
  percentile_cont(0.5) WITHIN GROUP (ORDER BY wait_out_min)
    FILTER (WHERE wait_out_min BETWEEN 0 AND 720)                            AS median_out_min,
  percentile_cont(0.9) WITHIN GROUP (ORDER BY wait_out_min)
    FILTER (WHERE wait_out_min BETWEEN 0 AND 720)                            AS p90_out_min,
  count(*) FILTER (WHERE wait_out_min > 120 AND wait_out_min <= 720)         AS over120_out,
  percentile_cont(0.5) WITHIN GROUP (ORDER BY early_min)                     AS median_early_min,
  percentile_cont(0.5) WITHIN GROUP (ORDER BY q_screen_min)                  AS median_q_screen_min,
  percentile_cont(0.5) WITHIN GROUP (ORDER BY q_doctor_min)                  AS median_q_doctor_min,
  percentile_cont(0.5) WITHIN GROUP (ORDER BY after_doctor_min)              AS median_after_doctor_min
FROM v_opd_wait
GROUP BY hcode, clinic_code, visit_date, reg_hour;

CREATE UNIQUE INDEX mv_hotmap_pk ON mv_hotmap (hcode, clinic_code, visit_date, reg_hour);
CREATE INDEX mv_hotmap_date_idx ON mv_hotmap (visit_date);

-- รวมรายเดือน (มัธยฐานรายเดือนต้องคำนวณจากข้อมูลดิบ จึงอ่านจาก v_opd_wait)
CREATE OR REPLACE VIEW v_hotmap_month AS
SELECT hcode, clinic_code, date_trunc('month', visit_date)::date AS month, reg_hour,
  count(*)                                                               AS n,
  round(percentile_cont(0.5) WITHIN GROUP (ORDER BY wait_doc_min)::numeric, 1) AS median_doc_min,
  round(percentile_cont(0.9) WITHIN GROUP (ORDER BY wait_doc_min)::numeric, 1) AS p90_doc_min,
  round(100.0 * avg((wait_doc_min > 120)::int), 1)                       AS pct_over120_doc
FROM v_opd_wait
WHERE wait_doc_min BETWEEN 0 AND 720
GROUP BY 1, 2, 3, 4;

-- จัดลำดับคลินิกที่ต้องทำก่อน (ช่วง 30 วันล่าสุด)
CREATE OR REPLACE VIEW v_priority_30d AS
SELECT h.hcode, h.name AS hospital, c.clinic_code, c.name_th AS clinic,
  sum(m.n_doc)                                                           AS n,
  sum(m.over120_doc)                                                     AS priority_score,
  round(100.0 * sum(m.over120_doc) / nullif(sum(m.n_doc), 0), 1)         AS pct_over120,
  rank() OVER (PARTITION BY h.hcode ORDER BY sum(m.over120_doc) DESC)    AS rank_in_hospital
FROM mv_hotmap m
JOIN ref_hospital h USING (hcode)
JOIN ref_clinic   c USING (clinic_code)
WHERE m.visit_date >= current_date - 30
GROUP BY h.hcode, h.name, c.clinic_code, c.name_th;

-- สล็อตว่างทั้งเขต (ใช้กับ DoQ)
CREATE OR REPLACE VIEW v_slot_available AS
SELECT s.slot_date, s.slot_start, s.slot_minutes, s.clinic_code, c.name_th AS clinic,
       s.hcode, h.name AS hospital, h.province,
       s.capacity, s.booked, s.capacity - s.booked AS slot_left, s.doctor_count, s.updated_at
FROM clinic_slot s
JOIN ref_hospital h USING (hcode)
JOIN ref_clinic   c USING (clinic_code)
WHERE s.open_region AND h.active AND s.slot_date >= current_date;

-- สถานะการส่งของแต่ละ รพ. (R11: ไม่ส่งเกิน 2 วัน หรือแถวผิดเกิน 5%)
CREATE OR REPLACE VIEW v_submit_status AS
SELECT h.hcode, h.name, h.province, h.his_type,
  l.last_received,
  (current_date - l.last_received::date)                                 AS days_since,
  l.rows_in_7d, l.rows_err_7d,
  round(100.0 * l.rows_err_7d / nullif(l.rows_in_7d, 0), 1)              AS pct_err_7d,
  (l.last_received IS NULL OR current_date - l.last_received::date > 2
   OR 100.0 * l.rows_err_7d / nullif(l.rows_in_7d, 0) > 5)               AS need_alert
FROM ref_hospital h
LEFT JOIN LATERAL (
  SELECT max(received_at)                                                AS last_received,
         sum(rows_in)  FILTER (WHERE received_at > now() - interval '7 days') AS rows_in_7d,
         sum(rows_err) FILTER (WHERE received_at > now() - interval '7 days') AS rows_err_7d
  FROM submit_log s WHERE s.hcode = h.hcode AND s.dataset = 'opd_visit'
) l ON true
WHERE h.active;

-- งานประจำคืน: เตรียม partition เดือนหน้า + refresh Hot Map
CREATE OR REPLACE FUNCTION nightly_job()
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM opd.create_opd_partition((current_date + interval '1 month')::date);
  REFRESH MATERIALIZED VIEW CONCURRENTLY opd.mv_hotmap;
END $$;

-- ---------------------------------------------------------------------
-- 8) สิทธิ์ผู้ใช้ (role กลุ่ม ไม่มีรหัสผ่าน — สร้าง user login แล้ว GRANT เข้ากลุ่มเอง)
-- ---------------------------------------------------------------------
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'opd_api')       THEN CREATE ROLE opd_api NOLOGIN;       END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'opd_dashboard') THEN CREATE ROLE opd_dashboard NOLOGIN; END IF;
END $$;

GRANT USAGE ON SCHEMA opd TO opd_api, opd_dashboard;
GRANT SELECT ON ALL TABLES IN SCHEMA opd TO opd_dashboard;
GRANT SELECT ON ref_hospital, ref_clinic, map_clinic TO opd_api;
GRANT SELECT, INSERT, UPDATE ON opd_visit, clinic_slot TO opd_api;
GRANT INSERT ON submit_log TO opd_api;
GRANT USAGE ON SEQUENCE submit_log_id_seq TO opd_api;
GRANT EXECUTE ON FUNCTION upsert_opd_visits(char, text, jsonb), upsert_clinic_slots(char, jsonb),
                          check_api_key(char, text) TO opd_api;
REVOKE SELECT ON ref_hospital FROM opd_dashboard;             -- ไม่ให้เห็น api_key_hash
GRANT SELECT (hcode, name, province, his_type, active) ON ref_hospital TO opd_dashboard;

COMMIT;

-- =====================================================================
--  ส่วนที่รันเอง (ไม่อยู่ใน transaction ด้านบน)
-- =====================================================================

-- (ก) เพิ่มโรงพยาบาล — สร้าง key แบบสุ่ม แล้วเก็บเฉพาะแฮช
--   SELECT encode(gen_random_bytes(24), 'hex');   -- ได้ key ไปให้ รพ.
--   INSERT INTO opd.ref_hospital (hcode, name, province, his_type, api_key_hash)
--   VALUES ('xxxxx', 'ชื่อ รพ.', 'อุบลราชธานี', 'HOSxP',
--           encode(digest('<key ที่ได้>', 'sha256'), 'hex'));

-- (ข) map รหัสห้องตรวจ
--   INSERT INTO opd.map_clinic VALUES ('xxxxx', '011', 'MED'), ('xxxxx', '025', 'ENT');

-- (ค) นำเข้า CSV ตัวอย่าง (psql)
--   \copy opd.opd_visit (hcode,visit_date,visit_id,clinic_code,local_clinic,visit_type,appt_time,register_time,arrive_time,screen_start,screen_end,doctor_start,doctor_end,rx_time,discharge_time,his_type) FROM 'opd_visit_sample.csv' WITH (FORMAT csv, HEADER true)
--   \copy opd.clinic_slot (hcode,clinic_code,slot_date,slot_start,slot_minutes,capacity,booked,doctor_count,open_region) FROM 'clinic_slot_sample.csv' WITH (FORMAT csv, HEADER true)
--   SELECT opd.nightly_job();

-- (ง) ตั้งเวลา 23:00 น. ทุกคืนด้วย pg_cron
--   ต้องตั้ง shared_preload_libraries = 'pg_cron' และ cron.database_name ใน postgresql.conf ก่อน
--   CREATE EXTENSION IF NOT EXISTS pg_cron;
--   SELECT cron.schedule('opd-nightly', '0 23 * * *', 'SELECT opd.nightly_job()');
--   (ถ้าไม่ใช้ pg_cron: ตั้ง scheduled task ใน Coolify ให้รัน  psql -c "SELECT opd.nightly_job()")

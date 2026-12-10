# OPD Wait Center — เขตสุขภาพที่ 10

เว็บแอป Next.js และ API กลางสำหรับรับข้อมูลระยะเวลารอคอยผู้ป่วยนอก (OPD) จากทุกโรงพยาบาลในเขต แล้วแสดงผลเป็น

- **Hot Map** คลินิก × ชั่วโมงที่เปิดบัตร (มัธยฐาน, P90, % รอเกิน 120 นาที) และเวลาแยกขั้นตอน
- **ทำที่ไหนก่อน** จัดลำดับคลินิกตามจำนวนผู้ป่วยที่รอเกิน 120 นาที พร้อมบอกจุดคอขวด
- **สล็อตนัดทั้งเขต (DoQ)** สล็อตว่างที่ รพ. เปิดให้นัดข้ามโรงพยาบาล
- **สถานะการส่ง** รพ. ไหนไม่ส่งข้อมูลเกิน 2 วัน หรือมีแถวผิดเกิน 5%
- **ส่งข้อมูล** อัปโหลด CSV ตรวจในเบราว์เซอร์ แล้วส่งผ่าน API
- **API** หน้าอธิบายวิธีส่งข้อมูลสำหรับทีม IT ของโรงพยาบาล

ข้อมูลไม่มี HN, CID หรือชื่อผู้ป่วย ใช้ `visit_id` ที่แฮชจาก VN แทน (PDPA)

## โครงสร้าง

```
app/                หน้าเว็บ (App Router) และ API route
  api/v1/...        opd-visits, clinic-slots, hotmap, priority, slots, status, ref, jobs/nightly
components/         HotMap, PriorityTable, SlotBoard, Uploader, PasswordInput (ช่อง API key มีปุ่มรูปตา)
lib/validate.ts     กติกาตรวจข้อมูล R1–R10 ใช้ร่วมกันทั้ง browser และ server
lib/ingest.ts       รับข้อมูล ตรวจ บันทึก (upsert) และเขียน submit_log
db/schema.sql       PostgreSQL 16 schema ทั้งหมด (รันซ้ำได้)
scripts/            send-csv.mjs (ฝั่ง รพ.), add-hospital.mjs (ฝั่งส่วนกลาง)
sample/             CSV ตัวอย่าง (ข้อมูลจำลอง รหัส รพ. 99001–99006 เป็นรหัสสมมติ)
```

## รันบนเครื่องตัวเอง

ต้องมี Node.js 20 ขึ้นไป และ PostgreSQL 16

```bash
createdb opd_wait
DATABASE_URL=postgres://... npm run migrate   # หรือ psql -d opd_wait -f db/schema.sql

cp .env.example .env.local      # แก้ DATABASE_URL และ CRON_SECRET
npm install
npm run dev                     # http://localhost:3000
```

## Deploy บน Coolify

1. ใน Coolify สร้าง Resource ใหม่แบบ **Docker Compose** แล้วชี้มาที่ repo นี้ (ใช้ `docker-compose.yml`)
2. ตั้ง Environment Variables
   - `POSTGRES_PASSWORD` รหัสผ่านฐานข้อมูล (สุ่มยาว ๆ)
   - `CRON_SECRET` อย่างน้อย 16 ตัวอักษร
3. ตั้ง Domain ของ service `app` เป็น `https://<โดเมน>:3000` (ใส่ `:3000` เพื่อบอกพอร์ตภายใน) Coolify จะออกใบรับรอง HTTPS ให้เอง
4. Deploy — ทุกครั้งที่ service `app` เริ่มทำงาน จะรัน `scripts/migrate.mjs` สร้าง/อัปเดตตารางจาก `db/schema.sql` ให้เอง (รันซ้ำได้)
5. ตั้ง **Scheduled Task** ของ service `app` เวลา `0 23 * * *` ให้รันคำสั่ง

   ```bash
   node -e "fetch('http://127.0.0.1:3000/api/v1/jobs/nightly',{method:'POST',headers:{Authorization:'Bearer '+process.env.CRON_SECRET}}).then(r=>r.text()).then(console.log)"
   ```

   งานนี้สร้าง partition ของเดือนถัดไปและ refresh `mv_hotmap`

> พอร์ตฐานข้อมูลไม่ได้เปิดออกนอกเครื่อง ถ้าต้องเข้าไปดูข้อมูล ให้ใช้ Terminal ของ Coolify ที่ service `db`

## เพิ่มโรงพยาบาลและออก API key

รันในเครื่องที่เข้าถึงฐานข้อมูลได้ (หรือใน Terminal ของ service `app` บน Coolify)

```bash
DATABASE_URL=postgres://... node scripts/add-hospital.mjs \
  --hcode 12345 --name "รพ.ตัวอย่าง" --province อุบลราชธานี --his HOSxP
```

API key จะแสดงครั้งเดียว ฐานข้อมูลเก็บเฉพาะค่าแฮช SHA-256 ถ้าทำ key หาย ให้รันคำสั่งเดิมอีกครั้งเพื่อออก key ใหม่ (key เก่าใช้ไม่ได้ทันที)

จากนั้น map รหัสห้องตรวจของ รพ. เข้ารหัสกลาง

```sql
INSERT INTO opd.map_clinic VALUES ('12345', '011', 'MED'), ('12345', '025', 'ENT');
```

## ฝั่งโรงพยาบาล: ส่งข้อมูลทุกวัน

1. เขียน query ดึงข้อมูลจาก HIS ให้ได้คอลัมน์ตาม Data Dictionary แล้วบันทึกเป็น CSV (ย้อนหลัง 3 วัน)
2. ส่งด้วยสคริปต์ (Node 18 ขึ้นไป ไม่ต้องติดตั้งอะไรเพิ่ม)

   ```bash
   OPD_API_KEY=<key> node scripts/send-csv.mjs --url https://<โดเมน> \
     --hcode 12345 --type visit --file opd_visit.csv --his HOSxP
   ```

   หรือส่งด้วย `curl` ตามตัวอย่างในหน้า `/docs`
3. ตั้ง cron ของเครื่องที่ รพ. ให้รันหลัง 20:00 น. ทุกวัน

ผลตอบกลับ: `200` ผ่านทุกแถว, `207` ผ่านบางแถว (แถวที่ผ่านบันทึกแล้ว), `401` key ผิด, `413` เกิน 5,000 แถว, `422` ไม่ผ่านทุกแถวหรือมีคอลัมน์ข้อมูลส่วนบุคคล

## กติกาตรวจข้อมูล

ตรวจทั้งที่หน้าอัปโหลดและที่ API (`lib/validate.ts`) แถวที่ไม่ผ่านจะไม่ถูกบันทึก และบันทึกเหตุผลไว้ใน `submit_log`

- ห้ามมีคอลัมน์ hn, cid, pid, ชื่อ ฯลฯ (ปฏิเสธทั้งไฟล์)
- ฟิลด์จำเป็นครบ, hcode ในแถวต้องตรงกับ API key, clinic_code อยู่ในรหัสกลาง
- visit_type เป็น A/W/R, ถ้าเป็น A ต้องมี appt_time
- visit_date อยู่ในช่วง 2 ปีย้อนหลังและไม่ใช่วันในอนาคต, เวลาเป็น HH:MM
- ลำดับเวลา: เปิดบัตร ≤ เริ่มซักประวัติ ≤ ซักประวัติเสร็จ ≤ เริ่มพบแพทย์ ≤ พบแพทย์เสร็จ ≤ รับยา/ออก
- เปิดบัตร 05:00–20:00 และเวลารอรวมไม่เกิน 720 นาที
- ห้ามมี visit_id + clinic_code ซ้ำในการส่งครั้งเดียวกัน
- สล็อต: slot_minutes เป็น 30/60, booked ≤ capacity

## การคำนวณเวลารอ

`เวลารอ = เริ่มพบแพทย์ (หรือออกจาก OPD) − max(เวลาเปิดบัตร, เวลานัด)` สำหรับผู้ป่วยนัด และนับจากเวลาเปิดบัตรสำหรับ walk-in/refer
ถ้าได้พบแพทย์ก่อนเวลานัด นับเป็น 0 นาที หน้า Hot Map และ Priority คำนวณจากข้อมูลรายครั้งในช่วงวันที่ที่เลือก (ไม่เกิน 366 วัน) เพื่อให้มัธยฐานถูกต้อง
ส่วน `mv_hotmap` ใช้สำหรับรายงานหรือเครื่องมือ BI ที่ต่อฐานข้อมูลตรง

## ทดสอบแล้ว

- `npm run build` ผ่าน (Next.js 16.5, React 19, TypeScript strict)
- ส่ง CSV ตัวอย่างผ่าน API ครบ 9,204 visit และ 378 สล็อต
- ทดสอบกรณีผิดพลาด: key ผิด (401), แถวผิดปน (207), คอลัมน์ hn (422), เกิน 5,000 แถว (413), แถวซ้ำ, hcode ไม่ตรง key, วันที่อนาคต
- ปุ่มรูปตาในช่อง API key: เริ่มซ่อน, สลับได้ทั้งเมาส์และคีย์บอร์ด, ค่าไม่เปลี่ยน, กลับไปซ่อนเมื่อส่งฟอร์ม

## สิ่งที่ยังไม่มี

- หน้าเว็บอ่านข้อมูล (GET) ยังเปิดให้ทุกคนในเครือข่ายที่เข้าถึงโดเมนได้ ข้อมูลเป็นค่าสรุปไม่มีข้อมูลส่วนบุคคล ถ้าต้องจำกัดผู้ดู ให้ตั้ง Basic Auth หรือ IP allowlist ที่ Coolify/Traefik หรือเพิ่มระบบ login
- DoQ ยังเป็นการดูสล็อตว่าง ยังไม่มีการจองจริง

export const metadata = { title: 'API · OPD Wait Center' };

const ENDPOINTS: [string, string, string, string][] = [
  ['POST', '/api/v1/opd-visits', 'API key', 'ส่ง opd_visit แบบ batch (JSON หรือ CSV) ไม่เกิน 5,000 แถว — upsert ตาม hcode + visit_date + visit_id + clinic_code'],
  ['POST', '/api/v1/clinic-slots', 'API key', 'ส่ง/อัปเดตสล็อตนัด — upsert ตาม hcode + clinic_code + slot_date + slot_start'],
  ['GET', '/api/v1/hotmap?from=&to=&hcode=&end=doc|out', '–', 'Hot Map คลินิก × ชั่วโมงเปิดบัตร, เวลาแยกขั้นตอน และ KPI รวม'],
  ['GET', '/api/v1/priority?from=&to=&hcode=', '–', 'จัดลำดับ รพ. × คลินิก ตามจำนวนผู้ป่วยที่รอเกิน 120 นาที'],
  ['GET', '/api/v1/slots?clinic=ENT&date=&size=60|30', '–', 'สล็อตว่างที่เปิดให้นัดข้าม รพ.'],
  ['GET', '/api/v1/status', '–', 'สถานะการส่งของแต่ละ รพ. และ 30 การส่งล่าสุด'],
  ['GET', '/api/v1/ref/clinics', '–', 'รหัสคลินิกกลาง'],
  ['GET', '/api/v1/ref/hospitals', '–', 'รายชื่อโรงพยาบาลที่ active'],
  ['POST', '/api/v1/jobs/nightly', 'CRON_SECRET', 'สร้าง partition เดือนหน้า + refresh mv_hotmap (ตั้งเวลา 23:00 น.)'],
  ['GET', '/api/health', '–', 'ตรวจว่าแอปต่อฐานข้อมูลได้'],
];

const JSON_EX = `curl -X POST https://<โดเมน>/api/v1/opd-visits \\
  -H "Authorization: Bearer <API key ของ รพ.>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "hcode": "99002",
    "his_type": "HOSxP",
    "rows": [{
      "visit_date": "2026-12-08", "visit_id": "9f2c1a7e0b11d4a2", "clinic_code": "MED",
      "local_clinic": "011", "visit_type": "A", "appt_time": "08:00",
      "register_time": "07:52", "screen_start": "07:58", "screen_end": "08:03",
      "doctor_start": "08:41", "doctor_end": "08:49", "rx_time": "08:55", "discharge_time": "09:20"
    }]
  }'`;

const CSV_EX = `curl -X POST https://<โดเมน>/api/v1/opd-visits \\
  -H "Authorization: Bearer <API key ของ รพ.>" \\
  -H "X-Hcode: 99002" \\
  -H "Content-Type: text/csv" \\
  --data-binary @opd_visit_2026-12-08.csv`;

const RES_EX = `200  ผ่านทุกแถว
{ "hcode": "99002", "dataset": "opd_visit", "received": 1000, "accepted": 1000, "rejected": 0, "errors": [] }

207  ผ่านบางแถว — แถวที่ผ่านถูกบันทึกแล้ว แก้แถวที่ผิดแล้วส่งเฉพาะแถวนั้นซ้ำได้
{ "received": 1000, "accepted": 980, "rejected": 20,
  "errors": [{ "row": 15, "msg": ["doctor_start ก่อน screen_end"] }] }

401  hcode หรือ API key ไม่ถูกต้อง
413  เกิน 5,000 แถวต่อครั้ง
422  ไม่ผ่านทุกแถว หรือพบคอลัมน์ข้อมูลส่วนบุคคล (hn, cid, ชื่อ ฯลฯ)`;

export default function Page() {
  return (
    <section className="band">
      <div className="wrap" style={{ maxWidth: 980 }}>
        <h1>API รับข้อมูลจากโรงพยาบาล</h1>
        <p style={{ maxWidth: '70ch' }}>
          แต่ละ รพ. ได้ API key ของตัวเองจากส่วนกลาง ส่งทุกวันหลัง 20:00 น. ย้อนหลัง 3 วัน ส่งซ้ำได้โดยไม่เกิดข้อมูลซ้ำ
          รายละเอียดฟิลด์ดูใน Data Dictionary หรือ <a href="/api/v1/ref/clinics">รหัสคลินิกกลาง</a>
        </p>
        <h2>Endpoint</h2>
        <table className="stack">
          <thead><tr><th>Method</th><th>Path</th><th>ยืนยันตัวตน</th><th>ใช้ทำอะไร</th></tr></thead>
          <tbody>
            {ENDPOINTS.map(([m, p, a, d]) => (
              <tr key={p}><td><code>{m}</code></td><td><code>{p}</code></td><td>{a}</td><td>{d}</td></tr>
            ))}
          </tbody>
        </table>
        <h2 style={{ marginTop: 28 }}>ส่งเป็น JSON</h2>
        <pre>{JSON_EX}</pre>
        <h2>ส่งไฟล์ CSV ตรง ๆ</h2>
        <pre>{CSV_EX}</pre>
        <h2>ผลตอบกลับ</h2>
        <pre>{RES_EX}</pre>
        <h2>สคริปต์ส่งอัตโนมัติ</h2>
        <p>
          ใช้ <code>scripts/send-csv.mjs</code> ในโปรเจกต์นี้ แบ่งไฟล์เป็นชุดละ 5,000 แถวและส่งให้เอง ตั้งเป็น cron ของเครื่องที่ รพ. ได้
        </p>
        <pre>{`node scripts/send-csv.mjs --url https://<โดเมน> --hcode 99002 --key <API key> \\
  --type visit --file opd_visit_2026-12-08.csv`}</pre>
      </div>
    </section>
  );
}

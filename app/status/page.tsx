import { Activity, BellRing, Building2, CheckCircle2, Files, History, Hospital } from 'lucide-react';
import { PageHeading, Metric, Notice } from '@/components/Ui';
import { q } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'สถานะการส่ง · OPD Wait Center' };

type H = { hcode: string; name: string; province: string; his_type: string | null; last_received: string | null; days_since: number | null; rows_in_7d: number | null; rows_err_7d: number | null; pct_err_7d: number | null; need_alert: boolean };
type L = { id: number; hcode: string; hospital: string | null; dataset: string; rows_in: number; rows_ok: number; rows_err: number; received_at: string };

export default async function Page() {
  let hospitals: H[] = [], recent: L[] = [], error = '';
  try {
    [hospitals, recent] = await Promise.all([
      q<H>(`SELECT hcode::text AS hcode, name, province, his_type, to_char(last_received, 'YYYY-MM-DD HH24:MI') AS last_received,
                   days_since, rows_in_7d, rows_err_7d, pct_err_7d, need_alert
            FROM opd.v_submit_status ORDER BY need_alert DESC, province, name`),
      q<L>(`SELECT s.id, s.hcode::text AS hcode, h.name AS hospital, s.dataset, s.rows_in, s.rows_ok, s.rows_err,
                   to_char(s.received_at, 'YYYY-MM-DD HH24:MI') AS received_at
            FROM opd.submit_log s LEFT JOIN opd.ref_hospital h ON h.hcode = s.hcode ORDER BY s.id DESC LIMIT 30`),
    ]);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  const alert = hospitals.filter((h) => h.need_alert).length;
  return (
    <>
      <PageHeading icon={Activity} title="สถานะการส่งข้อมูล">
        ติดตามโรงพยาบาลที่ไม่ได้ส่งข้อมูลผู้ป่วยนอกเกิน 2 วัน หรือมีแถวไม่ผ่านเกิน 5% ใน 7 วันล่าสุด
      </PageHeading>
      {error ? <Notice error="โหลดสถานะไม่สำเร็จ กรุณาตรวจสอบการเชื่อมต่อฐานข้อมูล" /> : (
        <>
          <div className="kpis">
            <Metric icon={Building2} title="โรงพยาบาลทั้งหมด" unit="แห่ง" value={hospitals.length} tone="blue" />
            <Metric icon={CheckCircle2} title="ส่งตามรอบ" unit="แห่ง" value={hospitals.length - alert} />
            <Metric icon={BellRing} title="ต้องติดตาม" unit="แห่ง" value={alert} tone="orange" />
            <Metric icon={Files} title="รับข้อมูลใน 7 วัน" unit="แถว" value={hospitals.reduce((n, h) => n + (h.rows_in_7d ?? 0), 0)} tone="violet" />
          </div>
          <section className="panel">
          <h2><Hospital />รายโรงพยาบาล</h2>
          <table className="stack">
            <thead><tr><th>โรงพยาบาล</th><th>จังหวัด</th><th>HIS</th><th>ส่งล่าสุด</th><th className="n">แถว 7 วัน</th><th className="n">% ไม่ผ่าน</th><th>สถานะ</th></tr></thead>
            <tbody>
              {!hospitals.length && <tr><td colSpan={7}>ยังไม่มีรายชื่อโรงพยาบาล</td></tr>}
              {hospitals.map((h) => (
                <tr key={h.hcode}>
                  <td>{h.name} <span className="mut small">{h.hcode}</span></td>
                  <td>{h.province}</td>
                  <td>{h.his_type ?? '–'}</td>
                  <td>{h.last_received ?? 'ยังไม่เคยส่ง'}</td>
                  <td className="n">{(h.rows_in_7d ?? 0).toLocaleString()}</td>
                  <td className="n">{h.pct_err_7d != null ? h.pct_err_7d + '%' : '–'}</td>
                  <td>{h.need_alert ? <span className="flag">ติดตาม</span> : <span className="ok">ปกติ</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </section>
          <section className="panel">
          <h2><History />การส่ง 30 ครั้งล่าสุด</h2>
          <table className="stack">
            <thead><tr><th>เวลา</th><th>โรงพยาบาล</th><th>ชุดข้อมูล</th><th className="n">ส่งมา</th><th className="n">บันทึก</th><th className="n">ไม่ผ่าน</th></tr></thead>
            <tbody>
              {recent.length === 0 && <tr><td colSpan={6} className="mut">ยังไม่มีการส่งข้อมูล</td></tr>}
              {recent.map((l) => (
                <tr key={l.id}>
                  <td>{l.received_at}</td>
                  <td>{l.hospital ?? l.hcode}</td>
                  <td><code>{l.dataset}</code></td>
                  <td className="n">{l.rows_in.toLocaleString()}</td>
                  <td className="n">{l.rows_ok.toLocaleString()}</td>
                  <td className="n">{l.rows_err ? <span className="err">{l.rows_err.toLocaleString()}</span> : 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </section>
        </>
      )}
    </>
  );
}

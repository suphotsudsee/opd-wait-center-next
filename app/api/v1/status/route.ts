import { q } from '@/lib/db';
import { fail, json } from '@/lib/http';

export const dynamic = 'force-dynamic';

/** GET /api/v1/status — รพ. ไหนส่งล่าสุดเมื่อไร ผิดกี่แถว และการส่ง 30 ครั้งล่าสุด */
export async function GET() {
  try {
    const [hospitals, recent] = await Promise.all([
      q(`SELECT hcode::text AS hcode, name, province, his_type,
                to_char(last_received, 'YYYY-MM-DD HH24:MI') AS last_received,
                days_since, rows_in_7d, rows_err_7d, pct_err_7d, need_alert
         FROM opd.v_submit_status ORDER BY need_alert DESC, province, name`),
      q(`SELECT s.id, s.hcode::text AS hcode, h.name AS hospital, s.dataset, s.rows_in, s.rows_ok, s.rows_err,
                to_char(s.received_at, 'YYYY-MM-DD HH24:MI') AS received_at
         FROM opd.submit_log s LEFT JOIN opd.ref_hospital h ON h.hcode = s.hcode
         ORDER BY s.id DESC LIMIT 30`),
    ]);
    return json({ hospitals, recent });
  } catch (e) {
    return fail(500, 'ดึงสถานะไม่สำเร็จ', { detail: e instanceof Error ? e.message : String(e) });
  }
}

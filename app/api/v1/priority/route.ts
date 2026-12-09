import { q } from '@/lib/db';
import { dateRange, fail, hcodeParam, json } from '@/lib/http';
import { todayTH } from '@/lib/validate';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/priority?from=&to=&hcode=&end=doc|out
 * จัดลำดับ รพ. × คลินิก ตามจำนวนผู้ป่วยที่รอเกิน 120 นาที พร้อมขั้นตอนที่ใช้เวลามากสุดและชั่วโมงที่ติดบ่อยสุด
 */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const { from, to } = dateRange(sp, todayTH());
  const hcode = hcodeParam(sp);
  const end = sp.get('end') === 'out' ? 'out' : 'doc';
  try {
    const rows = await q(
      `WITH w AS (
         SELECT hcode, clinic_code, reg_hour, early_min, q_screen_min, q_doctor_min,
                CASE WHEN $4 = 'out' THEN wait_out_min ELSE wait_doc_min END AS wait
         FROM opd.v_opd_wait
         WHERE visit_date BETWEEN $1::date AND $2::date
           AND ($3::text IS NULL OR hcode::text = $3::text)
       ), g AS (
         SELECT hcode, clinic_code, count(*) AS n,
           count(*) FILTER (WHERE wait > 120) AS score,
           round(percentile_cont(0.5) WITHIN GROUP (ORDER BY wait)::numeric, 1) AS median_min,
           round(percentile_cont(0.9) WITHIN GROUP (ORDER BY wait)::numeric, 1) AS p90_min,
           round(100.0 * avg((wait > 120)::int), 1) AS pct_over120,
           percentile_cont(0.5) WITHIN GROUP (ORDER BY early_min) AS early,
           percentile_cont(0.5) WITHIN GROUP (ORDER BY q_screen_min) AS q_screen,
           percentile_cont(0.5) WITHIN GROUP (ORDER BY q_doctor_min) AS q_doctor,
           mode() WITHIN GROUP (ORDER BY reg_hour) FILTER (WHERE wait > 120) AS peak_hour
         FROM w WHERE wait BETWEEN 0 AND 720
         GROUP BY hcode, clinic_code
       )
       SELECT g.hcode, h.name AS hospital, g.clinic_code, c.name_th AS clinic,
         g.n, g.score, g.median_min, g.p90_min, g.pct_over120, g.peak_hour,
         CASE GREATEST(g.early, g.q_screen, g.q_doctor)
           WHEN g.q_doctor THEN 'รอพบแพทย์' WHEN g.q_screen THEN 'รอซักประวัติ' ELSE 'มาก่อนนัด' END AS bottleneck,
         rank() OVER (PARTITION BY g.hcode ORDER BY g.score DESC) AS rank_in_hospital
       FROM g
       JOIN opd.ref_hospital h ON h.hcode = g.hcode
       JOIN opd.ref_clinic c ON c.clinic_code = g.clinic_code
       ORDER BY g.score DESC, g.pct_over120 DESC
       LIMIT 300`,
      [from, to, hcode, end],
    );
    return json({ from, to, hcode, end, rows });
  } catch (e) {
    return fail(500, 'จัดลำดับไม่สำเร็จ', { detail: e instanceof Error ? e.message : String(e) });
  }
}

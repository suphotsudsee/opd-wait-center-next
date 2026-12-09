import { q } from '@/lib/db';
import { dateRange, fail, hcodeParam, json } from '@/lib/http';
import { todayTH } from '@/lib/validate';

export const dynamic = 'force-dynamic';

const BASE = `
  WITH w AS (
    SELECT hcode, clinic_code, reg_hour, early_min, q_screen_min, q_doctor_min, after_doctor_min,
           CASE WHEN $4 = 'out' THEN wait_out_min ELSE wait_doc_min END AS wait
    FROM opd.v_opd_wait
    WHERE visit_date BETWEEN $1::date AND $2::date
      AND ($3::text IS NULL OR hcode::text = $3::text)
  ), v AS (SELECT * FROM w WHERE wait BETWEEN 0 AND 720)`;

/**
 * GET /api/v1/hotmap?from=YYYY-MM-DD&to=YYYY-MM-DD&hcode=12345&end=doc|out
 * Hot Map คลินิก × ชั่วโมงเปิดบัตร (มัธยฐาน, P90, % เกิน 120 นาที) + เวลาแยกขั้นตอน + KPI รวม
 */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const { from, to } = dateRange(sp, todayTH());
  const hcode = hcodeParam(sp);
  const end = sp.get('end') === 'out' ? 'out' : 'doc';
  const p = [from, to, hcode, end];
  try {
    const [cells, segments, kpi] = await Promise.all([
      q(`${BASE}
        SELECT clinic_code, reg_hour, count(*) AS n,
          round(percentile_cont(0.5) WITHIN GROUP (ORDER BY wait)::numeric, 1) AS median_min,
          round(percentile_cont(0.9) WITHIN GROUP (ORDER BY wait)::numeric, 1) AS p90_min,
          round(100.0 * avg((wait > 120)::int), 1) AS pct_over120
        FROM v GROUP BY clinic_code, reg_hour ORDER BY clinic_code, reg_hour`, p),
      q(`${BASE}
        SELECT clinic_code, count(*) AS n,
          round(percentile_cont(0.5) WITHIN GROUP (ORDER BY early_min)::numeric, 1) AS early_min,
          round(percentile_cont(0.5) WITHIN GROUP (ORDER BY q_screen_min)::numeric, 1) AS q_screen_min,
          round(percentile_cont(0.5) WITHIN GROUP (ORDER BY q_doctor_min)::numeric, 1) AS q_doctor_min,
          round(percentile_cont(0.5) WITHIN GROUP (ORDER BY after_doctor_min)::numeric, 1) AS after_doctor_min,
          round(percentile_cont(0.5) WITHIN GROUP (ORDER BY wait)::numeric, 1) AS median_min
        FROM v GROUP BY clinic_code ORDER BY clinic_code`, p),
      q(`${BASE}
        SELECT count(*) AS n, count(DISTINCT hcode) AS hospitals,
          round(percentile_cont(0.5) WITHIN GROUP (ORDER BY wait)::numeric, 1) AS median_min,
          round(100.0 * avg((wait > 120)::int), 1) AS pct_over120,
          count(*) FILTER (WHERE wait > 120) AS over120
        FROM v`, p),
    ]);
    return json({ from, to, hcode, end, kpi: kpi[0], cells, segments });
  } catch (e) {
    return fail(500, 'คำนวณ Hot Map ไม่สำเร็จ', { detail: e instanceof Error ? e.message : String(e) });
  }
}

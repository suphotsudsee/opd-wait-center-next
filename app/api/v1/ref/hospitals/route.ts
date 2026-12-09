import { q } from '@/lib/db';
import { fail, json } from '@/lib/http';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    return json({
      rows: await q(`SELECT hcode::text AS hcode, name, province, his_type
                     FROM opd.ref_hospital WHERE active ORDER BY province, name`),
    });
  } catch (e) {
    return fail(500, 'ดึงรายชื่อโรงพยาบาลไม่สำเร็จ', { detail: e instanceof Error ? e.message : String(e) });
  }
}

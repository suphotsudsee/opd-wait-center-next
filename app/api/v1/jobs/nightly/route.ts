import { q } from '@/lib/db';
import { isCron } from '@/lib/auth';
import { fail, json } from '@/lib/http';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/jobs/nightly  (Authorization: Bearer <CRON_SECRET>)
 * สร้าง partition เดือนถัดไป + REFRESH mv_hotmap — ตั้งเป็น scheduled task ใน Coolify เวลา 23:00 น.
 */
export async function POST(req: Request) {
  if (!isCron(req)) return fail(401, 'ต้องใช้ CRON_SECRET');
  const t = Date.now();
  try {
    await q('SELECT opd.nightly_job()');
    return json({ ok: true, ms: Date.now() - t });
  } catch (e) {
    return fail(500, 'งานประจำคืนล้มเหลว', { detail: e instanceof Error ? e.message : String(e) });
  }
}

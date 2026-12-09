import { q } from '@/lib/db';
import { json } from '@/lib/http';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const r = await q<{ now: string }>("SELECT to_char(now(), 'YYYY-MM-DD HH24:MI:SS') AS now");
    return json({ ok: true, db: true, time: r[0].now });
  } catch (e) {
    return json({ ok: false, db: false, error: e instanceof Error ? e.message : String(e) }, 503);
  }
}

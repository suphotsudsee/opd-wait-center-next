import { q } from '@/lib/db';
import { fail, json } from '@/lib/http';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    return json({ rows: await q('SELECT clinic_code, name_th, note, slot_enabled FROM opd.ref_clinic ORDER BY clinic_code') });
  } catch (e) {
    return fail(500, 'ดึงรหัสคลินิกไม่สำเร็จ', { detail: e instanceof Error ? e.message : String(e) });
  }
}

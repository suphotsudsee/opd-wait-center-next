import { q } from './db';

/** ดึง API key จาก Authorization: Bearer <key> หรือ X-Api-Key */
export function apiKeyFrom(req: Request): string | null {
  const a = req.headers.get('authorization');
  if (a && /^bearer\s+/i.test(a)) return a.replace(/^bearer\s+/i, '').trim() || null;
  return req.headers.get('x-api-key')?.trim() || null;
}

/** คืน hcode ถ้า key ถูกต้องสำหรับ รพ. นั้น, null ถ้าไม่ผ่าน */
export async function authHospital(req: Request, hcode: string | null | undefined): Promise<string | null> {
  const key = apiKeyFrom(req);
  if (!key || !hcode || !/^\d{5}$/.test(hcode)) return null;
  const r = await q<{ ok: boolean }>('SELECT opd.check_api_key($1, $2) AS ok', [hcode, key]);
  return r[0]?.ok ? hcode : null;
}

/** ตรวจ CRON_SECRET สำหรับงานประจำคืน */
export function isCron(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  return !!secret && secret.length >= 16 && apiKeyFrom(req) === secret;
}

let clinicCache: { at: number; codes: Set<string>; slot: Set<string> } | null = null;
/** รหัสคลินิกจาก ref_clinic (cache 5 นาที) */
export async function clinicCodes() {
  if (!clinicCache || Date.now() - clinicCache.at > 300_000) {
    const rows = await q<{ clinic_code: string; slot_enabled: boolean }>(
      'SELECT clinic_code, slot_enabled FROM opd.ref_clinic',
    );
    clinicCache = {
      at: Date.now(),
      codes: new Set(rows.map((r) => r.clinic_code)),
      slot: new Set(rows.filter((r) => r.slot_enabled).map((r) => r.clinic_code)),
    };
  }
  return clinicCache;
}

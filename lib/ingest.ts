import { q } from './db';
import { authHospital, clinicCodes } from './auth';
import { fail, json } from './http';
import { bannedColumns, parseCSV, validateBatch, type Row } from './validate';

const MAX = () => Number(process.env.MAX_BATCH_ROWS || 5000);

/**
 * รับข้อมูลจาก รพ. ได้ 2 แบบ
 *  - JSON:  { "hcode": "12345", "his_type": "HOSxP", "rows": [ {...}, ... ] }
 *  - CSV:   Content-Type: text/csv  + header X-Hcode: 12345 (หรือ ?hcode=12345)
 */
export async function ingest(req: Request, kind: 'visit' | 'slot') {
  const dataset = kind === 'visit' ? 'opd_visit' : 'clinic_slot';
  const ctype = (req.headers.get('content-type') || '').toLowerCase();
  let hcode: string | null = null;
  let his: string | null = null;
  let rows: Row[] = [];
  let header: string[] = [];
  let rowBase = 1;

  try {
    if (ctype.includes('text/csv') || ctype.includes('text/plain')) {
      const url = new URL(req.url);
      hcode = req.headers.get('x-hcode') || url.searchParams.get('hcode');
      his = req.headers.get('x-his-type');
      const parsed = parseCSV(await req.text());
      rows = parsed.rows;
      header = parsed.header;
      rowBase = 2; // บรรทัดที่ 1 เป็นหัวคอลัมน์
    } else {
      const body = (await req.json()) as { hcode?: string; his_type?: string; rows?: Row[] };
      hcode = body?.hcode ?? req.headers.get('x-hcode');
      his = body?.his_type ?? null;
      rows = Array.isArray(body?.rows) ? body.rows : [];
      header = [...new Set(rows.slice(0, 50).flatMap((r) => (r && typeof r === 'object' ? Object.keys(r) : [])))];
    }
  } catch {
    return fail(400, 'อ่านข้อมูลไม่ได้ — ต้องเป็น JSON หรือ CSV ที่ถูกต้อง');
  }

  const authed = await authHospital(req, hcode);
  if (!authed) return fail(401, 'hcode หรือ API key ไม่ถูกต้อง');

  const banned = bannedColumns(header);
  if (banned.length) {
    await log(authed, dataset, rows.length, 0, rows.length, [{ row: 0, msg: [`พบคอลัมน์ต้องห้าม: ${banned.join(', ')}`] }]);
    return fail(422, `ปฏิเสธทั้งไฟล์: พบคอลัมน์ข้อมูลส่วนบุคคล ${banned.join(', ')}`);
  }
  if (!rows.length) return fail(400, 'ไม่พบแถวข้อมูล');
  if (rows.length > MAX()) return fail(413, `ส่งได้ไม่เกิน ${MAX()} แถวต่อครั้ง (ส่งมา ${rows.length})`);

  const cc = await clinicCodes();
  const { ok, errors } = validateBatch(kind, rows, {
    hcode: authed,
    clinics: kind === 'visit' ? cc.codes : cc.slot,
    rowBase,
  });

  let accepted = 0;
  if (ok.length) {
    try {
      if (kind === 'visit') {
        // ให้มี partition ของทุกเดือนในชุดนี้ก่อนบันทึก
        const months = [...new Set(ok.map((r) => r.visit_date!.slice(0, 7) + '-01'))];
        for (const m of months) await q('SELECT opd.create_opd_partition($1::date)', [m]);
        const payload = ok.map(({ hcode: _h, ...r }) => r);
        const r = await q<{ n: number }>('SELECT opd.upsert_opd_visits($1, $2, $3::jsonb) AS n', [
          authed, his, JSON.stringify(payload),
        ]);
        accepted = r[0]?.n ?? 0;
      } else {
        const payload = ok.map(({ hcode: _h, ...r }) => ({
          ...r,
          slot_minutes: Number(r.slot_minutes),
          capacity: Number(r.capacity),
          booked: Number(r.booked),
          doctor_count: r.doctor_count === null ? null : Number(r.doctor_count),
          open_region: /^(1|true)$/i.test(r.open_region ?? '') ? 1 : 0,
        }));
        const r = await q<{ n: number }>('SELECT opd.upsert_clinic_slots($1, $2::jsonb) AS n', [
          authed, JSON.stringify(payload),
        ]);
        accepted = r[0]?.n ?? 0;
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await log(authed, dataset, rows.length, 0, rows.length, [{ row: 0, msg: ['ฐานข้อมูลปฏิเสธทั้งชุด: ' + msg] }]);
      return fail(500, 'บันทึกไม่สำเร็จ ไม่มีแถวใดถูกบันทึก', { detail: msg });
    }
  }

  await log(authed, dataset, rows.length, accepted, errors.length, errors.slice(0, 500));
  const status = errors.length === 0 ? 200 : accepted > 0 ? 207 : 422;
  return json({ hcode: authed, dataset, received: rows.length, accepted, rejected: errors.length, errors: errors.slice(0, 500) }, status);
}

async function log(hcode: string, dataset: string, rowsIn: number, rowsOk: number, rowsErr: number, errors: unknown[]) {
  try {
    await q(
      'INSERT INTO opd.submit_log (hcode, dataset, rows_in, rows_ok, rows_err, errors) VALUES ($1,$2,$3,$4,$5,$6::jsonb)',
      [hcode, dataset, rowsIn, rowsOk, rowsErr, JSON.stringify(errors)],
    );
  } catch {
    /* การบันทึก log ไม่ควรทำให้การส่งข้อมูลล้ม */
  }
}

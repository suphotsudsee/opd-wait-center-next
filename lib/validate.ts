// กติกาตรวจข้อมูล R1–R10 — ใช้ร่วมกันทั้ง API (ฝั่ง server) และหน้าอัปโหลด (ฝั่ง browser)
import { CLINICS } from './clinics';

export type Row = Record<string, string | number | null | undefined>;
export type RowError = { row: number; msg: string[] };

export const VISIT_FIELDS = [
  'hcode', 'visit_date', 'visit_id', 'clinic_code', 'local_clinic', 'visit_type', 'appt_time',
  'register_time', 'arrive_time', 'screen_start', 'screen_end', 'doctor_start', 'doctor_end',
  'rx_time', 'discharge_time', 'his_type',
] as const;
export const VISIT_REQUIRED = [
  'visit_date', 'visit_id', 'clinic_code', 'visit_type', 'register_time',
  'screen_start', 'screen_end', 'doctor_start', 'doctor_end',
];
export const VISIT_TIMES = [
  'appt_time', 'register_time', 'arrive_time', 'screen_start', 'screen_end',
  'doctor_start', 'doctor_end', 'rx_time', 'discharge_time',
];
export const SLOT_FIELDS = [
  'hcode', 'clinic_code', 'slot_date', 'slot_start', 'slot_minutes', 'capacity', 'booked',
  'doctor_count', 'open_region',
] as const;
export const SLOT_REQUIRED = ['clinic_code', 'slot_date', 'slot_start', 'slot_minutes', 'capacity', 'booked', 'open_region'];

// R1: คอลัมน์ข้อมูลส่วนบุคคลที่ห้ามส่ง
export const BANNED_COLUMNS = ['hn', 'cid', 'pid', 'fname', 'lname', 'name', 'ชื่อ', 'birthday', 'dob', 'phone'];

const DEFAULT_CLINICS = new Set(CLINICS.map((c) => c.code));
const SLOT_CLINICS = new Set(CLINICS.filter((c) => c.slot).map((c) => c.code));

const s = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim());
export function toMin(v: unknown): number | null {
  const t = s(v);
  if (!t) return null;
  const m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(t);
  if (!m) return NaN;
  const h = +m[1], mi = +m[2];
  if (h > 23 || mi > 59) return NaN;
  return h * 60 + mi;
}
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v + 'T00:00:00Z'));

/** วันที่วันนี้ตามเวลาไทย 'YYYY-MM-DD' */
export function todayTH(): string {
  return new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
}
function addDays(d: string, n: number) {
  const t = new Date(d + 'T00:00:00Z');
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

/** แปลงทุกค่าเป็นข้อความตัดช่องว่าง และค่าว่างเป็น null */
export function cleanRow(r: Row, fields: readonly string[]): Record<string, string | null> {
  const o: Record<string, string | null> = {};
  for (const f of fields) {
    const v = s(r[f]);
    o[f] = v === '' ? null : v;
  }
  return o;
}

/** เวลารอรวม (นาที) นับจากเวลานัดถ้ามาก่อนนัด ถึงเริ่มพบแพทย์ — พบก่อนนัดนับเป็น 0 */
export function waitMinutes(r: Record<string, string | null>): number | null {
  const reg = toMin(r.register_time), ap = toMin(r.appt_time), ds = toMin(r.doctor_start);
  if (reg === null || ds === null || isNaN(reg) || isNaN(ds)) return null;
  const t0 = r.visit_type === 'A' && ap !== null && !isNaN(ap) ? Math.max(reg, ap) : reg;
  return Math.max(0, ds - t0);
}

export function validateVisit(
  raw: Row,
  opt: { hcode?: string; clinics?: Set<string>; today?: string } = {},
): string[] {
  const r = cleanRow(raw, VISIT_FIELDS);
  const e: string[] = [];
  const clinics = opt.clinics ?? DEFAULT_CLINICS;
  const today = opt.today ?? todayTH();

  for (const f of VISIT_REQUIRED) if (!r[f]) e.push(`ไม่มี ${f}`); // R2
  if (r.hcode && !/^\d{5}$/.test(r.hcode)) e.push('hcode ต้องเป็นตัวเลข 5 หลัก'); // R3
  if (opt.hcode && r.hcode && r.hcode !== opt.hcode) e.push(`hcode ${r.hcode} ไม่ตรงกับ API key (${opt.hcode})`);
  if (r.clinic_code && !clinics.has(r.clinic_code)) e.push(`clinic_code ${r.clinic_code} ไม่อยู่ในรหัสกลาง`); // R4
  if (r.visit_type && !/^[AWR]$/.test(r.visit_type)) e.push('visit_type ต้องเป็น A, W หรือ R'); // R5
  if (r.visit_type === 'A' && !r.appt_time) e.push('มาตามนัด (A) แต่ไม่มี appt_time');
  if (r.visit_id && (r.visit_id.length < 16 || r.visit_id.length > 64)) e.push('visit_id ต้องยาว 16–64 ตัวอักษร (แฮช)');
  if (r.visit_date) {
    if (!isDate(r.visit_date)) e.push('visit_date ต้องเป็น YYYY-MM-DD');
    else if (r.visit_date > addDays(today, 1) || r.visit_date < addDays(today, -730))
      e.push('visit_date ต้องอยู่ภายใน 2 ปีย้อนหลังและไม่ใช่วันในอนาคต');
  }
  for (const f of VISIT_TIMES) if (r[f] && Number.isNaN(toMin(r[f]))) e.push(`${f} ต้องเป็น HH:MM`); // R6

  // R7 ลำดับเวลา
  const seq = ['register_time', 'screen_start', 'screen_end', 'doctor_start', 'doctor_end'];
  let prev: number | null = null, pn = '';
  for (const f of seq) {
    const m = toMin(r[f]);
    if (m === null || Number.isNaN(m)) continue;
    if (prev !== null && m < prev) e.push(`${f} ก่อน ${pn}`);
    prev = m; pn = f;
  }
  const de = toMin(r.doctor_end), reg = toMin(r.register_time);
  for (const f of ['rx_time', 'discharge_time']) {
    const m = toMin(r[f]);
    if (m !== null && !Number.isNaN(m) && de !== null && !Number.isNaN(de) && m < de) e.push(`${f} ก่อน doctor_end`);
  }
  const ar = toMin(r.arrive_time);
  if (ar !== null && !Number.isNaN(ar) && reg !== null && !Number.isNaN(reg) && ar > reg) e.push('arrive_time หลัง register_time');

  if (reg !== null && !Number.isNaN(reg) && (reg < 300 || reg > 1200)) e.push('register_time ต้องอยู่ระหว่าง 05:00–20:00'); // R8
  if (!e.length) {
    const w = waitMinutes(r);
    if (w !== null && w > 720) e.push('เวลารอรวมเกิน 720 นาที'); // R9
  }
  return e;
}

export function validateSlot(
  raw: Row,
  opt: { hcode?: string; clinics?: Set<string> } = {},
): string[] {
  const r = cleanRow(raw, SLOT_FIELDS);
  const e: string[] = [];
  const clinics = opt.clinics ?? SLOT_CLINICS;
  for (const f of SLOT_REQUIRED) if (r[f] === null) e.push(`ไม่มี ${f}`);
  if (r.hcode && !/^\d{5}$/.test(r.hcode)) e.push('hcode ต้องเป็นตัวเลข 5 หลัก');
  if (opt.hcode && r.hcode && r.hcode !== opt.hcode) e.push(`hcode ${r.hcode} ไม่ตรงกับ API key (${opt.hcode})`);
  if (r.clinic_code && !clinics.has(r.clinic_code)) e.push(`clinic_code ${r.clinic_code} ใช้กับสล็อตนัดไม่ได้`);
  if (r.slot_date && !isDate(r.slot_date)) e.push('slot_date ต้องเป็น YYYY-MM-DD');
  const st = toMin(r.slot_start);
  if (r.slot_start && (st === null || Number.isNaN(st) || st % 30 !== 0)) e.push('slot_start ต้องเป็น HH:00 หรือ HH:30');
  if (r.slot_minutes && !/^(30|60)$/.test(r.slot_minutes)) e.push('slot_minutes ต้องเป็น 30 หรือ 60'); // R10
  const isInt = (v: string | null) => v !== null && /^\d+$/.test(v);
  if (r.capacity !== null && !isInt(r.capacity)) e.push('capacity ต้องเป็นจำนวนเต็ม ≥ 0');
  if (r.booked !== null && !isInt(r.booked)) e.push('booked ต้องเป็นจำนวนเต็ม ≥ 0');
  if (r.doctor_count !== null && !isInt(r.doctor_count)) e.push('doctor_count ต้องเป็นจำนวนเต็ม ≥ 0');
  if (isInt(r.capacity) && isInt(r.booked) && +r.booked! > +r.capacity!) e.push('booked มากกว่า capacity');
  if (r.open_region !== null && !/^(0|1|true|false)$/i.test(r.open_region)) e.push('open_region ต้องเป็น 0 หรือ 1');
  return e;
}

/** อ่าน CSV (รองรับเครื่องหมายคำพูดและ BOM) → array ของ object ตามหัวคอลัมน์ */
export function parseCSV(text: string): { header: string[]; rows: Row[] } {
  const out: string[][] = [];
  let r: string[] = [], f = '', q = false;
  const t = text.replace(/^﻿/, '');
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) {
      if (ch === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; }
      else f += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { r.push(f); f = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && t[i + 1] === '\n') i++;
      r.push(f); f = '';
      if (r.some((x) => x.trim() !== '')) out.push(r);
      r = [];
    } else f += ch;
  }
  r.push(f);
  if (r.some((x) => x.trim() !== '')) out.push(r);
  if (!out.length) return { header: [], rows: [] };
  const header = out[0].map((h) => h.trim().toLowerCase());
  const rows = out.slice(1).map((x) => Object.fromEntries(header.map((h, i) => [h, (x[i] ?? '').trim()])));
  return { header, rows };
}

export function bannedColumns(header: string[]): string[] {
  return header.filter((h) => BANNED_COLUMNS.includes(h.toLowerCase()));
}

/** ตรวจทั้งชุด: คืนแถวที่ผ่าน (ทำความสะอาดแล้ว) และรายการแถวที่ไม่ผ่าน; rowBase = เลขแถวของ rows[0] */
export function validateBatch(
  kind: 'visit' | 'slot',
  rows: Row[],
  opt: { hcode?: string; clinics?: Set<string>; rowBase?: number } = {},
) {
  const fields = kind === 'visit' ? VISIT_FIELDS : SLOT_FIELDS;
  const base = opt.rowBase ?? 1;
  const ok: Record<string, string | null>[] = [];
  const errors: RowError[] = [];
  const seen = new Map<string, number>();
  rows.forEach((raw, i) => {
    const msg = kind === 'visit' ? validateVisit(raw, opt) : validateSlot(raw, opt);
    const c = cleanRow(raw, fields);
    const key = kind === 'visit'
      ? [c.visit_date, c.visit_id, c.clinic_code].join('|')
      : [c.clinic_code, c.slot_date, c.slot_start].join('|');
    if (!msg.length) {
      const dup = seen.get(key);
      if (dup !== undefined) msg.push(`ซ้ำกับแถว ${dup} ในการส่งครั้งเดียวกัน`);
      else seen.set(key, i + base);
    }
    if (msg.length) errors.push({ row: i + base, msg });
    else ok.push(c);
  });
  return { ok, errors };
}

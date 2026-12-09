import { NextResponse } from 'next/server';

export const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export const fail = (status: number, message: string, extra: Record<string, unknown> = {}) =>
  json({ error: message, ...extra }, status);

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** อ่านช่วงวันที่จาก query (?from=&to=) ค่าเริ่มต้น 30 วันล่าสุด จำกัดไม่เกิน 366 วัน */
export function dateRange(sp: URLSearchParams, today: string) {
  let to = sp.get('to') ?? today;
  if (!DATE.test(to)) to = today;
  const d = new Date(to + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - 29);
  let from = sp.get('from') ?? d.toISOString().slice(0, 10);
  if (!DATE.test(from) || from > to) from = d.toISOString().slice(0, 10);
  const span = (Date.parse(to) - Date.parse(from)) / 86400000;
  if (span > 366) {
    const f = new Date(to + 'T00:00:00Z');
    f.setUTCDate(f.getUTCDate() - 366);
    from = f.toISOString().slice(0, 10);
  }
  return { from, to };
}

export const hcodeParam = (sp: URLSearchParams) => {
  const h = sp.get('hcode');
  return h && /^\d{5}$/.test(h) ? h : null;
};

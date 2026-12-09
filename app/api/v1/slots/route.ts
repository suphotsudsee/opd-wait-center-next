import { q } from '@/lib/db';
import { fail, json } from '@/lib/http';
import { todayTH } from '@/lib/validate';

export const dynamic = 'force-dynamic';

type SlotRow = {
  hcode: string; hospital: string; province: string; slot_date: string; slot_start: string;
  slot_minutes: number; capacity: number; booked: number; doctor_count: number | null;
};

/**
 * GET /api/v1/slots?clinic=ENT&date=YYYY-MM-DD&size=60
 * สล็อตที่เปิดให้นัดข้าม รพ. (open_region) ของคลินิกนั้น รวมตามขนาดช่วงเวลา 30 หรือ 60 นาที
 */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const clinic = (sp.get('clinic') || '').toUpperCase();
  if (!/^[A-Z]{2,10}$/.test(clinic)) return fail(400, 'ต้องระบุ clinic เช่น ?clinic=ENT');
  const size = sp.get('size') === '30' ? 30 : 60;
  try {
    const dates = await q<{ slot_date: string }>(
      `SELECT DISTINCT slot_date FROM opd.v_slot_available WHERE clinic_code = $1 ORDER BY slot_date LIMIT 31`,
      [clinic],
    );
    let date = sp.get('date');
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) date = dates[0]?.slot_date ?? todayTH();
    const rows = await q<SlotRow>(
      `SELECT hcode::text AS hcode, hospital, province, slot_date, to_char(slot_start, 'HH24:MI') AS slot_start,
              slot_minutes, capacity, booked, doctor_count
       FROM opd.v_slot_available WHERE clinic_code = $1 AND slot_date = $2::date
       ORDER BY province, hospital, slot_start`,
      [clinic, date],
    );
    const hospitals = new Map<string, { hcode: string; hospital: string; province: string }>();
    const cells = new Map<string, { hcode: string; start: string; capacity: number; booked: number; slot_left: number; doctor_count: number }>();
    for (const r of rows) {
      hospitals.set(r.hcode, { hcode: r.hcode, hospital: r.hospital, province: r.province });
      const [h, m] = r.slot_start.split(':').map(Number);
      const b = Math.floor((h * 60 + m) / size) * size;
      const start = `${String(Math.floor(b / 60)).padStart(2, '0')}:${String(b % 60).padStart(2, '0')}`;
      const k = r.hcode + '|' + start;
      const c = cells.get(k) ?? { hcode: r.hcode, start, capacity: 0, booked: 0, slot_left: 0, doctor_count: 0 };
      c.capacity += r.capacity;
      c.booked += r.booked;
      c.slot_left = c.capacity - c.booked;
      c.doctor_count = Math.max(c.doctor_count, r.doctor_count ?? 0);
      cells.set(k, c);
    }
    const times = [...new Set([...cells.values()].map((c) => c.start))].sort();
    return json({
      clinic, date, size, dates: dates.map((d) => d.slot_date),
      hospitals: [...hospitals.values()], times, cells: [...cells.values()],
    });
  } catch (e) {
    return fail(500, 'ดึงสล็อตไม่สำเร็จ', { detail: e instanceof Error ? e.message : String(e) });
  }
}

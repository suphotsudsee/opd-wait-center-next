'use client';
import { useEffect, useState } from 'react';
import { CalendarDays, CalendarClock, Info } from 'lucide-react';
import { PageHeading, Notice } from './Ui';
import { CLINICS, clinicName } from '@/lib/clinics';

type Cell = { hcode: string; start: string; capacity: number; booked: number; slot_left: number; doctor_count: number };
type Data = { clinic: string; date: string; size: number; dates: string[]; hospitals: { hcode: string; hospital: string; province: string }[]; times: string[]; cells: Cell[] };

const addMin = (t: string, m: number) => {
  const [h, mi] = t.split(':').map(Number);
  const x = h * 60 + mi + m;
  return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
};

export default function SlotBoard() {
  const [clinic, setClinic] = useState('ENT');
  const [date, setDate] = useState('');
  const [size, setSize] = useState('60');
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState('');
  const [pick, setPick] = useState<Cell | null>(null);

  useEffect(() => {
    const ctl = new AbortController();
    const p = new URLSearchParams({ clinic, size });
    if (date) p.set('date', date);
    setData(null); setPick(null); setErr('');
    fetch('/api/v1/slots?' + p, { signal: ctl.signal })
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error); if (!ctl.signal.aborted) setData(d); })
      .catch((e) => { if (e.name !== 'AbortError') setErr(e.message || 'โหลดไม่สำเร็จ'); });
    return () => ctl.abort();
  }, [clinic, date, size]);

  const map = new Map((data?.cells ?? []).map((c) => [c.hcode + '|' + c.start, c]));
  const hosName = (h: string) => data?.hospitals.find((x) => x.hcode === h)?.hospital ?? h;

  return (
    <>
      <PageHeading icon={CalendarDays} title="คิวนัดทั้งเขต">
        ตรวจสอบคิวว่างที่เปิดให้นัดข้ามโรงพยาบาล ตัวเลขในตารางแสดงจำนวนคิวที่ยังรับได้
      </PageHeading>
      <div className="bar">
          <label>คลินิก
            <select value={clinic} onChange={(e) => { setClinic(e.target.value); setDate(''); }}>
              {CLINICS.filter((c) => c.slot).map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
            </select>
          </label>
          <label>วันที่
            <select value={data?.date ?? ''} onChange={(e) => setDate(e.target.value)}>
              {(data?.dates.length ? data.dates : [data?.date ?? '']).map((d) => <option key={d} value={d}>{d || '–'}</option>)}
            </select>
          </label>
          <label>ขนาดสล็อต
            <select value={size} onChange={(e) => setSize(e.target.value)}>
              <option value="60">1 ชั่วโมง</option>
              <option value="30">30 นาที</option>
            </select>
          </label>
        </div>
      {data && data.hospitals.length ? (
        <section className="panel">
          <h2><CalendarClock />{clinicName(clinic)} <small>เหลือ {data.cells.reduce((n, c) => n + Math.max(0, c.slot_left), 0).toLocaleString()} คิว</small></h2>
          <div className="legend slots-key">
            <span><i className="available" />ว่างเกิน 50%</span><span><i className="some" />ว่างมากกว่า 20% ถึง 50%</span>
            <span><i className="few" />ว่างไม่เกิน 20%</span><span><i className="empty" />ไม่เปิดรับ</span>
          </div>
          <p className="swipe-hint">เลื่อนตารางซ้าย–ขวาเพื่อดูเวลาอื่น</p>
          <div className="scroll" tabIndex={0} role="region" aria-label="ตารางคิวนัด">
            <div className="grid" style={{ gridTemplateColumns: `var(--hospital-col) repeat(${data.times.length}, minmax(${size === '30' ? 52 : 64}px, 1fr))`, minWidth: 136 + data.times.length * (size === '30' ? 56 : 68) }}>
              <div className="ch rh">โรงพยาบาล</div>
              {data.times.map((t) => <div key={t} className="ch">{t}</div>)}
              {data.hospitals.map((h) => (
                <HospitalRow key={h.hcode} name={h.hospital} hcode={h.hcode} times={data.times} map={map} pick={pick} onPick={setPick} />
              ))}
            </div>
          </div>
          <p className="selection" aria-live="polite"><Info size={17} />
          {pick
            ? `${hosName(pick.hcode)} · ${clinicName(clinic)} · ${data?.date} ${pick.start}–${addMin(pick.start, Number(size))} น. · รับได้ ${pick.capacity} คิว เหลือ ${Math.max(0, pick.slot_left)} คิว · แพทย์ ${pick.doctor_count} คน`
            : 'แตะช่องเพื่อดูรายละเอียดสล็อต'}
          </p>
        </section>
      ) : <Notice error={err} loading={!data}>ยังไม่มีคิวของ{clinicName(clinic)}ที่เปิดให้นัดข้ามโรงพยาบาล</Notice>}
    </>
  );
}

function HospitalRow({ name, hcode, times, map, pick, onPick }: { name: string; hcode: string; times: string[]; map: Map<string, Cell>; pick: Cell | null; onPick: (c: Cell) => void }) {
  return (
    <>
      <div className="rh">{name}</div>
      {times.map((t) => {
        const c = map.get(hcode + '|' + t);
        if (!c) return <div key={t} className="empty" />;
        const left = c.slot_left, r = c.capacity ? left / c.capacity : 0;
        const tone = left <= 0 ? 'full' : r > 0.5 ? 'available' : r > 0.2 ? 'some' : 'few';
        return (
          <button key={t} type="button" onClick={() => onPick(c)} className={tone} aria-pressed={pick === c}
            aria-label={`${name} ${t} เหลือ ${Math.max(0, left)} คิว`}>
            {left <= 0 ? 'เต็ม' : left}
          </button>
        );
      })}
    </>
  );
}

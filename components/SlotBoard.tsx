'use client';
import { useEffect, useState } from 'react';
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
    fetch('/api/v1/slots?' + p, { signal: ctl.signal })
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error); setData(d); setErr(''); setPick(null); })
      .catch((e) => { if (e.name !== 'AbortError') setErr(e.message || 'โหลดไม่สำเร็จ'); });
    return () => ctl.abort();
  }, [clinic, date, size]);

  const map = new Map((data?.cells ?? []).map((c) => [c.hcode + '|' + c.start, c]));
  const hosName = (h: string) => data?.hospitals.find((x) => x.hcode === h)?.hospital ?? h;

  return (
    <section className="band">
      <div className="wrap">
        <h1>สล็อตนัดว่าง ทั้งเขต</h1>
        <p style={{ maxWidth: '70ch' }}>
          แสดงเฉพาะสล็อตที่โรงพยาบาลเปิดให้นัดข้าม รพ. (<code>open_region = 1</code>) ตัวเลขในช่อง = คิวที่ยังรับได้
        </p>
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
        {err && <p className="err" role="alert">{err}</p>}
        {data && data.hospitals.length ? (
          <div className="scroll">
            <div className="grid" style={{ gridTemplateColumns: `12em repeat(${data.times.length}, minmax(${size === '30' ? 52 : 64}px, 1fr))`, minWidth: 200 + data.times.length * 60 }}>
              <div className="ch" />
              {data.times.map((t) => <div key={t} className="ch">{t}</div>)}
              {data.hospitals.map((h) => (
                <HospitalRow key={h.hcode} name={h.hospital} hcode={h.hcode} times={data.times} map={map} onPick={setPick} />
              ))}
            </div>
          </div>
        ) : (
          <p className="panel mut">{data ? `ยังไม่มีสล็อตของ${clinicName(clinic)}ที่เปิดให้นัดข้าม รพ.` : 'กำลังโหลด…'}</p>
        )}
        <p className="panel" aria-live="polite" style={{ marginTop: 14 }}>
          {pick
            ? `${hosName(pick.hcode)} · ${clinicName(clinic)} · ${data?.date} ${pick.start}–${addMin(pick.start, Number(size))} น. · รับได้ ${pick.capacity} คิว เหลือ ${Math.max(0, pick.slot_left)} คิว · แพทย์ ${pick.doctor_count} คน`
            : 'แตะช่องเพื่อดูรายละเอียดสล็อต'}
        </p>
      </div>
    </section>
  );
}

function HospitalRow({ name, hcode, times, map, onPick }: { name: string; hcode: string; times: string[]; map: Map<string, Cell>; onPick: (c: Cell) => void }) {
  return (
    <>
      <div className="rh">{name}</div>
      {times.map((t) => {
        const c = map.get(hcode + '|' + t);
        if (!c) return <div key={t} className="empty" />;
        const left = c.slot_left, r = c.capacity ? left / c.capacity : 0;
        const bg = left <= 0 ? 'var(--card)' : r > 0.5 ? '#4fb3e8' : r > 0.2 ? '#9fd3f0' : '#ffd2a8';
        return (
          <button key={t} type="button" onClick={() => onPick(c)} style={{ background: bg, color: left <= 0 ? 'var(--mut)' : '#10223a' }}
            aria-label={`${name} ${t} เหลือ ${Math.max(0, left)} คิว`}>
            {left <= 0 ? 'เต็ม' : left}
          </button>
        );
      })}
    </>
  );
}

'use client';
import { useEffect, useState } from 'react';
import { defaultRange, useHospitals } from './useHospitals';

type Row = {
  hcode: string; hospital: string; clinic_code: string; clinic: string; n: number; score: number;
  median_min: number; p90_min: number; pct_over120: number; peak_hour: number | null;
  bottleneck: string; rank_in_hospital: number;
};

export default function PriorityTable() {
  const hospitals = useHospitals();
  const [f, setF] = useState(() => ({ ...defaultRange(30), hcode: '' }));
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    const ctl = new AbortController();
    const p = new URLSearchParams({ from: f.from, to: f.to });
    if (f.hcode) p.set('hcode', f.hcode);
    setRows(null);
    fetch('/api/v1/priority?' + p, { signal: ctl.signal })
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error); setRows(d.rows); setErr(''); })
      .catch((e) => { if (e.name !== 'AbortError') { setErr(e.message || 'โหลดไม่สำเร็จ'); setRows([]); } });
    return () => ctl.abort();
  }, [f.from, f.to, f.hcode]);

  const set = (k: string, v: string) => setF((o) => ({ ...o, [k]: v }));

  return (
    <section className="band">
      <div className="wrap">
        <h1>คลินิกที่ควรทำก่อน</h1>
        <p style={{ maxWidth: '70ch' }}>
          คะแนน = จำนวนผู้ป่วยที่รอเกิน 120 นาที ยิ่งมากยิ่งได้ผลเร็วเมื่อแก้ คลินิก 3 อันดับแรกของแต่ละ รพ. ได้ป้าย “ทำก่อน”
          คอลัมน์ “ติดที่” บอกขั้นตอนที่ใช้เวลามากที่สุด และชั่วโมงเปิดบัตรที่มีคนรอเกินบ่อยที่สุด
        </p>
        <div className="bar">
          <label>โรงพยาบาล
            <select value={f.hcode} onChange={(e) => set('hcode', e.target.value)}>
              <option value="">ทุกโรงพยาบาล</option>
              {hospitals.map((h) => <option key={h.hcode} value={h.hcode}>{h.name}</option>)}
            </select>
          </label>
          <label>ตั้งแต่<input type="date" value={f.from} max={f.to} onChange={(e) => e.target.value && set('from', e.target.value)} /></label>
          <label>ถึง<input type="date" value={f.to} min={f.from} onChange={(e) => e.target.value && set('to', e.target.value)} /></label>
        </div>
        {err && <p className="err" role="alert">{err}</p>}
        <table className="stack">
          <thead>
            <tr><th>อันดับ</th><th>โรงพยาบาล</th><th>คลินิก</th><th className="n">ผู้ป่วย</th><th className="n">มัธยฐาน</th><th className="n">P90</th><th className="n">% เกิน 120</th><th className="n">คะแนน</th><th>ติดที่</th></tr>
          </thead>
          <tbody>
            {rows === null && <tr><td colSpan={9} className="mut">กำลังโหลด…</td></tr>}
            {rows?.length === 0 && !err && <tr><td colSpan={9} className="mut">ยังไม่มีข้อมูลในช่วงวันที่เลือก</td></tr>}
            {rows?.map((r, i) => (
              <tr key={r.hcode + r.clinic_code}>
                <td className="n">{i + 1} {r.rank_in_hospital <= 3 && r.score > 0 && <span className="flag">ทำก่อน</span>}</td>
                <td>{r.hospital}</td>
                <td>{r.clinic}</td>
                <td className="n">{r.n.toLocaleString()}</td>
                <td className="n">{Math.round(r.median_min)} น.</td>
                <td className="n">{Math.round(r.p90_min)} น.</td>
                <td className="n">{r.pct_over120}%</td>
                <td className="n">{r.score.toLocaleString()}</td>
                <td>{r.bottleneck}{r.peak_hour != null ? ` · เปิดบัตร ${r.peak_hour}:00 น.` : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

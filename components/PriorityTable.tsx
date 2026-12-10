'use client';
import { useEffect, useState } from 'react';
import { ChartNoAxesColumnDecreasing, ListOrdered } from 'lucide-react';
import WaitFilters, { initialRange } from './WaitFilters';
import { PageHeading, Notice } from './Ui';

type Row = {
  hcode: string; hospital: string; clinic_code: string; clinic: string; n: number; score: number;
  median_min: number; p90_min: number; pct_over120: number; peak_hour: number | null;
  bottleneck: string; rank_in_hospital: number;
};

export default function PriorityTable() {
  const [f, setF] = useState(initialRange);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    const ctl = new AbortController();
    const p = new URLSearchParams({ from: f.from, to: f.to });
    if (f.hcode) p.set('hcode', f.hcode);
    setRows(null); setErr('');
    fetch('/api/v1/priority?' + p, { signal: ctl.signal })
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error); if (!ctl.signal.aborted) setRows(d.rows); })
      .catch((e) => { if (e.name !== 'AbortError') { setErr(e.message || 'โหลดไม่สำเร็จ'); setRows([]); } });
    return () => ctl.abort();
  }, [f.from, f.to, f.hcode]);

  return (
    <>
      <PageHeading icon={ChartNoAxesColumnDecreasing} title="จัดลำดับคลินิก">
        เรียงตามจำนวนครั้งที่รอเกิน 120 นาที ป้าย “ทำก่อน” ระบุ 3 อันดับแรกของแต่ละโรงพยาบาลที่มีผู้รอเกินเกณฑ์
      </PageHeading>
      <WaitFilters range={f} onChange={setF} />
      {rows?.length ? (
        <section className="panel">
          <h2><ListOrdered />ลำดับที่ควรปรับปรุง <small>{rows.length.toLocaleString()} รายการ</small></h2>
          <p className="note">คะแนนคือจำนวนครั้งที่รอเกินเกณฑ์ จุดคอขวดแสดงขั้นตอนที่ใช้เวลานานที่สุดและช่วงเปิดบัตรที่พบการรอเกินบ่อยที่สุด</p>
          <div className="scroll">
          <table className="stack">
          <thead>
            <tr><th>อันดับ</th><th>โรงพยาบาล</th><th>คลินิก</th><th className="n">ครั้งรับบริการ</th><th className="n">มัธยฐาน</th><th className="n">P90</th><th className="n">% เกิน 120</th><th className="n">คะแนน</th><th>จุดคอขวด</th></tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.hcode + r.clinic_code}>
                <td className="n">{i + 1} {r.rank_in_hospital <= 3 && r.score > 0 && <span className="flag">ทำก่อน</span>}</td>
                <td>{r.hospital}</td>
                <td>{r.clinic}</td>
                <td className="n">{r.n.toLocaleString()}</td>
                <td className="n">{Math.round(r.median_min)} นาที</td>
                <td className="n">{Math.round(r.p90_min)} นาที</td>
                <td className="n">{r.pct_over120}%</td>
                <td className="n"><b className="score">{r.score.toLocaleString()}</b></td>
                <td>{r.bottleneck}{r.peak_hour != null ? ` · เปิดบัตร ${r.peak_hour}:00 น.` : ''}</td>
              </tr>
            ))}
          </tbody>
          </table>
          </div>
        </section>
      ) : <Notice error={err} loading={rows === null}>ยังไม่มีข้อมูลในช่วงวันที่เลือก</Notice>}
    </>
  );
}

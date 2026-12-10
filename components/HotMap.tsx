'use client';
import { useEffect, useState } from 'react';
import { Building2, Clock3, TimerReset, UsersRound, CalendarDays } from 'lucide-react';
import { clinicName } from '@/lib/clinics';
import WaitFilters, { initialRange } from './WaitFilters';
import { Metric, Notice } from './Ui';
import WaitCharts, { type Cell, type Segment } from './WaitCharts';

type Data = {
  from: string; to: string;
  kpi: { n: number; hospitals: number; median_min: number | null; pct_over120: number | null; over120: number };
  cells: Cell[]; segments: Segment[];
};

const date = new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeZone: 'Asia/Bangkok' });

export default function HotMap({ children }: { children: React.ReactNode }) {
  const [range, setRange] = useState(initialRange);
  const [end, setEnd] = useState('doc');
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState('');
  const [metric, setMetric] = useState('med');
  const { from, to, hcode } = range;

  useEffect(() => {
    const ctl = new AbortController();
    const p = new URLSearchParams({ from, to, end });
    if (hcode) p.set('hcode', hcode);
    setData(null);
    setErr('');
    fetch('/api/v1/hotmap?' + p, { signal: ctl.signal })
      .then(async r => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        if (!ctl.signal.aborted) setData(d);
      })
      .catch(e => { if (!ctl.signal.aborted) setErr(e.message || 'โหลดข้อมูลไม่สำเร็จ'); });
    return () => ctl.abort();
  }, [from, to, hcode, end]);

  const k = data?.kpi;
  const worst = data?.cells.reduce<Cell | undefined>((top, c) =>
    c.n >= 5 && (!top || c.median_min > top.median_min) ? c : top, undefined);
  const endLabel = end === 'doc' ? 'เริ่มพบแพทย์' : 'ออกจาก OPD';

  return (
    <>
      <section className="overview panel">
        <header className="hero">
          <div className="hero-text">
            <div className="period"><CalendarDays size={16} />
              {data ? date.format(new Date(data.from)) + ' – ' + date.format(new Date(data.to)) : 'ช่วงวันที่วิเคราะห์'}
            </div>
            <h1>ภาพรวมเวลารอผู้ป่วยนอก</h1>
            <p>{worst
              ? <>มัธยฐานสูงสุดที่ <strong>{clinicName(worst.clinic_code)}</strong> เปิดบัตรเวลา {String(worst.reg_hour).padStart(2, '0')}:00 น. · {worst.median_min} นาที</>
              : 'ติดตามเวลารอและวิเคราะห์จุดคอขวดของแต่ละคลินิก'}</p>
          </div>
          {children}
        </header>
        <WaitFilters range={range} onChange={setRange}>
          <label>นับเวลาจนถึง
            <select value={end} onChange={e => setEnd(e.target.value)}>
              <option value="doc">เริ่มพบแพทย์</option>
              <option value="out">ออกจาก OPD</option>
            </select>
          </label>
        </WaitFilters>
      </section>
      <section className="kpis" aria-label="ตัวชี้วัดเวลารอ">
        <Metric icon={UsersRound} title="รับบริการทั้งหมด" value={k?.n} unit="ครั้ง" />
        <Metric icon={Clock3} title="มัธยฐานเวลารอ" value={k?.median_min} unit="นาที" tone="blue" />
        <Metric icon={TimerReset} title="รอเกิน 120 นาที" value={k?.over120} unit="ครั้ง" tone="orange"
          detail={k?.pct_over120 != null ? k.pct_over120 + '%' : undefined} />
        <Metric icon={Building2} title="โรงพยาบาลที่มีข้อมูล" value={k?.hospitals} unit="แห่ง" tone="violet" />
      </section>
      {data?.cells.length ? (
        <WaitCharts cells={data.cells} segments={data.segments} metric={metric} setMetric={setMetric} />
      ) : (
        <Notice error={err} loading={!data}>ไม่มีข้อมูลในช่วงนี้ ลองเลือกโรงพยาบาลอื่นหรือขยายช่วงวันที่</Notice>
      )}
      <p className="note">นับเวลาจากการเปิดบัตรหรือเวลานัดที่มาทีหลัง จนถึง{endLabel} · ค่าสูงสุดในหัวรายงานเปรียบเทียบเฉพาะกลุ่มที่มีอย่างน้อย 5 ครั้ง</p>
    </>
  );
}

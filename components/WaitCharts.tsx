import { useMemo, useState } from 'react';
import {
  ChartBarStacked, ChevronRight, Grid3X3, Info, Route,
} from 'lucide-react';
import StageArt from './StageArt';
import { CLINICS, clinicName } from '@/lib/clinics';

export type Cell = {
  clinic_code: string; reg_hour: number; n: number; median_min: number; p90_min: number; pct_over120: number;
};
export type Segment = {
  clinic_code: string; n: number; early_min: number; q_screen_min: number;
  q_doctor_min: number; after_doctor_min: number | null; median_min: number;
};

const stages = [
  { key: 'early_min', label: 'มาก่อนนัด' },
  { key: 'q_screen_min', label: 'รอซักประวัติ' },
  { key: 'q_doctor_min', label: 'รอพบแพทย์' },
  { key: 'after_doctor_min', label: 'หลังพบแพทย์' },
] as const;
const order = new Map(CLINICS.map((c, i) => [c.code, i]));
const hour = (h: number) => String(h).padStart(2, '0') + ':00';
const describe = (c: Cell) =>
  `${clinicName(c.clinic_code)} · ${hour(c.reg_hour)} น. · ${c.n.toLocaleString()} ครั้ง · มัธยฐาน ${c.median_min} นาที · P90 ${c.p90_min} นาที · เกิน 120 นาที ${c.pct_over120}%`;
const duration = (n: number | null) => n == null ? 'ไม่มีข้อมูล' : n + ' นาที';

function buildRows(segments: Segment[]) {
  const rows = segments.map(s => ({
    ...s, total: stages.reduce((sum, step) => sum + (s[step.key] ?? 0), 0),
  })).sort((a, b) => b.median_min - a.median_min);
  return { rows, max: Math.max(1, ...rows.map(r => r.total)) };
}

export default function WaitCharts({ cells, segments, metric, setMetric }: {
  cells: Cell[]; segments: Segment[]; metric: string; setMetric: (value: string) => void;
}) {
  const [picked, setPicked] = useState<Cell | null>(null);
  const [selected, setSelected] = useState('');
  const { rows, max } = useMemo(() => buildRows(segments), [segments]);
  const active = rows.find(r => r.clinic_code === selected) ?? rows[0];
  const { clinics, hours, map, countStep } = useMemo(() => {
    const clinics = [...new Set(cells.map(c => c.clinic_code))]
      .sort((a, b) => (order.get(a) ?? 99) - (order.get(b) ?? 99));
    const hrs = cells.map(c => c.reg_hour);
    const start = Math.min(...hrs);
    const hours = Array.from({ length: Math.max(...hrs) - start + 1 }, (_, i) => start + i);
    const map = new Map(cells.map(c => [c.clinic_code + '|' + c.reg_hour, c]));
    const countStep = Math.ceil(Math.max(...cells.map(c => c.n)) / 5);
    return { clinics, hours, map, countStep };
  }, [cells]);
  const isCount = metric === 'n', isPct = metric === 'over';
  const step = isCount ? countStep : isPct ? 20 : 30;
  const unit = isCount ? 'ครั้ง' : isPct ? '%' : 'นาที';
  const choose = (code: string) => { setSelected(code); setPicked(null); };
  return (
    <>
      <div className="charts">
        <section className="panel heat">
          <div className="panel-head">
            <h2><Grid3X3 />เวลารอรายชั่วโมง</h2>
            <select value={metric} onChange={e => setMetric(e.target.value)} aria-label="ค่าที่แสดงในแผนภาพ">
              <option value="med">มัธยฐาน (นาที)</option>
              <option value="p90">P90 (นาที)</option>
              <option value="over">% เกิน 120 นาที</option>
              <option value="n">จำนวนครั้ง</option>
            </select>
          </div>
          <p className="note">แยกตามคลินิกและชั่วโมงที่เปิดบัตร · เลือกช่องเพื่อดูรายละเอียด</p>
          <p className="swipe-hint">เลื่อนตารางซ้าย–ขวาเพื่อดูเวลาอื่น</p>
          <div className="scroll" role="region" aria-label="แผนภาพความร้อน" tabIndex={0}>
            <table className="heatmap">
              <thead><tr><th scope="col">คลินิก</th>{hours.map(h => <th key={h} scope="col">{hour(h)}</th>)}</tr></thead>
              <tbody>{clinics.map(code => (
                <tr key={code}>
                  <th scope="row">{clinicName(code)}</th>
                  {hours.map(h => {
                    const c = map.get(code + '|' + h);
                    if (!c) return <td key={h} className="empty" aria-label="ไม่มีข้อมูล">–</td>;
                    const value = isCount ? c.n : isPct ? c.pct_over120 : metric === 'p90' ? c.p90_min : c.median_min;
                    const level = Math.max(0, Math.min(4, Math.ceil(value / step) - 1));
                    return (
                      <td key={h}><button type="button" className={'level-' + level}
                        aria-label={describe(c)} title={describe(c)} aria-pressed={picked === c}
                        onClick={() => { setPicked(c); setSelected(code); }}>
                        {value}{isPct && '%'}
                      </button></td>
                    );
                  })}
                </tr>
              ))}</tbody>
            </table>
          </div>
          <div className="legend" aria-label="ระดับสี">
            <span>{unit}</span>
            {[0, 1, 2, 3, 4].map(i => (
              <span key={i}><i className={'level-' + i} />
                {i === 0 ? '≤ ' + step : i === 4 ? '> ' + i * step : '>' + i * step + '–' + (i + 1) * step}
              </span>
            ))}
            <span><i className="empty" />ไม่มีข้อมูล</span>
          </div>
          <div className="selection" aria-live="polite"><Info size={16} />
            {picked ? <span>{describe(picked)} · <a href="#journey">ดูเส้นทางผู้ป่วย</a></span> : 'เลือกช่องเพื่อดูจำนวนครั้ง มัธยฐาน P90 และสัดส่วนที่รอเกิน 120 นาที'}
          </div>
        </section>
        <section className="panel bottleneck">
          <div className="panel-head"><h2><ChartBarStacked />วิเคราะห์จุดคอขวด</h2></div>
          <p className="note">เรียงตามมัธยฐานเวลารอรวม (นาที) จากมากไปน้อย</p>
          <div className="legend">
            {stages.map(({ key, label }, i) => <span key={key}><i className={'step-' + i} />{label}</span>)}
          </div>
          <div className="bars">
            {rows.map(r => (
              <button key={r.clinic_code} type="button" aria-pressed={active === r}
                onClick={() => choose(r.clinic_code)} aria-controls="journey"
                aria-label={clinicName(r.clinic_code) + ' มัธยฐาน ' + duration(r.median_min) + ' ' +
                  stages.map(s => s.label + ' ' + duration(r[s.key])).join(' ')}>
                <span>{clinicName(r.clinic_code)}</span>
                <span className="track">
                  {stages.map(({ key, label }, i) => (
                    <i key={key} title={label + ' ' + duration(r[key])} className={'step-' + i}
                      style={{ width: (r[key] ?? 0) / max * 100 + '%' }} />
                  ))}
                </span>
                <b>{r.median_min}</b>
              </button>
            ))}
          </div>
          <p className="note">เลือกแท่งเพื่อดูเวลาแต่ละขั้นตอนด้านล่าง ตัวเลขด้านขวาคือมัธยฐานรวมที่คำนวณจากข้อมูลรายครั้ง</p>
        </section>
      </div>
      {active && (
        <section className="panel journey" id="journey">
          <div className="panel-head">
            <h2><Route />เส้นทางผู้ป่วย <small>Patient Journey</small></h2>
            <select value={active.clinic_code} aria-label="คลินิกสำหรับเส้นทางผู้ป่วย" onChange={e => choose(e.target.value)}>
              {rows.map(r => <option key={r.clinic_code} value={r.clinic_code}>{clinicName(r.clinic_code)}</option>)}
            </select>
          </div>
          <p className="note" aria-live="polite">มัธยฐานรายขั้นตอนของ{clinicName(active.clinic_code)} จากการรับบริการ {active.n.toLocaleString()} ครั้ง ทุกชั่วโมงรวมกัน</p>
          <ol>
            {stages.map(({ key, label }, i) => (
              <li key={key} className={'stage-' + i}>
                <div className="stage-icon"><StageArt index={i} /></div>
                <div>{label}<strong>{duration(active[key])}</strong></div>
                {i < stages.length - 1 && <ChevronRight className="arrow" size={18} />}
              </li>
            ))}
          </ol>
          <p className="note">ช่วงมาก่อนนัดอาจซ้อนกับช่วงรอซักประวัติ ส่วนหลังพบแพทย์นับจากตรวจเสร็จจนออกจาก OPD จึงไม่ควรบวกเวลาทั้งสี่ช่วงเป็นเวลารอรวม</p>
        </section>
      )}
    </>
  );
}

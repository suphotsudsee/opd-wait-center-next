'use client';
import { useEffect, useMemo, useState } from 'react';
import { clinicName, CLINICS } from '@/lib/clinics';
import { defaultRange, useHospitals } from './useHospitals';

type Cell = { clinic_code: string; reg_hour: number; n: number; median_min: number; p90_min: number; pct_over120: number };
type Seg = { clinic_code: string; n: number; early_min: number; q_screen_min: number; q_doctor_min: number; after_doctor_min: number | null; median_min: number };
type Data = {
  from: string; to: string;
  kpi: { n: number; hospitals: number; median_min: number | null; pct_over120: number | null; over120: number };
  cells: Cell[]; segments: Seg[];
};

const STOPS = [[227, 242, 251], [159, 211, 240], [255, 210, 168], [255, 122, 26], [184, 50, 0]];
function color(v: number, max: number) {
  const t = Math.max(0, Math.min(1, v / max));
  const i = Math.min(3, Math.floor(t * 4)), f = t * 4 - i;
  return `rgb(${STOPS[i].map((x, k) => Math.round(x + (STOPS[i + 1][k] - x) * f)).join(',')})`;
}
const SEG_COLORS = ['#c9d6e2', '#4fb3e8', '#ff7a1a', '#1d5d8c'];
const ORDER = Object.fromEntries(CLINICS.map((c, i) => [c.code, i]));

const ICON_PATHS = ['M4 20v-3a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v3 M12 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8','M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20 M12 6v6l4 2','M3 12h4l3-7 4 14 3-7h4','M3 22V6h18v16 M9 22v-5h6v5 M9 10h6 M12 7v6'];
function ServiceIcon({ index }: { index: number }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={ICON_PATHS[index]} /></svg>;
}
function HeroArt() {
  return <svg className="hero-art" viewBox="0 0 280 180" role="img" aria-label="ภาพประกอบโรงพยาบาลและการติดตามระยะเวลารอคอย">
    <rect x="12" y="10" width="256" height="160" rx="28" fill="#ffffff" opacity=".12"/>
    <rect x="45" y="48" width="126" height="104" rx="12" fill="#e8fffa"/>
    <rect x="85" y="28" width="46" height="42" rx="9" fill="#b8eee4"/>
    <path d="M108 37v24m-12-12h24" stroke="#087e83" strokeWidth="8" strokeLinecap="round"/>
    {[62,100,138].map(x=><rect key={x} x={x} y="82" width="18" height="22" rx="4" fill="#65bfc4"/>)}
    <rect x="92" y="120" width="32" height="32" rx="5" fill="#087e83"/>
    <circle cx="204" cy="91" r="45" fill="#fff" stroke="#a7e8df" strokeWidth="7"/>
    <path d="M204 64v27l19 12" fill="none" stroke="#075e67" strokeWidth="6" strokeLinecap="round"/>
    <path d="M178 150h12l8-13 10 21 9-8h24" fill="none" stroke="#a7e8df" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>;
}
export default function HotMap() {
  const hospitals = useHospitals();
  const [f, setF] = useState(() => ({ ...defaultRange(30), hcode: '', end: 'doc', metric: 'med' }));
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const ctl = new AbortController();
    const p = new URLSearchParams({ from: f.from, to: f.to, end: f.end });
    if (f.hcode) p.set('hcode', f.hcode);
    setLoading(true);
    fetch('/api/v1/hotmap?' + p, { signal: ctl.signal })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || 'โหลดไม่สำเร็จ');
        setData(d); setErr('');
      })
      .catch((e) => { if (e.name !== 'AbortError') setErr(e.message); })
      .finally(() => setLoading(false));
    return () => ctl.abort();
  }, [f.from, f.to, f.hcode, f.end]);

  const view = useMemo(() => {
    if (!data) return null;
    const clinics = [...new Set(data.cells.map((c) => c.clinic_code))].sort((a, b) => (ORDER[a] ?? 99) - (ORDER[b] ?? 99));
    const hrsAll = data.cells.map((c) => c.reg_hour);
    const hours: number[] = [];
    if (hrsAll.length) for (let h = Math.max(5, Math.min(...hrsAll)); h <= Math.min(20, Math.max(...hrsAll)); h++) hours.push(h);
    const map = new Map(data.cells.map((c) => [c.clinic_code + '|' + c.reg_hour, c]));
    const worst = data.cells.filter((c) => c.n >= 5).sort((a, b) => b.median_min - a.median_min)[0];
    return { clinics, hours, map, worst };
  }, [data]);

  const set = (k: string, v: string) => setF((o) => ({ ...o, [k]: v }));
  const hosName = (h: string) => hospitals.find((x) => x.hcode === h)?.name ?? h;
  const k = data?.kpi;

  return (
    <>
      <header className="band head">
        <div className="wrap">
          <div className="hero-copy"><div><p className="small" style={{ marginBottom: 6 }}>
            ศูนย์ข้อมูลระยะเวลารอคอย OPD · เขตสุขภาพที่ 10 {f.hcode ? '· ' + hosName(f.hcode) : '· ทุกโรงพยาบาล'}
          </p>
          <h1>
            {!k || !k.n
              ? loading ? 'กำลังคำนวณ…' : 'ยังไม่มีข้อมูลในช่วงวันที่เลือก'
              : `ผู้ป่วย ${Math.round(k.pct_over120 ?? 0)}% รอเกิน 2 ชั่วโมง` +
                (view?.worst ? ` — หนักสุดที่${clinicName(view.worst.clinic_code)} กลุ่มเปิดบัตร ${view.worst.reg_hour}:00 น.` : '')}
          </h1>
          <p>
            นับจากเวลานัด (ถ้ามาก่อนนัด) หรือเวลาเปิดบัตร ถึง{f.end === 'doc' ? 'เริ่มพบแพทย์' : 'ออกจาก OPD'} · {data?.from} ถึง {data?.to}
          </p>
          </div><HeroArt /></div><div className="kpis">
            <div className="kpi"><ServiceIcon index={0} /><b>{(k?.n ?? 0).toLocaleString()}</b><span>visit ที่นำมาคำนวณ</span></div>
            <div className="kpi"><ServiceIcon index={1} /><b>{k?.median_min != null ? Math.round(k.median_min) + ' นาที' : '–'}</b><span>มัธยฐานเวลารอรวม</span></div>
            <div className="kpi hot"><ServiceIcon index={2} /><b>{(k?.over120 ?? 0).toLocaleString()}</b><span>ราย รอเกิน 120 นาที</span></div>
            <div className="kpi"><ServiceIcon index={3} /><b>{k?.hospitals ?? 0} แห่ง</b><span>โรงพยาบาลที่มีข้อมูล</span></div>
          </div>
        </div>
      </header>

      <section className="band">
        <div className="wrap">
          <div className="journey" aria-label="ขั้นตอนการวิเคราะห์เวลารอ">
            {['มาก่อนนัด','รอซักประวัติ','รอพบแพทย์','พบแพทย์ถึงออกจาก OPD'].map((label,i)=><div className="journey-step" key={label}><ServiceIcon index={i}/><div><small>ช่วงที่ {i+1}</small><strong>{label}</strong></div></div>)}
          </div>
          <div className="bar">
            <label>โรงพยาบาล
              <select value={f.hcode} onChange={(e) => set('hcode', e.target.value)}>
                <option value="">ทุกโรงพยาบาล</option>
                {hospitals.map((h) => <option key={h.hcode} value={h.hcode}>{h.name}</option>)}
              </select>
            </label>
            <label>ตั้งแต่<input type="date" value={f.from} max={f.to} onChange={(e) => e.target.value && set('from', e.target.value)} /></label>
            <label>ถึง<input type="date" value={f.to} min={f.from} onChange={(e) => e.target.value && set('to', e.target.value)} /></label>
            <label>ค่าที่แสดง
              <select value={f.metric} onChange={(e) => set('metric', e.target.value)}>
                <option value="med">มัธยฐานเวลารอ (นาที)</option>
                <option value="p90">P90 (นาที)</option>
                <option value="over">% ที่รอเกิน 120 นาที</option>
                <option value="n">จำนวนผู้ป่วย</option>
              </select>
            </label>
            <label>นับถึง
              <select value={f.end} onChange={(e) => set('end', e.target.value)}>
                <option value="doc">เริ่มพบแพทย์</option>
                <option value="out">ออกจาก OPD</option>
              </select>
            </label>
          </div>
          {err && <p className="err" role="alert">{err}</p>}

          <div className="two">
            <div>
              <h2>คลินิก × ชั่วโมงที่เปิดบัตร</h2>
              <p className="note">ช่องว่าง = ไม่มีผู้ป่วยเปิดบัตรช่วงนั้น · ชี้ที่ช่องเพื่อดูจำนวนราย</p>
              {view && view.clinics.length > 0 ? (
                <div className="scroll">
                  <div className="grid" style={{ gridTemplateColumns: `10em repeat(${view.hours.length}, minmax(48px, 1fr))`, minWidth: 140 + view.hours.length * 50 }}>
                    <div className="ch" />
                    {view.hours.map((h) => <div key={h} className="ch">{String(h).padStart(2, '0')}:00</div>)}
                    {view.clinics.map((c) => (
                      <Row key={c} clinic={c} hours={view.hours} map={view.map} metric={f.metric} />
                    ))}
                  </div>
                </div>
              ) : (
                <p className="panel mut">{loading ? 'กำลังโหลด…' : 'ไม่มีข้อมูล ลองขยายช่วงวันที่ หรือส่งข้อมูลที่หน้า “ส่งข้อมูล”'}</p>
              )}
              <div className="legend">สั้น <i /> ยาว</div>
            </div>
            <div>
              <h2>เวลาไปหมดที่ช่วงไหน</h2>
              <p className="note">มัธยฐานนาทีต่อขั้นตอน แยกตามคลินิก</p>
              <div className="small">
                {['มาก่อนนัด', 'รอซักประวัติ', 'รอพบแพทย์', 'พบแพทย์→ออก'].map((t, i) => (
                  <span key={t} style={{ marginRight: 10, whiteSpace: 'nowrap' }}><span className="sw" style={{ background: SEG_COLORS[i] }} />{t}</span>
                ))}
              </div>
              <Segments segs={data?.segments ?? []} />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function Row({ clinic, hours, map, metric }: { clinic: string; hours: number[]; map: Map<string, Cell>; metric: string }) {
  return (
    <>
      <div className="rh">{clinicName(clinic)}</div>
      {hours.map((h) => {
        const c = map.get(clinic + '|' + h);
        if (!c) return <div key={h} className="empty" />;
        let v: number, bg: string, label: string, dark: boolean;
        if (metric === 'over') { v = c.pct_over120; bg = color(v, 100); label = Math.round(v) + '%'; dark = v > 60; }
        else if (metric === 'n') { v = c.n; bg = color(v, 40); label = String(v); dark = v > 24; }
        else { v = metric === 'p90' ? c.p90_min : c.median_min; bg = color(v, 180); label = String(Math.round(v)); dark = v > 110; }
        return (
          <div key={h} title={`${clinicName(clinic)} ${h}:00 น. · ${c.n} ราย · มัธยฐาน ${Math.round(c.median_min)} นาที · เกิน 120 นาที ${c.pct_over120}%`}
            style={{ background: bg, color: dark ? '#fff' : '#10223a' }}>
            {label}
          </div>
        );
      })}
    </>
  );
}

function Segments({ segs }: { segs: Seg[] }) {
  const rows = segs
    .map((s) => ({ c: s.clinic_code, v: [s.early_min, s.q_screen_min, s.q_doctor_min, s.after_doctor_min ?? 0].map((x) => Math.max(0, x || 0)) }))
    .sort((a, b) => (ORDER[a.c] ?? 99) - (ORDER[b.c] ?? 99));
  const max = Math.max(1, ...rows.map((r) => r.v.reduce((a, b) => a + b, 0)));
  if (!rows.length) return <p className="mut">–</p>;
  return (
    <div className="seg">
      {rows.map((r) => {
        const tot = r.v.reduce((a, b) => a + b, 0);
        return (
          <div className="row" key={r.c}>
            <span>{clinicName(r.c)}</span>
            <div className="st">
              {r.v.map((x, i) => <span key={i} title={`${Math.round(x)} นาที`} style={{ width: `${(x / max) * 100}%`, background: SEG_COLORS[i] }} />)}
            </div>
            <span style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{Math.round(tot)} น.</span>
          </div>
        );
      })}
    </div>
  );
}

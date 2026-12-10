import { RotateCcw } from 'lucide-react';
import { defaultRange, useHospitals } from './useHospitals';

export type Range = { hcode: string; from: string; to: string };
export const initialRange = () => ({ ...defaultRange(30), hcode: '' });

export default function WaitFilters({ range, onChange, children }: {
  range: Range;
  onChange: (range: Range) => void;
  children?: React.ReactNode;
}) {
  const hospitals = useHospitals();
  return (
    <div className="bar filters">
      <label>โรงพยาบาล
        <select value={range.hcode} onChange={e => onChange({ ...range, hcode: e.target.value })}>
          <option value="">ทุกโรงพยาบาล</option>
          {hospitals.map(h => <option key={h.hcode} value={h.hcode}>{h.name}</option>)}
        </select>
      </label>
      <label>ตั้งแต่วันที่
        <input type="date" value={range.from} max={range.to}
          onChange={e => e.target.value && onChange({ ...range, from: e.target.value })} />
      </label>
      <label>ถึงวันที่
        <input type="date" value={range.to} min={range.from}
          onChange={e => e.target.value && onChange({ ...range, to: e.target.value })} />
      </label>
      {children}
      <button className="square" type="button" aria-label="รีเซ็ตโรงพยาบาลและวันที่" title="ทุกโรงพยาบาล · 30 วันล่าสุด"
        onClick={() => onChange(initialRange())}><RotateCcw size={18} /></button>
    </div>
  );
}

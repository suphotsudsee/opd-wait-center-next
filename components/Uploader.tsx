'use client';
import { useState } from 'react';
import { Building2, FileSpreadsheet, FileCheck2, Upload, Send, ClipboardPaste } from 'lucide-react';
import { PageHeading } from './Ui';
import PasswordInput from './PasswordInput';
import { bannedColumns, parseCSV, validateBatch, type Row, type RowError } from '@/lib/validate';

const BATCH = 5000;
const TEMPLATE = {
  visit:
    'hcode,visit_date,visit_id,clinic_code,local_clinic,visit_type,appt_time,register_time,arrive_time,screen_start,screen_end,doctor_start,doctor_end,rx_time,discharge_time,his_type\n' +
    '99002,2026-12-08,9f2c1a7e0b11d4a2,MED,011,A,08:00,07:52,,07:58,08:03,08:41,08:49,08:55,09:20,HOSxP\n',
  slot:
    'hcode,clinic_code,slot_date,slot_start,slot_minutes,capacity,booked,doctor_count,open_region\n' +
    '99002,ENT,2026-12-10,13:00,60,10,4,1,1\n',
};

type Result = { received: number; accepted: number; rejected: number; errors: RowError[]; fatal?: string };

export default function Uploader() {
  const [kind, setKind] = useState<'visit' | 'slot'>('visit');
  const [hcode, setHcode] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [his, setHis] = useState('');
  const [text, setText] = useState('');
  const [check, setCheck] = useState<{ rows: Row[]; ok: number; errors: RowError[]; banned: string[] } | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState('');
  const [formErr, setFormErr] = useState('');
  const [reset, setReset] = useState(0);

  function runCheck(t = text) {
    const { header, rows } = parseCSV(t);
    const banned = bannedColumns(header);
    const v = validateBatch(kind, rows, { rowBase: 2, hcode: /^\d{5}$/.test(hcode) ? hcode : undefined });
    setCheck({ rows, ok: v.ok.length, errors: v.errors, banned });
    setResult(null);
  }

  async function onFile(f: File | undefined) {
    if (!f) return;
    const t = await f.text();
    setText(t);
    runCheck(t);
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setReset((n) => n + 1); // ส่งฟอร์มแล้วกลับไปซ่อน API key
    if (!/^\d{5}$/.test(hcode)) return setFormErr('กรอก hcode 5 หลักของโรงพยาบาล');
    if (!apiKey.trim()) return setFormErr('กรอก API key ของโรงพยาบาล');
    const { rows, header } = parseCSV(text);
    if (!rows.length) return setFormErr('ยังไม่มีข้อมูล CSV');
    if (bannedColumns(header).length) return setFormErr('ไฟล์มีคอลัมน์ข้อมูลส่วนบุคคล ลบออกก่อนส่ง');
    setFormErr('');
    const url = kind === 'visit' ? '/api/v1/opd-visits' : '/api/v1/clinic-slots';
    const total: Result = { received: 0, accepted: 0, rejected: 0, errors: [] };
    try {
      for (let i = 0; i < rows.length; i += BATCH) {
        setBusy(`กำลังส่งแถว ${i + 1}–${Math.min(i + BATCH, rows.length)} จาก ${rows.length}`);
        const part = rows.slice(i, i + BATCH);
        const r = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey.trim() },
          body: JSON.stringify({ hcode, his_type: his || undefined, rows: part }),
        });
        const d = await r.json();
        if (r.status === 401 || r.status === 413 || r.status === 400 || r.status >= 500 || (r.status === 422 && d.error && !d.errors)) {
          total.fatal = d.error + (d.detail ? ` (${d.detail})` : '');
          break;
        }
        total.received += d.received ?? 0;
        total.accepted += d.accepted ?? 0;
        total.rejected += d.rejected ?? 0;
        // แปลงเลขแถวในชุดย่อยกลับเป็นเลขบรรทัดในไฟล์
        for (const er of d.errors ?? []) total.errors.push({ row: er.row + i + 1, msg: er.msg });
      }
    } catch {
      total.fatal = 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้';
    }
    setBusy('');
    setResult(total);
  }

  async function copyTemplate() {
    setText(TEMPLATE[kind]);
    setResult(null);
    try { await navigator.clipboard.writeText(TEMPLATE[kind]); } catch { /* ไม่มีสิทธิ์ clipboard ก็ไม่เป็นไร */ }
    setCheck(null);
  }

  return (
    <div className="narrow">
      <PageHeading icon={Upload} title="ส่งข้อมูลเข้าส่วนกลาง">
        ส่งไฟล์ CSV ผ่าน API ครั้งละไม่เกิน {BATCH.toLocaleString()} แถว ระบบจะอัปเดตรายการเดิมเมื่อส่งซ้ำ
      </PageHeading>
      <form onSubmit={send} className="upload">
        <section className="panel">
          <h2><Building2 />ข้อมูลโรงพยาบาล</h2>
          <div className="credentials">
            <label>ชนิดข้อมูล
              <select value={kind} onChange={(e) => { setKind(e.target.value as 'visit' | 'slot'); setCheck(null); setResult(null); }}>
                <option value="visit">opd_visit (รายครั้ง)</option>
                <option value="slot">clinic_slot (สล็อตนัด)</option>
              </select>
            </label>
            <label>รหัสโรงพยาบาล (hcode)
              <input type="text" inputMode="numeric" maxLength={5} value={hcode} onChange={(e) => { setHcode(e.target.value.trim()); setCheck(null); setResult(null); }} placeholder="ตัวเลข 5 หลัก" />
            </label>
            <label>ระบบ HIS (ไม่บังคับ)
              <select value={his} onChange={(e) => setHis(e.target.value)}>
                <option value="">ตามไฟล์</option>
                {['HOSxP', 'HOSxP XE', 'Smart HI', 'HomeC', 'HIMPRO', 'MBase'].map((h) => <option key={h}>{h}</option>)}
              </select>
            </label>
            <PasswordInput label="API key" value={apiKey} onChange={setApiKey} resetSignal={reset} placeholder="ระบุ API key ของโรงพยาบาล" />
          </div>
        </section>
        <section className="panel">
          <h2><FileSpreadsheet />ไฟล์ข้อมูล</h2>
          <p className="note">เลือกไฟล์หรือวางข้อมูลด้านล่าง โดยลบคอลัมน์ที่ระบุตัวผู้ป่วย เช่น HN, CID และชื่อ ก่อนส่ง</p>
          <div className="file-row">
            <label>ไฟล์ CSV<input type="file" accept=".csv,text/csv" onChange={(e) => onFile(e.target.files?.[0])} /></label>
            <button type="button" onClick={copyTemplate}><ClipboardPaste size={17} />ใส่เทมเพลต</button>
          </div>
          <textarea value={text} onChange={(e) => { setText(e.target.value); setCheck(null); setResult(null); }} spellCheck={false}
            placeholder="หรือวางข้อความ CSV ที่นี่ (บรรทัดแรกเป็นหัวคอลัมน์)" aria-label="ข้อความ CSV" />
          <div className="actions">
            <button type="button" onClick={() => runCheck()} disabled={!text.trim()}><FileCheck2 size={18} />ตรวจก่อนส่ง</button>
            <button type="submit" className="primary" disabled={!!busy || !text.trim()}><Send size={17} />ส่งเข้าระบบ</button>
            {busy && <span className="mut" aria-live="polite">{busy}</span>}
          </div>
          {formErr && <p className="err" role="alert" style={{ margin: 0 }}>{formErr}</p>}
        </section>
      </form>

        {check && (
          <div className="panel" aria-live="polite">
            <h2>ผลตรวจในเบราว์เซอร์</h2>
            {check.banned.length > 0 && <p className="err">พบคอลัมน์ข้อมูลส่วนบุคคล {check.banned.join(', ')} — ระบบจะปฏิเสธทั้งไฟล์</p>}
            <p><span className="ok">ผ่าน {check.ok.toLocaleString()} แถว</span> · <span className={check.errors.length ? 'err' : 'mut'}>ไม่ผ่าน {check.errors.length.toLocaleString()} แถว</span></p>
            <Errors errors={check.errors} />
          </div>
        )}

        {result && (
          <div className="panel" aria-live="polite">
            <h2>ผลการส่ง</h2>
            {result.fatal ? <p className="err" role="alert">{result.fatal}</p> : (
              <p>
                <span className="ok">บันทึกแล้ว {result.accepted.toLocaleString()} แถว</span> ·{' '}
                <span className={result.rejected ? 'err' : 'mut'}>ไม่ผ่าน {result.rejected.toLocaleString()} แถว</span> จากที่ส่ง {result.received.toLocaleString()} แถว
              </p>
            )}
            <Errors errors={result.errors} />
          </div>
        )}
    </div>
  );
}

function Errors({ errors }: { errors: RowError[] }) {
  if (!errors.length) return null;
  return (
    <>
      <table className="stack">
        <thead><tr><th>บรรทัด</th><th>ปัญหา</th></tr></thead>
        <tbody>
          {errors.slice(0, 100).map((e) => <tr key={e.row}><td className="n">{e.row}</td><td>{e.msg.join(' · ')}</td></tr>)}
        </tbody>
      </table>
      {errors.length > 100 && <p className="note">แสดง 100 แถวแรกจาก {errors.length.toLocaleString()} แถว</p>}
    </>
  );
}

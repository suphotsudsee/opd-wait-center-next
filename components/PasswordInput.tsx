'use client';
import { useEffect, useId, useState } from 'react';

/**
 * ช่องรหัสลับ (API key) พร้อมปุ่มรูปตาสลับแสดง/ซ่อน
 * - เริ่มต้นซ่อนเสมอ, ปุ่มเป็น type="button" จึงไม่ส่งฟอร์มและไม่เปลี่ยนค่า
 * - ใช้คีย์บอร์ดได้ (Tab ไปที่ปุ่มแล้วกด Enter/Space), มี aria-label และ aria-pressed
 * - เปลี่ยนค่า resetSignal เมื่อส่งฟอร์มหรือปิดฟอร์ม เพื่อกลับไปซ่อน
 */
export default function PasswordInput(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  resetSignal?: number;
  autoComplete?: string;
  placeholder?: string;
}) {
  const id = useId();
  const [show, setShow] = useState(false);
  useEffect(() => setShow(false), [props.resetSignal]);
  return (
    <div className="field">
      <label htmlFor={id}>{props.label}</label>
      <div className="pw">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
          autoComplete={props.autoComplete ?? 'off'}
          placeholder={props.placeholder}
          spellCheck={false}
        />
        <button
          type="button"
          aria-label={show ? 'ซ่อนรหัส' : 'แสดงรหัส'}
          aria-pressed={show}
          aria-controls={id}
          title={show ? 'ซ่อนรหัส' : 'แสดงรหัส'}
          onClick={() => setShow((s) => !s)}
        >
          {show ? <EyeSlash /> : <Eye />}
        </button>
      </div>
    </div>
  );
}

function Eye() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}
function EyeSlash() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7c1.8 0 3.4-.5 4.8-1.3" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
      <path d="M3 3l18 18" />
    </svg>
  );
}

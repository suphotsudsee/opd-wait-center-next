'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  Activity, ArrowUpFromLine, CalendarDays, ChartNoAxesColumnDecreasing, CodeXml,
  HeartPulse, LayoutDashboard, Menu, Moon, Sun, X,
} from 'lucide-react';

const links = [
  ['/', 'ภาพรวม', LayoutDashboard],
  ['/priority', 'จัดลำดับคลินิก', ChartNoAxesColumnDecreasing],
  ['/doq', 'คิวนัดทั้งเขต', CalendarDays],
  ['/status', 'สถานะการส่ง', Activity],
  ['/upload', 'ส่งข้อมูล', ArrowUpFromLine],
  ['/docs', 'คู่มือ API', CodeXml],
] as const;

function toggleTheme() {
  const root = document.documentElement;
  const theme = getComputedStyle(root).colorScheme === 'dark' ? 'light' : 'dark';
  root.dataset.theme = theme;
  try { localStorage.setItem('opd-theme', theme); } catch { /* ใช้ได้แม้ปิดที่เก็บข้อมูล */ }
}

export default function Nav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => { setOpen(false); }, [path]);

  return (
    <header className="top" onKeyDown={(e) => {
      if (open && e.key === 'Escape') { setOpen(false); trigger.current?.focus(); }
    }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <div className="wrap top-inner">
        <Link className="brand" href="/" onClick={() => setOpen(false)}>
          <span className="mark"><HeartPulse size={27} strokeWidth={2.3} /></span>
          <span>OPD Wait Center<small>เขตสุขภาพที่ 10</small></span>
        </Link>
        <button type="button" className="square theme" onClick={toggleTheme}>
          <span className="night"><Moon size={20} /><span className="sr">เปิดโหมดมืด</span></span>
          <span className="day"><Sun size={20} /><span className="sr">เปิดโหมดสว่าง</span></span>
        </button>
        <button className="square menu" ref={trigger} type="button" aria-controls="links"
          aria-label={open ? 'ปิดเมนู' : 'เปิดเมนู'} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <X /> : <Menu />}
        </button>
        <nav id="links" className={open ? 'open' : ''} aria-label="เมนูหลัก">
          {links.map(([href, label, Icon]) => (
            <Link key={href} href={href} aria-current={path === href ? 'page' : undefined} onClick={() => setOpen(false)}>
              <Icon size={18} />{label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}

'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  ['/', 'Hot Map'],
  ['/priority', 'ทำที่ไหนก่อน'],
  ['/doq', 'สล็อตนัดทั้งเขต'],
  ['/status', 'สถานะการส่ง'],
  ['/upload', 'ส่งข้อมูล'],
  ['/docs', 'API'],
] as const;

export default function Nav() {
  const path = usePathname();
  return (
    <nav className="tabs" aria-label="เมนูหลัก">
      <div className="in">
        <strong style={{ flex: 'none', alignSelf: 'center', marginRight: 10, whiteSpace: 'nowrap', fontFamily: 'Outfit, sans-serif' }}>
          OPD Wait · เขต 10
        </strong>
        {LINKS.map(([href, label]) => (
          <Link key={href} href={href} aria-current={path === href ? 'page' : undefined}>
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}

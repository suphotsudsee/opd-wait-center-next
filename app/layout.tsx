import type { Metadata, Viewport } from 'next';
import Nav from '@/components/Nav';
import StackLabels from '@/components/StackLabels';
import './globals.css';

export const metadata: Metadata = {
  title: 'OPD Wait Center เขตสุขภาพที่ 10',
  description: 'ศูนย์ข้อมูลระยะเวลารอคอยผู้ป่วยนอก — Hot Map, จัดลำดับคลินิก, สล็อตนัดทั้งเขต และ API รับข้อมูลจากโรงพยาบาล',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Outfit:wght@600&family=IBM+Plex+Sans+Thai:wght@400;600&display=swap"
        />
      </head>
      <body>
        <Nav />
        <StackLabels />
        <main>{children}</main>
        <footer className="band small mut">
          <div className="wrap">ศูนย์ข้อมูลระยะเวลารอคอย OPD เขตสุขภาพที่ 10 · ข้อมูลไม่มี HN/CID ตาม PDPA</div>
        </footer>
      </body>
    </html>
  );
}

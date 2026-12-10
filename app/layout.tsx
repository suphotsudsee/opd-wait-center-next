import type { Metadata, Viewport } from 'next';
import Nav from '@/components/Nav';
import StackLabels from '@/components/StackLabels';
import '@fontsource-variable/outfit';
import '@fontsource/ibm-plex-sans-thai/thai-400.css';
import '@fontsource/ibm-plex-sans-thai/thai-500.css';
import '@fontsource/ibm-plex-sans-thai/thai-600.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'OPD Wait Center · เขตสุขภาพที่ 10',
  description: 'ศูนย์ข้อมูลระยะเวลารอคอยผู้ป่วยนอก จัดลำดับคลินิก ติดตามการส่งข้อมูลและตรวจสอบคิวนัดข้ามโรงพยาบาล',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

const initTheme = `try {
  const theme = localStorage.getItem('opd-theme');
  if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
} catch {}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: initTheme }} /></head>
      <body>
        <a className="skip" href="#main">ข้ามไปยังเนื้อหา</a>
        <Nav />
        <StackLabels />
        <main id="main" className="wrap">
          {process.env.OPD_SAMPLE_PREVIEW === '1' && (
            <div className="preview">โหมดทดสอบ · ข้อมูลจำลองจากไฟล์ตัวอย่าง</div>
          )}
          {children}
        </main>
        <footer className="wrap">ศูนย์ข้อมูลระยะเวลารอคอย OPD · เขตสุขภาพที่ 10</footer>
      </body>
    </html>
  );
}

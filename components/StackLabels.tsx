'use client';
import { useEffect } from 'react';

/** บนจอแคบ ตาราง .stack จะแสดงเป็นการ์ด — เติมชื่อคอลัมน์ให้แต่ละช่อง */
export default function StackLabels() {
  useEffect(() => {
    const label = () => {
      for (const c of document.querySelectorAll<HTMLTableCellElement>('.stack td:not([data-l])')) {
        let i = 0, p = c.previousElementSibling as HTMLTableCellElement | null;
        while (p) { i += p.colSpan; p = p.previousElementSibling as HTMLTableCellElement | null; }
        c.dataset.l = c.closest('table')?.rows[0]?.cells[i]?.textContent ?? '';
      }
    };
    label();
    const mo = new MutationObserver(label);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, []);
  return null;
}

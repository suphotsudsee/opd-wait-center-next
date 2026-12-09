#!/usr/bin/env node
// ส่งไฟล์ CSV เข้า API ส่วนกลาง แบ่งชุดละไม่เกิน 5,000 แถว (ใช้ Node 18 ขึ้นไป ไม่ต้องติดตั้งอะไรเพิ่ม)
//
//   OPD_API_KEY=<key> node scripts/send-csv.mjs --url https://opd.example.go.th --hcode 99002 \
//       --type visit --file opd_visit_2026-12-08.csv [--his HOSxP] [--batch 5000]
//
// แนะนำให้ส่ง API key ผ่านตัวแปร OPD_API_KEY แทน --key เพื่อไม่ให้ค้างในประวัติคำสั่ง
import { readFileSync } from 'node:fs';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((a, v, i, all) => (v.startsWith('--') ? [...a, [v.slice(2), all[i + 1]]] : a), []),
);
const url = (args.url || process.env.OPD_API_URL || '').replace(/\/$/, '');
const key = args.key || process.env.OPD_API_KEY;
const hcode = args.hcode || process.env.OPD_HCODE;
const type = args.type === 'slot' ? 'slot' : 'visit';
const batch = Math.min(5000, Number(args.batch || 5000));
if (!url || !key || !hcode || !args.file) {
  console.error('ต้องระบุ --url --hcode --file และ API key (--key หรือ OPD_API_KEY)');
  process.exit(2);
}

const lines = readFileSync(args.file, 'utf8').replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
const [header, ...rows] = lines;
const endpoint = `${url}/api/v1/${type === 'visit' ? 'opd-visits' : 'clinic-slots'}`;
let accepted = 0, rejected = 0, failed = false;

for (let i = 0; i < rows.length; i += batch) {
  const part = rows.slice(i, i + batch);
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'X-Hcode': hcode,
      ...(args.his ? { 'X-His-Type': args.his } : {}),
      'Content-Type': 'text/csv; charset=utf-8',
    },
    body: [header, ...part].join('\n'),
  });
  const d = await res.json().catch(() => ({}));
  if (![200, 207, 422].includes(res.status) || d.accepted === undefined) {
    console.error(`ชุดที่ ${i / batch + 1}: HTTP ${res.status} ${d.error || ''} ${d.detail || ''}`);
    failed = true;
    break;
  }
  accepted += d.accepted;
  rejected += d.rejected;
  for (const e of d.errors || []) console.log(`  บรรทัด ${e.row + i}: ${e.msg.join(' · ')}`);
  console.log(`ชุดที่ ${i / batch + 1}: บันทึก ${d.accepted} ไม่ผ่าน ${d.rejected}`);
}
console.log(`รวม: บันทึก ${accepted} แถว ไม่ผ่าน ${rejected} แถว จาก ${rows.length} แถว`);
process.exit(failed ? 1 : rejected ? 3 : 0);

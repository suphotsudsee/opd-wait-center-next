#!/usr/bin/env node
// สร้าง/อัปเดตโครงสร้างฐานข้อมูลจาก db/schema.sql (รันซ้ำได้) — Docker เรียกก่อนเปิดเว็บทุกครั้ง
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import pg from 'pg';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('[migrate] ยังไม่ได้ตั้งค่า DATABASE_URL');
  process.exit(1);
}
const file = join(dirname(fileURLToPath(import.meta.url)), '..', 'db', 'schema.sql');
const sql = readFileSync(file, 'utf8');

for (let attempt = 1; ; attempt++) {
  const client = new pg.Client({ connectionString: url });
  try {
    await client.connect();
    client.on('notice', () => {});
    await client.query(sql);
    await client.end();
    console.log('[migrate] schema พร้อมใช้งาน');
    break;
  } catch (e) {
    await client.end().catch(() => {});
    const msg = e instanceof Error ? e.message : String(e);
    const retryable = /ECONNREFUSED|ENOTFOUND|starting up|EAI_AGAIN|terminating/.test(msg);
    if (!retryable || attempt >= 30) {
      console.error('[migrate] ล้มเหลว:', msg);
      process.exit(1);
    }
    console.log(`[migrate] รอฐานข้อมูล (${attempt}/30): ${msg}`);
    await new Promise((r) => setTimeout(r, 2000));
  }
}

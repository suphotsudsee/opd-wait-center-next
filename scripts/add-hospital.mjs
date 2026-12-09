#!/usr/bin/env node
// เพิ่มโรงพยาบาลและออก API key ใหม่ (หรือหมุน key เดิม) — key จะแสดงครั้งเดียว ฐานข้อมูลเก็บเฉพาะค่าแฮช
//
//   DATABASE_URL=postgres://... node scripts/add-hospital.mjs --hcode 10669 \
//       --name "รพ.สรรพสิทธิประสงค์" --province อุบลราชธานี --his HOSxP
import { createHash, randomBytes } from 'node:crypto';
import pg from 'pg';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((a, v, i, all) => (v.startsWith('--') ? [...a, [v.slice(2), all[i + 1]]] : a), []),
);
if (!/^\d{5}$/.test(args.hcode || '') || !args.name || !args.province) {
  console.error('ต้องระบุ --hcode (5 หลัก) --name --province [--his]');
  process.exit(2);
}
if (!process.env.DATABASE_URL) {
  console.error('ยังไม่ได้ตั้งค่า DATABASE_URL');
  process.exit(2);
}
const key = randomBytes(24).toString('hex');
const hash = createHash('sha256').update(key).digest('hex');
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
await client.query(
  `INSERT INTO opd.ref_hospital (hcode, name, province, his_type, api_key_hash)
   VALUES ($1, $2, $3, $4, $5)
   ON CONFLICT (hcode) DO UPDATE SET name = EXCLUDED.name, province = EXCLUDED.province,
     his_type = EXCLUDED.his_type, api_key_hash = EXCLUDED.api_key_hash, active = true`,
  [args.hcode, args.name, args.province, args.his || null, hash],
);
await client.end();
console.log(`บันทึก ${args.hcode} ${args.name} แล้ว`);
console.log(`API key (แสดงครั้งเดียว ส่งให้ รพ. ผ่านช่องทางปลอดภัย): ${key}`);

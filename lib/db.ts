import { Pool, types } from 'pg';

// คืนค่า date / numeric / bigint เป็นค่าที่ใช้ง่ายใน JSON
types.setTypeParser(1082, (v) => v);                 // date -> 'YYYY-MM-DD'
types.setTypeParser(1700, (v) => (v === null ? null : Number(v))); // numeric
types.setTypeParser(20, (v) => (v === null ? null : Number(v)));   // bigint (count)
types.setTypeParser(701, (v) => (v === null ? null : Number(v)));  // float8

const g = globalThis as unknown as { __opdPool?: Pool };

export function db(): Pool {
  if (!g.__opdPool) {
    if (!process.env.DATABASE_URL) throw new Error('ยังไม่ได้ตั้งค่า DATABASE_URL');
    g.__opdPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: Number(process.env.PG_POOL_MAX || 10),
      idleTimeoutMillis: 30_000,
      options: '-c search_path=opd,public -c TimeZone=Asia/Bangkok',
    });
  }
  return g.__opdPool;
}

export async function q<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  const r = await db().query(sql, params);
  return r.rows as T[];
}

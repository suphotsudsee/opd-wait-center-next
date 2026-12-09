import { ingest } from '@/lib/ingest';

export const dynamic = 'force-dynamic';

/** รับข้อมูล opd_visit แบบ batch (upsert) */
export async function POST(req: Request) {
  return ingest(req, 'visit');
}

import { ingest } from '@/lib/ingest';

export const dynamic = 'force-dynamic';

/** รับ/อัปเดตสล็อตนัด clinic_slot แบบ batch (upsert) */
export async function POST(req: Request) {
  return ingest(req, 'slot');
}

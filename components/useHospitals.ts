'use client';
import { useEffect, useState } from 'react';

export type Hospital = { hcode: string; name: string; province: string; his_type: string | null };

export function useHospitals() {
  const [list, setList] = useState<Hospital[]>([]);
  useEffect(() => {
    fetch('/api/v1/ref/hospitals')
      .then((r) => r.json())
      .then((d) => setList(d.rows ?? []))
      .catch(() => setList([]));
  }, []);
  return list;
}

export function defaultRange(days = 30) {
  const to = new Date(Date.now() + 7 * 3600_000);
  const from = new Date(to);
  from.setUTCDate(from.getUTCDate() - (days - 1));
  return { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) };
}

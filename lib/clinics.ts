// รหัสคลินิกกลางของเขต — ตรงกับข้อมูลตั้งต้นใน db/schema.sql (ref_clinic)
export const CLINICS: { code: string; name: string; slot: boolean }[] = [
  { code: 'MED', name: 'อายุรกรรม', slot: true },
  { code: 'SURG', name: 'ศัลยกรรม', slot: true },
  { code: 'ORTHO', name: 'ศัลยกรรมกระดูก', slot: true },
  { code: 'ENT', name: 'หู คอ จมูก', slot: true },
  { code: 'EYE', name: 'จักษุ', slot: true },
  { code: 'OBG', name: 'สูติ-นรีเวช', slot: true },
  { code: 'PED', name: 'กุมารเวช', slot: true },
  { code: 'NCD', name: 'คลินิกโรคเรื้อรัง', slot: true },
  { code: 'WALKIN', name: 'ตรวจโรคทั่วไป (Walk-in)', slot: false },
  { code: 'DENT', name: 'ทันตกรรม', slot: true },
];

export const CLINIC_NAME: Record<string, string> = Object.fromEntries(CLINICS.map((c) => [c.code, c.name]));
export const clinicName = (code: string) => CLINIC_NAME[code] ?? code;

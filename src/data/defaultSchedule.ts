import { SchedulePageData, SheetSettings, TimeSlot } from '../types/schedule';

export const DEFAULT_TIME_SLOTS: TimeSlot[] = [
  { id: 'slot-09', start: '9.00', end: '10.00' },
  { id: 'slot-10', start: '10.00', end: '11.00' },
  { id: 'slot-11', start: '11.00', end: '12.00' },
  { id: 'slot-12', start: '12.00', end: '13.00', isLunch: true, lunchLabel: 'พักกลางวัน' },
  { id: 'slot-13', start: '13.00', end: '14.00' },
  { id: 'slot-14', start: '14.00', end: '15.00' },
  { id: 'slot-15', start: '15.00', end: '16.00' },
];

export const AFTER_HOURS_TIME_SLOTS: TimeSlot[] = [
  { id: 'after-1630', start: '16.30', end: '17.30' },
  { id: 'after-1730', start: '17.30', end: '18.30' },
  { id: 'after-1830', start: '18.30', end: '19.30' },
];

export const DEFAULT_PAGES: SchedulePageData[] = [
  {
    id: 'page1',
    title: 'แผ่นที่ 1 — ผู้ให้บริการ 5 ท่าน',
    columns: [
      { id: 'p1-c1', label: 'พัชรา', kind: 'practitioner' },
      { id: 'p1-c2', label: 'สมศรี', kind: 'practitioner' },
      { id: 'p1-c3', label: 'กัลยาณี', kind: 'practitioner' },
      { id: 'p1-c4', label: 'นิติกาญจน์', kind: 'practitioner' },
      { id: 'p1-c5', label: 'กัลยรัตน์', kind: 'practitioner' },
    ],
  },
  {
    id: 'page2',
    title: 'แผ่นที่ 2 — ผู้ให้บริการ 4 ท่าน ช่องว่าง และตู้อบ',
    columns: [
      { id: 'p2-c1', label: 'ภัทรจิต', kind: 'practitioner' },
      { id: 'p2-c2', label: 'สุภาพร', kind: 'practitioner' },
      { id: 'p2-c3', label: 'ชลธิชา', kind: 'practitioner' },
      { id: 'p2-c4', label: 'จันทิรา', kind: 'practitioner' },
      { id: 'p2-blank1', label: '', kind: 'blank' },
      { id: 'p2-c5', label: 'ตู้อบ 1', kind: 'cabinet' },
      { id: 'p2-c6', label: 'ตู้อบ 2', kind: 'cabinet' },
    ],
  },
];

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(isoDate: string, deltaDays: number): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return getTodayIso();
  const [y, m, d] = parts;
  const dt = new Date(y, m - 1, d + deltaDays);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

export const DEFAULT_SETTINGS: SheetSettings = {
  sessionMode: 'inHours',
  documentTitle: 'ตารางนัดผู้รับบริการคลินิกแพทย์แผนไทย (ในเวลาราชการ)',
  afterHoursTitle: 'ตารางนัดผู้รับบริการคลินิกแพทย์แผนไทย (นอกเวลาราชการ)',
  hospitalName: 'โรงพยาบาลพระนครศรีอยุธยา',
  dateMode: 'blank',
  customDateIso: getTodayIso(),
  marginPreset: 'standard',
  borderWeight: 'medium',
  lineStyle: 'dotted',
  fontScale: 'md',
  surfaceTint: 'tinted',
  timeColumnWidthPct: 9,
  cabinetColumnWidthPct: 8.5,
  showCabinetLines: false,
  lunchHeightRatio: 48,
};

const THAI_DAYS = [
  'อาทิตย์',
  'จันทร์',
  'อังคาร',
  'พุธ',
  'พฤหัสบดี',
  'ศุกร์',
  'เสาร์',
];

const THAI_MONTHS = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

export function formatThaiDateParts(isoDate: string): {
  dayName: string;
  dayNum: string;
  monthName: string;
  yearBe: string;
} {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) {
    return { dayName: '', dayNum: '', monthName: '', yearBe: '' };
  }
  const [y, m, d] = parts;
  const dateObj = new Date(y, m - 1, d);
  return {
    dayName: THAI_DAYS[dateObj.getDay()] ?? '',
    dayNum: String(d),
    monthName: THAI_MONTHS[m - 1] ?? '',
    yearBe: String(y + 543),
  };
}

export function formatThaiDateFull(isoDate: string): string {
  const parts = formatThaiDateParts(isoDate);
  if (!parts.dayNum) return isoDate;
  return `วัน${parts.dayName} ที่ ${parts.dayNum} ${parts.monthName} พ.ศ. ${parts.yearBe}`;
}

export function getNextContinuousSlot(
  timeSlots: TimeSlot[],
  slotId: string
): TimeSlot | null {
  const idx = timeSlots.findIndex((s) => s.id === slotId);
  if (idx < 0 || idx + 1 >= timeSlots.length) return null;
  const next = timeSlots[idx + 1];
  if (!next || next.isLunch) return null;
  return next;
}

export function resolveSlotInfo(
  slotId: string,
  durationHours?: 1 | 2
): {
  label: string;
  sessionMode: 'inHours' | 'afterHours';
  order: number;
  isTwoHours: boolean;
} {
  const inIdx = DEFAULT_TIME_SLOTS.findIndex((s) => s.id === slotId);
  if (inIdx >= 0) {
    const slot = DEFAULT_TIME_SLOTS[inIdx];
    const next =
      durationHours === 2
        ? getNextContinuousSlot(DEFAULT_TIME_SLOTS, slotId)
        : null;
    return {
      label: next
        ? `${slot.start} – ${next.end} น. (2 ชม.)`
        : `${slot.start} – ${slot.end} น.`,
      sessionMode: 'inHours',
      order: inIdx,
      isTwoHours: Boolean(next),
    };
  }

  const ahIdx = AFTER_HOURS_TIME_SLOTS.findIndex((s) => s.id === slotId);
  if (ahIdx >= 0) {
    const slot = AFTER_HOURS_TIME_SLOTS[ahIdx];
    const next =
      durationHours === 2
        ? getNextContinuousSlot(AFTER_HOURS_TIME_SLOTS, slotId)
        : null;
    return {
      label: next
        ? `${slot.start} – ${next.end} น. (นอกเวลา · 2 ชม.)`
        : `${slot.start} – ${slot.end} น. (นอกเวลา)`,
      sessionMode: 'afterHours',
      order: 100 + ahIdx,
      isTwoHours: Boolean(next),
    };
  }

  return {
    label: slotId,
    sessionMode: 'inHours',
    order: 50,
    isTwoHours: false,
  };
}


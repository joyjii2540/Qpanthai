import {
  AFTER_HOURS_TIME_SLOTS,
  DEFAULT_TIME_SLOTS,
  formatThaiDateFull,
  getNextContinuousSlot,
  getTodayIso,
} from '../data/defaultSchedule';
import {
  AppointmentEntry,
  SchedulePageData,
  SchedulesByDate,
  SheetSettings,
  TimeSlot,
} from '../types/schedule';

interface ExportScheduleCsvParams {
  dateIso: string;
  pages: SchedulePageData[];
  timeSlots: TimeSlot[];
  settings: SheetSettings;
  entries: Record<string, AppointmentEntry>;
  cabinetNotes: Record<string, string>;
}

function escapeCsvCell(value: string): string {
  const normalized = value.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const safeValue = /^[=+@]/.test(normalized) ? `'${normalized}` : normalized;
  if (/[",\n]/.test(safeValue)) {
    return `"${safeValue.replace(/"/g, '""')}"`;
  }
  return safeValue;
}

export function buildScheduleCsvContent({
  dateIso,
  pages,
  timeSlots,
  entries,
  cabinetNotes,
}: ExportScheduleCsvParams): { csv: string; rowCount: number; filledCount: number } {
  const headers = [
    'วันที่',
    'แผ่นที่',
    'ช่วงเวลา',
    'ผู้ให้บริการ / ช่อง',
    'ประเภทช่อง',
    'ชื่อผู้รับบริการ',
    'HN',
    'เบอร์โทร',
    'อาการ / บันทึก',
  ];

  const dateLabel = formatThaiDateFull(dateIso);
  const allRows: string[][] = [];
  const filledRows: string[][] = [];

  for (const page of pages) {
    const pageLabel = page.id === 'page1' ? 'แผ่นที่ 1' : 'แผ่นที่ 2';

    for (let slotIdx = 0; slotIdx < timeSlots.length; slotIdx++) {
      const slot = timeSlots[slotIdx];
      if (slot.isLunch) continue;
      const prevSlot = slotIdx > 0 && !timeSlots[slotIdx - 1].isLunch ? timeSlots[slotIdx - 1] : null;

      for (const col of page.columns) {
        if (col.kind === 'practitioner' && prevSlot) {
          const prevKey = `${page.id}__${prevSlot.id}__${col.id}`;
          if (entries[prevKey]?.durationHours === 2) {
            continue;
          }
        }

        const cellKey = `${page.id}__${slot.id}__${col.id}`;
        const colName = col.label.trim() || 'ช่องว่าง';
        const colType =
          col.kind === 'cabinet'
            ? 'ตู้อบ'
            : col.kind === 'blank'
            ? 'ช่องว่าง'
            : 'ผู้ช่วย';

        if (col.kind === 'practitioner') {
          const entry = entries[cellKey] ?? {
            name: '',
            hn: '',
            phone: '',
            symptom: '',
          };
          const nextSlot =
            entry.durationHours === 2
              ? getNextContinuousSlot(timeSlots, slot.id)
              : null;
          const timeRange = nextSlot
            ? `${slot.start} - ${nextSlot.end} น. (2 ชม.)`
            : `${slot.start} - ${slot.end} น.`;

          const row = [
            dateLabel,
            pageLabel,
            timeRange,
            colName,
            colType,
            entry.name.trim(),
            entry.hn.trim(),
            entry.phone.trim(),
            entry.symptom.trim(),
          ];
          allRows.push(row);
          if (
            entry.name.trim() ||
            entry.hn.trim() ||
            entry.phone.trim() ||
            entry.symptom.trim()
          ) {
            filledRows.push(row);
          }
        } else {
          const timeRange = `${slot.start} - ${slot.end} น.`;
          const note = (cabinetNotes[cellKey] ?? '').trim();
          const row = [
            dateLabel,
            pageLabel,
            timeRange,
            colName,
            colType,
            '',
            '',
            '',
            note,
          ];
          allRows.push(row);
          if (note) {
            filledRows.push(row);
          }
        }
      }
    }
  }

  // Export populated patient entries when available; fall back to full slot structure if schedule is blank
  const targetRows = filledRows.length > 0 ? filledRows : allRows;
  const csvLines = [
    headers.map(escapeCsvCell).join(','),
    ...targetRows.map((row) => row.map(escapeCsvCell).join(',')),
  ];

  // Include UTF-8 BOM so Thai characters open cleanly in Microsoft Excel
  const csv = `\uFEFF${csvLines.join('\r\n')}`;
  return {
    csv,
    rowCount: targetRows.length,
    filledCount: filledRows.length,
  };
}

function triggerCsvDownload(csv: string, filename: string): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadScheduleCsv(params: ExportScheduleCsvParams): {
  rowCount: number;
  filledCount: number;
} {
  const { csv, rowCount, filledCount } = buildScheduleCsvContent(params);
  const dateSuffix = params.dateIso || getTodayIso();
  const sessionTag =
    params.settings.sessionMode === 'afterHours' ? 'นอกเวลา' : 'ในเวลา';
  const filename = `ตารางนัดแพทย์แผนไทย_${sessionTag}_${dateSuffix}.csv`;

  triggerCsvDownload(csv, filename);
  return { rowCount, filledCount };
}

export function downloadAllBookingsCsv(
  pages: SchedulePageData[],
  schedulesByDate: SchedulesByDate
): number {
  const headers = [
    'วันที่',
    'ประเภทใบนัด',
    'แผ่นที่',
    'ช่วงเวลา',
    'ผู้ช่วย / ช่อง',
    'ชื่อผู้รับบริการ',
    'HN',
    'เบอร์โทร',
    'อาการ / บันทึก',
  ];

  const allSlots = [
    ...DEFAULT_TIME_SLOTS.filter((s) => !s.isLunch).map((s) => ({
      ...s,
      session: 'ในเวลาราชการ',
    })),
    ...AFTER_HOURS_TIME_SLOTS.map((s) => ({
      ...s,
      session: 'นอกเวลาราชการ',
    })),
  ];

  const rows: string[][] = [];
  const sortedDates = Object.keys(schedulesByDate).sort();

  for (const dateIso of sortedDates) {
    const dayData = schedulesByDate[dateIso];
    if (!dayData) continue;
    const dateLabel = formatThaiDateFull(dateIso);

    for (const page of pages) {
      const pageLabel = page.id === 'page1' ? 'แผ่นที่ 1' : 'แผ่นที่ 2';
      for (const slot of allSlots) {
        for (const col of page.columns) {
          const cellKey = `${page.id}__${slot.id}__${col.id}`;
          const colName = col.label.trim() || 'ช่องว่าง';
          if (col.kind === 'practitioner') {
            const e = dayData.entries[cellKey];
            if (e && (e.name.trim() || e.hn.trim() || e.phone.trim() || e.symptom.trim())) {
              const sourceList =
                slot.session === 'นอกเวลาราชการ'
                  ? AFTER_HOURS_TIME_SLOTS
                  : DEFAULT_TIME_SLOTS;
              const nextSlot =
                e.durationHours === 2
                  ? getNextContinuousSlot(sourceList, slot.id)
                  : null;
              const timeRange = nextSlot
                ? `${slot.start} - ${nextSlot.end} น. (2 ชม.)`
                : `${slot.start} - ${slot.end} น.`;

              rows.push([
                dateLabel,
                slot.session,
                pageLabel,
                timeRange,
                colName,
                e.name.trim(),
                e.hn.trim(),
                e.phone.trim(),
                e.symptom.trim(),
              ]);
            }
          } else {
            const timeRange = `${slot.start} - ${slot.end} น.`;
            const note = (dayData.cabinetNotes[cellKey] ?? '').trim();
            if (note) {
              rows.push([
                dateLabel,
                slot.session,
                pageLabel,
                timeRange,
                colName,
                '',
                '',
                '',
                note,
              ]);
            }
          }
        }
      }
    }
  }

  const csvLines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const csv = `\uFEFF${csvLines.join('\r\n')}`;
  triggerCsvDownload(csv, `รายการนัดแพทย์แผนไทย_ทั้งหมด_${getTodayIso()}.csv`);
  return rows.length;
}

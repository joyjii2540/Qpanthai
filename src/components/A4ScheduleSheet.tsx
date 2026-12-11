import React from 'react';
import {
  AppointmentEntry,
  SchedulePageData,
  SheetSettings,
  TimeSlot,
} from '../types/schedule';
import { formatThaiDateParts } from '../data/defaultSchedule';

interface A4ScheduleSheetProps {
  page: SchedulePageData;
  timeSlots: TimeSlot[];
  settings: SheetSettings;
  entries: Record<string, AppointmentEntry>;
  onUpdateEntry: (
    cellKey: string,
    field: keyof AppointmentEntry,
    value: string
  ) => void;
  onEntryBlur?: (cellKey: string, field: keyof AppointmentEntry) => void;
  onToggleDuration?: (
    pageId: 'page1' | 'page2',
    slotId: string,
    colId: string,
    nextSlotId: string | null
  ) => void;
  onUpdateColumnLabel: (pageId: 'page1' | 'page2', colId: string, label: string) => void;
  cabinetNotes: Record<string, string>;
  onUpdateCabinetNote: (cellKey: string, value: string) => void;
}

export const A4_WIDTH_PX = 1120;
export const A4_HEIGHT_PX = 790;

export const A4ScheduleSheet: React.FC<A4ScheduleSheetProps> = ({
  page,
  timeSlots,
  settings,
  entries,
  onUpdateEntry,
  onEntryBlur,
  onToggleDuration,
  onUpdateColumnLabel,
  cabinetNotes,
  onUpdateCabinetNote,
}) => {
  // Balanced A4 margins (at 96dpi: 1mm ≈ 3.78px)
  const marginMap = {
    compact: { x: 28, y: 24 },   // ~7.4mm x 6.3mm
    standard: { x: 40, y: 32 },  // ~10.6mm x 8.5mm
    wide: { x: 54, y: 44 },      // ~14.3mm x 11.6mm
  };
  const margin = marginMap[settings.marginPreset];

  // Exact pixel geometry so rows match in-hours proportions and never exceed paper height
  const headerBlockHeight = 52;
  const maxAvailableTableHeight = A4_HEIGHT_PX - margin.y * 2 - headerBlockHeight;
  const theadHeight = 32;
  const maxTbodyHeight = maxAvailableTableHeight - theadHeight;

  const regularSlotCount = timeSlots.filter((s) => !s.isLunch).length;
  const lunchSlotCount = timeSlots.filter((s) => s.isLunch).length;
  const lunchRatio = settings.lunchHeightRatio / 100;
  const totalRowUnits = regularSlotCount + lunchSlotCount * lunchRatio;
  const maxRowPx =
    settings.fontScale === 'sm' ? 112 : settings.fontScale === 'lg' ? 126 : 120;
  const rawRegularRowPx = Math.floor(maxTbodyHeight / totalRowUnits);
  const regularRowPx =
    lunchSlotCount === 0 && regularSlotCount <= 4
      ? Math.min(rawRegularRowPx, maxRowPx)
      : rawRegularRowPx;
  const lunchRowPx =
    lunchSlotCount > 0
      ? Math.floor(maxTbodyHeight - regularRowPx * regularSlotCount)
      : 0;
  const tableAreaHeight =
    theadHeight + regularRowPx * regularSlotCount + lunchRowPx;

  // Column width percentages
  const cabinetCols = page.columns.filter((c) => c.kind === 'cabinet');
  const mainCols = page.columns.filter((c) => c.kind !== 'cabinet');
  const totalCabinetPct = cabinetCols.length * settings.cabinetColumnWidthPct;
  const remainingPct = Math.max(
    20,
    100 - settings.timeColumnWidthPct - totalCabinetPct
  );
  const mainColPct =
    mainCols.length > 0 ? remainingPct / mainCols.length : 0;

  // Border thicknesses
  const borderStyles = {
    thin: { outer: '1.25px solid #1e293b', inner: '0.75px solid #475569' },
    medium: { outer: '1.5px solid #0f172a', inner: '1px solid #334155' },
    bold: { outer: '2px solid #0f172a', inner: '1.35px solid #1e293b' },
  }[settings.borderWeight];

  // Font scales + explicit field row height so 4 rows always stay safely inside regularRowPx
  const fontScaleStyles = {
    sm: {
      title: '15.5px',
      date: '13px',
      th: '13.5px',
      time: '12px',
      lunch: '14.5px',
      label: '11.5px',
      input: '11.5px',
      fieldRowHeight: '17px',
    },
    md: {
      title: '17px',
      date: '14px',
      th: '14.5px',
      time: '13px',
      lunch: '15.5px',
      label: '12px',
      input: '12px',
      fieldRowHeight: '18px',
    },
    lg: {
      title: '18px',
      date: '14.5px',
      th: '15px',
      time: '13.5px',
      lunch: '16.5px',
      label: '12.5px',
      input: '12.5px',
      fieldRowHeight: '19px',
    },
  }[settings.fontScale];

  const writingLineClass =
    settings.lineStyle === 'dotted'
      ? 'writing-line-dotted'
      : settings.lineStyle === 'solid'
      ? 'writing-line-solid'
      : '';

  const headerBg = settings.surfaceTint === 'tinted' ? '#f1f5f9' : '#ffffff';
  const lunchBg = settings.surfaceTint === 'tinted' ? '#f8fafc' : '#ffffff';

  const dateParts = formatThaiDateParts(settings.customDateIso);

  const fields: Array<{ key: keyof AppointmentEntry; label: string; labelWidth: string }> = [
    { key: 'name', label: 'ชื่อ', labelWidth: 'w-[26px]' },
    { key: 'hn', label: 'HN', labelWidth: 'w-[26px]' },
    { key: 'phone', label: 'โทร', labelWidth: 'w-[26px]' },
    { key: 'symptom', label: 'อาการ', labelWidth: 'w-[36px]' },
  ];

  const cellContentHeight = regularRowPx - 8;
  const cabinetTextareaHeight = regularRowPx - 12;
  const activeTitle =
    settings.sessionMode === 'afterHours'
      ? settings.afterHoursTitle
      : settings.documentTitle;

  return (
    <div
      data-sheet-id={page.id}
      className="a4-sheet bg-white text-slate-950 font-doc relative flex flex-col overflow-hidden"
      style={{
        width: `${A4_WIDTH_PX}px`,
        height: `${A4_HEIGHT_PX}px`,
        padding: `${margin.y}px ${margin.x}px`,
        boxSizing: 'border-box',
      }}
    >
      {/* Document Header */}
      <header
        className="shrink-0 flex flex-col items-center justify-center text-center"
        style={{ height: `${headerBlockHeight}px`, paddingBottom: '6px' }}
      >
        <h1
          className="font-bold tracking-tight text-slate-950 leading-tight"
          style={{ fontSize: fontScaleStyles.title }}
        >
          {activeTitle}
          {settings.hospitalName ? `\u00A0\u00A0${settings.hospitalName}` : ''}
        </h1>

        <div
          className="flex items-baseline justify-center gap-1.5 mt-0.5 text-slate-900 leading-tight"
          style={{ fontSize: fontScaleStyles.date }}
        >
          <span>วัน</span>
          <span
            className={`inline-block text-center font-medium min-w-[92px] px-1 ${
              settings.dateMode === 'blank' ? 'writing-line-dotted' : 'border-b border-dotted border-slate-500'
            }`}
          >
            {settings.dateMode === 'custom' ? dateParts.dayName : '\u00A0'}
          </span>

          <span>ที่</span>
          <span
            className={`inline-block text-center font-medium min-w-[54px] px-1 tabular-nums ${
              settings.dateMode === 'blank' ? 'writing-line-dotted' : 'border-b border-dotted border-slate-500'
            }`}
          >
            {settings.dateMode === 'custom' ? dateParts.dayNum : '\u00A0'}
          </span>

          <span>เดือน</span>
          <span
            className={`inline-block text-center font-medium min-w-[136px] px-1 ${
              settings.dateMode === 'blank' ? 'writing-line-dotted' : 'border-b border-dotted border-slate-500'
            }`}
          >
            {settings.dateMode === 'custom' ? dateParts.monthName : '\u00A0'}
          </span>

          <span>พ.ศ.</span>
          <span
            className={`inline-block text-center font-medium min-w-[78px] px-1 tabular-nums ${
              settings.dateMode === 'blank' ? 'writing-line-dotted' : 'border-b border-dotted border-slate-500'
            }`}
          >
            {settings.dateMode === 'custom' ? dateParts.yearBe : '\u00A0'}
          </span>
        </div>
      </header>

      {/* Main Grid Table fitted strictly within remaining A4 height */}
      <div
        className="relative w-full shrink-0"
        style={{ height: `${tableAreaHeight}px` }}
      >
        <table
          className="w-full h-full border-collapse table-fixed"
          style={{
            height: `${tableAreaHeight}px`,
            border: borderStyles.outer,
          }}
        >
          <colgroup>
            <col style={{ width: `${settings.timeColumnWidthPct}%` }} />
            {page.columns.map((col) => (
              <col
                key={col.id}
                style={{
                  width: `${
                    col.kind === 'cabinet'
                      ? settings.cabinetColumnWidthPct
                      : mainColPct
                  }%`,
                }}
              />
            ))}
          </colgroup>

          <thead>
            <tr
              style={{
                height: `${theadHeight}px`,
                backgroundColor: headerBg,
              }}
            >
              <th
                className="font-bold text-slate-950 text-center align-middle px-1 overflow-hidden"
                style={{
                  height: `${theadHeight}px`,
                  fontSize: fontScaleStyles.th,
                  border: borderStyles.inner,
                  borderBottom: borderStyles.outer,
                }}
              >
                เวลา
              </th>
              {page.columns.map((col) => (
                <th
                  key={col.id}
                  className="font-bold text-slate-950 text-center align-middle px-1 overflow-hidden"
                  style={{
                    height: `${theadHeight}px`,
                    fontSize: fontScaleStyles.th,
                    border: borderStyles.inner,
                    borderBottom: borderStyles.outer,
                  }}
                >
                  <input
                    type="text"
                    value={col.label}
                    onChange={(e) =>
                      onUpdateColumnLabel(page.id, col.id, e.target.value)
                    }
                    title="คลิกเพื่อแก้ไขชื่อ"
                    aria-label={`ชื่อคอลัมน์ ${col.label || 'ช่องว่าง'}`}
                    className="w-full h-[24px] leading-none text-center font-bold bg-transparent outline-none hover:bg-teal-50/50 focus:bg-teal-50/80 rounded px-1 py-0 transition-colors select-text cursor-text"
                  />
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {timeSlots.map((slot, slotIndex) => {
              if (slot.isLunch) {
                return (
                  <tr
                    key={slot.id}
                    style={{
                      height: `${lunchRowPx}px`,
                      backgroundColor: lunchBg,
                    }}
                  >
                    <td
                      className="text-center align-middle px-1 text-slate-900 font-medium tabular-nums overflow-hidden"
                      style={{
                        height: `${lunchRowPx}px`,
                        fontSize: fontScaleStyles.time,
                        border: borderStyles.inner,
                        borderTop: borderStyles.outer,
                        borderBottom: borderStyles.outer,
                      }}
                    >
                      <div className="flex flex-col items-center justify-center leading-[1.15]">
                        <span>{slot.start} –</span>
                        <span>{slot.end} น.</span>
                      </div>
                    </td>
                    <td
                      colSpan={page.columns.length}
                      className="text-center align-middle font-bold text-slate-900 tracking-wide overflow-hidden"
                      style={{
                        height: `${lunchRowPx}px`,
                        fontSize: fontScaleStyles.lunch,
                        border: borderStyles.inner,
                        borderTop: borderStyles.outer,
                        borderBottom: borderStyles.outer,
                      }}
                    >
                      {slot.lunchLabel ?? 'พักกลางวัน'}
                    </td>
                  </tr>
                );
              }

              const prevSlot = slotIndex > 0 ? timeSlots[slotIndex - 1] : null;
              const nextSlot =
                slotIndex + 1 < timeSlots.length && !timeSlots[slotIndex + 1].isLunch
                  ? timeSlots[slotIndex + 1]
                  : null;

              return (
                <tr key={slot.id} style={{ height: `${regularRowPx}px` }}>
                  {/* Time Column */}
                  <td
                    className="text-center align-middle px-1 text-slate-900 font-medium tabular-nums overflow-hidden"
                    style={{
                      height: `${regularRowPx}px`,
                      fontSize: fontScaleStyles.time,
                      border: borderStyles.inner,
                    }}
                  >
                    <div className="flex flex-col items-center justify-center leading-[1.2]">
                      <span>{slot.start} –</span>
                      <span>{slot.end} น.</span>
                    </div>
                  </td>

                  {/* Practitioner / Blank / Cabinet Columns */}
                  {page.columns.map((col) => {
                    if (
                      col.kind === 'practitioner' &&
                      prevSlot &&
                      !prevSlot.isLunch
                    ) {
                      const prevKey = `${page.id}__${prevSlot.id}__${col.id}`;
                      if (entries[prevKey]?.durationHours === 2) {
                        return null;
                      }
                    }

                    const cellKey = `${page.id}__${slot.id}__${col.id}`;

                    if (col.kind === 'cabinet' || col.kind === 'blank') {
                      const noteVal = cabinetNotes[cellKey] ?? '';
                      return (
                        <td
                          key={col.id}
                          className="align-top p-1 relative overflow-hidden"
                          style={{
                            height: `${regularRowPx}px`,
                            border: borderStyles.inner,
                          }}
                        >
                          {col.kind === 'cabinet' && settings.showCabinetLines ? (
                            <div
                              className="flex flex-col justify-evenly overflow-hidden"
                              style={{ height: `${cabinetTextareaHeight}px` }}
                            >
                              {[0, 1, 2].map((lineIdx) => (
                                <div
                                  key={lineIdx}
                                  className={`h-[18px] w-full ${writingLineClass}`}
                                />
                              ))}
                            </div>
                          ) : (
                            <textarea
                              rows={1}
                              value={noteVal}
                              onChange={(e) =>
                                onUpdateCabinetNote(cellKey, e.target.value)
                              }
                              aria-label={`${col.label || 'ช่องว่าง'} เวลา ${slot.start}-${slot.end}`}
                              className="w-full resize-none bg-transparent outline-none text-center text-slate-900 leading-snug focus:bg-teal-50/40 rounded p-0.5 transition-colors select-text cursor-text overflow-hidden"
                              style={{
                                height: `${cabinetTextareaHeight}px`,
                                fontSize: fontScaleStyles.input,
                              }}
                            />
                          )}
                        </td>
                      );
                    }

                    const entry = entries[cellKey] ?? {
                      name: '',
                      hn: '',
                      phone: '',
                      symptom: '',
                    };

                    const canSpanTwoHours = Boolean(nextSlot);
                    const isTwoHours =
                      canSpanTwoHours && entry.durationHours === 2;
                    const tdHeight = isTwoHours
                      ? regularRowPx * 2
                      : regularRowPx;
                    const innerHeight = isTwoHours
                      ? tdHeight - 12
                      : cellContentHeight;

                    return (
                      <td
                        key={col.id}
                        rowSpan={isTwoHours ? 2 : 1}
                        className="group relative align-middle px-2 py-0.5 overflow-hidden"
                        style={{
                          height: `${tdHeight}px`,
                          border: borderStyles.inner,
                          backgroundColor: isTwoHours
                            ? settings.surfaceTint === 'tinted'
                              ? '#f8fafc'
                              : '#ffffff'
                            : undefined,
                        }}
                      >
                        {!isTwoHours && canSpanTwoHours && nextSlot && onToggleDuration && (
                          <button
                            type="button"
                            onClick={() =>
                              onToggleDuration(
                                page.id,
                                slot.id,
                                col.id,
                                nextSlot.id
                              )
                            }
                            title={`รวมเป็นนัด 2 ชั่วโมง (${slot.start}–${nextSlot.end} น.)`}
                            className="no-print opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus:opacity-100 transition-opacity absolute top-1 right-1 z-10 px-1.5 py-0.5 text-[10px] font-medium text-teal-800 bg-white/95 hover:bg-teal-50 border border-slate-200 rounded cursor-pointer"
                          >
                            2 ชม.
                          </button>
                        )}

                        <div
                          className={`flex flex-col overflow-hidden ${
                            isTwoHours ? 'justify-center gap-2' : 'justify-between'
                          }`}
                          style={{ height: `${innerHeight}px` }}
                        >
                          {isTwoHours && nextSlot && (
                            <div className="flex items-center justify-between gap-1 pb-0.5 border-b border-slate-300/70">
                              <span className="text-[11px] font-bold text-slate-800 tabular-nums leading-none">
                                นัด 2 ชม. · {slot.start}–{nextSlot.end} น.
                              </span>
                              {onToggleDuration && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onToggleDuration(
                                      page.id,
                                      slot.id,
                                      col.id,
                                      null
                                    )
                                  }
                                  className="no-print text-[10px] font-medium text-slate-600 hover:text-red-700 px-1.5 py-0.5 rounded bg-white hover:bg-red-50 border border-slate-200 transition-colors cursor-pointer leading-none"
                                >
                                  แยก 1 ชม.
                                </button>
                              )}
                            </div>
                          )}

                          {fields.map((f) => (
                            <div
                              key={f.key}
                              className="flex items-center gap-1 min-w-0"
                              style={{ height: fontScaleStyles.fieldRowHeight }}
                            >
                              <span
                                className={`${f.labelWidth} shrink-0 font-medium text-slate-800 leading-none`}
                                style={{ fontSize: fontScaleStyles.label }}
                              >
                                {f.label}
                              </span>
                              <div
                                className={`flex-1 min-w-0 h-full flex items-center ${writingLineClass}`}
                              >
                                <input
                                  type="text"
                                  value={entry[f.key]}
                                  list={
                                    f.key === 'name'
                                      ? 'clinic-patient-names'
                                      : f.key === 'hn'
                                      ? 'clinic-patient-hns'
                                      : undefined
                                  }
                                  onChange={(e) =>
                                    onUpdateEntry(cellKey, f.key, e.target.value)
                                  }
                                  onBlur={() => onEntryBlur?.(cellKey, f.key)}
                                  aria-label={`${col.label} ${slot.start}-${
                                    isTwoHours && nextSlot ? nextSlot.end : slot.end
                                  } ${f.label}`}
                                  className="w-full h-full bg-transparent outline-none text-slate-950 leading-none focus:bg-teal-50/50 rounded-xs px-0.5 py-0 m-0 border-0 transition-colors select-text cursor-text"
                                  style={{ fontSize: fontScaleStyles.input }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

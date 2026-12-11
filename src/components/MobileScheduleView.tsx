import React, { useMemo, useState } from 'react';
import { CalendarPlus, ChevronRight, Clock, Pencil, Trash2 } from 'lucide-react';
import {
  AppointmentEntry,
  ScheduleColumn,
  SchedulePageData,
  TimeSlot,
} from '../types/schedule';

interface FlattenedCol {
  pageId: 'page1' | 'page2';
  col: ScheduleColumn;
  compositeKey: string;
  displayLabel: string;
}

interface MobileScheduleViewProps {
  pages: SchedulePageData[];
  timeSlots: TimeSlot[];
  entries: Record<string, AppointmentEntry>;
  cabinetNotes: Record<string, string>;
  onTapCell: (
    pageId: 'page1' | 'page2',
    slotId: string,
    colId: string
  ) => void;
  onToggleDuration: (
    pageId: 'page1' | 'page2',
    slotId: string,
    colId: string,
    nextSlotId: string | null
  ) => void;
  onDeleteCell: (cellKey: string, isCabinetOrBlank: boolean) => void;
}

function hasEntryContent(entry?: AppointmentEntry): boolean {
  if (!entry) return false;
  return Boolean(
    entry.name.trim() ||
      entry.hn.trim() ||
      entry.phone.trim() ||
      entry.symptom.trim()
  );
}

export const MobileScheduleView: React.FC<MobileScheduleViewProps> = ({
  pages,
  timeSlots,
  entries,
  cabinetNotes,
  onTapCell,
  onToggleDuration,
  onDeleteCell,
}) => {
  const [selectedColKey, setSelectedColKey] = useState<string>('all');

  const columns = useMemo<FlattenedCol[]>(() => {
    const list: FlattenedCol[] = [];
    for (const page of pages) {
      for (const col of page.columns) {
        if (col.kind === 'blank' && !col.label.trim()) {
          // Include blank column only if it has any notes on screen, or keep accessible
          const hasAnyBlankNote = timeSlots.some(
            (s) => (cabinetNotes[`${page.id}__${s.id}__${col.id}`] ?? '').trim() !== ''
          );
          if (!hasAnyBlankNote) continue;
        }
        list.push({
          pageId: page.id,
          col,
          compositeKey: `${page.id}__${col.id}`,
          displayLabel: col.label.trim() || 'ช่องว่าง',
        });
      }
    }
    return list;
  }, [pages, timeSlots, cabinetNotes]);

  const bookedCountByCol = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of columns) {
      let c = 0;
      for (const slot of timeSlots) {
        if (slot.isLunch) continue;
        const key = `${item.pageId}__${slot.id}__${item.col.id}`;
        if (item.col.kind === 'practitioner') {
          if (hasEntryContent(entries[key])) c += 1;
        } else {
          if ((cabinetNotes[key] ?? '').trim()) c += 1;
        }
      }
      counts.set(item.compositeKey, c);
    }
    return counts;
  }, [columns, timeSlots, entries, cabinetNotes]);

  const activeCol = useMemo(
    () => columns.find((c) => c.compositeKey === selectedColKey) ?? null,
    [columns, selectedColKey]
  );

  return (
    <div className="no-print w-full space-y-3.5">
      {/* Horizontal Thumb-Scrollable Practitioner Filter Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-2">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          <button
            type="button"
            onClick={() => setSelectedColKey('all')}
            className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedColKey === 'all'
                ? 'bg-teal-700 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            ทุกคน ({columns.length})
          </button>

          {columns.map((item) => {
            const count = bookedCountByCol.get(item.compositeKey) ?? 0;
            const isSelected = selectedColKey === item.compositeKey;
            return (
              <button
                key={item.compositeKey}
                type="button"
                onClick={() => setSelectedColKey(item.compositeKey)}
                className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-teal-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {item.displayLabel}
                {count > 0 && (
                  <span
                    className={`ml-1 tabular-nums ${
                      isSelected ? 'text-teal-100' : 'text-teal-700 font-semibold'
                    }`}
                  >
                    ({count})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Single-Practitioner Timeline Mode */}
      {activeCol ? (
        <div className="space-y-2.5">
          {timeSlots.map((slot, slotIdx) => {
            if (slot.isLunch) {
              return (
                <div
                  key={slot.id}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-between text-xs text-slate-600"
                >
                  <span className="font-mono-num font-medium">
                    {slot.start} – {slot.end} น.
                  </span>
                  <span className="font-semibold text-slate-700">
                    {slot.lunchLabel ?? 'พักกลางวัน'}
                  </span>
                </div>
              );
            }

            const prevSlot = slotIdx > 0 ? timeSlots[slotIdx - 1] : null;
            if (
              activeCol.col.kind === 'practitioner' &&
              prevSlot &&
              !prevSlot.isLunch
            ) {
              const prevKey = `${activeCol.pageId}__${prevSlot.id}__${activeCol.col.id}`;
              if (entries[prevKey]?.durationHours === 2) {
                return null;
              }
            }

            const nextSlot =
              slotIdx + 1 < timeSlots.length && !timeSlots[slotIdx + 1].isLunch
                ? timeSlots[slotIdx + 1]
                : null;
            const cellKey = `${activeCol.pageId}__${slot.id}__${activeCol.col.id}`;

            if (activeCol.col.kind === 'practitioner') {
              const entry = entries[cellKey];
              const isTwoHours = Boolean(nextSlot && entry?.durationHours === 2);
              const isBooked = hasEntryContent(entry) || isTwoHours;
              const timeLabel =
                isTwoHours && nextSlot
                  ? `${slot.start} – ${nextSlot.end} น.`
                  : `${slot.start} – ${slot.end} น.`;

              if (!isBooked) {
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() =>
                      onTapCell(activeCol.pageId, slot.id, activeCol.col.id)
                    }
                    className="w-full min-h-[58px] px-4 py-3 bg-white border border-dashed border-slate-300 hover:border-teal-600 active:bg-teal-50/40 rounded-xl flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                      <div className="min-w-0">
                        <span className="block text-sm font-mono-num font-semibold text-slate-800">
                          {timeLabel}
                        </span>
                        <span className="block text-xs text-slate-400">
                          ว่าง · แตะเพื่อลงนัด
                        </span>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 shrink-0">
                      <CalendarPlus className="w-4 h-4" />
                      ลงนัด
                    </span>
                  </button>
                );
              }

              const nextKey = nextSlot
                ? `${activeCol.pageId}__${nextSlot.id}__${activeCol.col.id}`
                : null;
              const nextIsFree = Boolean(
                nextKey && !hasEntryContent(entries[nextKey])
              );

              return (
                <div
                  key={slot.id}
                  className="bg-white border border-teal-200 rounded-xl p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs">
                        <span className="font-mono-num font-semibold text-teal-800">
                          {timeLabel}
                        </span>
                        {isTwoHours && (
                          <span className="text-slate-400">·</span>
                        )}
                        {isTwoHours && (
                          <span className="font-semibold text-teal-700">
                            นัด 2 ชม.
                          </span>
                        )}
                      </div>
                      <p className="text-base font-semibold text-slate-950 break-words">
                        {entry?.name.trim() || '(ยังไม่ระบุชื่อ)'}
                      </p>
                    </div>
                  </div>

                  {(entry?.hn || entry?.phone || entry?.symptom) && (
                    <div className="space-y-1 text-xs text-slate-600">
                      {(entry.hn || entry.phone) && (
                        <div className="flex flex-wrap items-center gap-x-2 font-mono-num">
                          {entry.hn && <span>HN {entry.hn}</span>}
                          {entry.hn && entry.phone && (
                            <span className="text-slate-300">·</span>
                          )}
                          {entry.phone && <span>โทร {entry.phone}</span>}
                        </div>
                      )}
                      {entry.symptom && (
                        <p className="text-slate-700">อาการ: {entry.symptom}</p>
                      )}
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onTapCell(activeCol.pageId, slot.id, activeCol.col.id)
                      }
                      className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-900 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>แก้ไข</span>
                    </button>

                    {(isTwoHours || (nextSlot && nextIsFree)) && (
                      <button
                        type="button"
                        onClick={() =>
                          onToggleDuration(
                            activeCol.pageId,
                            slot.id,
                            activeCol.col.id,
                            isTwoHours ? null : nextSlot!.id
                          )
                        }
                        className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {isTwoHours ? 'แยก 1 ชม.' : 'รวม 2 ชม.'}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onDeleteCell(cellKey, false)}
                      aria-label="ลบนัดนี้"
                      className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            }

            // Cabinet / Blank column
            const noteVal = (cabinetNotes[cellKey] ?? '').trim();
            return (
              <div
                key={slot.id}
                className={`rounded-xl p-3.5 border ${
                  noteVal
                    ? 'bg-white border-teal-200'
                    : 'bg-white border-dashed border-slate-300'
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    onTapCell(activeCol.pageId, slot.id, activeCol.col.id)
                  }
                  className="w-full min-h-[44px] flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <span className="block text-xs font-mono-num font-semibold text-slate-700">
                      {slot.start} – {slot.end} น.
                    </span>
                    <span
                      className={`block text-sm mt-0.5 ${
                        noteVal
                          ? 'font-semibold text-slate-950'
                          : 'text-slate-400'
                      }`}
                    >
                      {noteVal || 'ว่าง · แตะเพื่อบันทึก'}
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        /* All-Practitioners Overview Mode grouped by Time Slot */
        <div className="space-y-4">
          {timeSlots.map((slot, slotIdx) => {
            if (slot.isLunch) {
              return (
                <div
                  key={slot.id}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-between text-xs text-slate-600"
                >
                  <span className="font-mono-num font-medium">
                    {slot.start} – {slot.end} น.
                  </span>
                  <span className="font-semibold text-slate-700">
                    {slot.lunchLabel ?? 'พักกลางวัน'}
                  </span>
                </div>
              );
            }

            const prevSlot = slotIdx > 0 ? timeSlots[slotIdx - 1] : null;
            const nextSlot =
              slotIdx + 1 < timeSlots.length && !timeSlots[slotIdx + 1].isLunch
                ? timeSlots[slotIdx + 1]
                : null;

            let bookedInSlot = 0;
            for (const item of columns) {
              const k = `${item.pageId}__${slot.id}__${item.col.id}`;
              if (item.col.kind === 'practitioner') {
                if (hasEntryContent(entries[k])) {
                  bookedInSlot += 1;
                } else if (prevSlot && !prevSlot.isLunch) {
                  const pk = `${item.pageId}__${prevSlot.id}__${item.col.id}`;
                  if (entries[pk]?.durationHours === 2) bookedInSlot += 1;
                }
              } else if ((cabinetNotes[k] ?? '').trim()) {
                bookedInSlot += 1;
              }
            }

            return (
              <section key={slot.id} className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-sm font-mono-num font-semibold text-slate-900">
                    {slot.start} – {slot.end} น.
                  </h3>
                  <span className="text-xs text-slate-500 tabular-nums">
                    นัดแล้ว {bookedInSlot} / {columns.length} ช่อง
                  </span>
                </div>

                <div className="grid grid-cols-1 min-[480px]:grid-cols-2 gap-2">
                  {columns.map((item) => {
                    const cellKey = `${item.pageId}__${slot.id}__${item.col.id}`;

                    if (item.col.kind === 'practitioner') {
                      // Check if covered from slot above
                      if (prevSlot && !prevSlot.isLunch) {
                        const prevKey = `${item.pageId}__${prevSlot.id}__${item.col.id}`;
                        const prevEntry = entries[prevKey];
                        if (prevEntry?.durationHours === 2) {
                          return (
                            <button
                              key={item.compositeKey}
                              type="button"
                              onClick={() =>
                                onTapCell(item.pageId, prevSlot.id, item.col.id)
                              }
                              className="min-h-[52px] px-3 py-2 bg-teal-50/50 border border-teal-200 rounded-xl text-left flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 text-xs">
                                  <span className="font-semibold text-teal-800">
                                    {item.displayLabel}
                                  </span>
                                  <span className="text-slate-400">·</span>
                                  <span className="text-teal-700 font-medium">
                                    ต่อเนื่อง 2 ชม.
                                  </span>
                                </div>
                                <p className="text-sm font-medium text-slate-900 truncate">
                                  {prevEntry.name.trim() || '(ต่อเนื่องจากรอบก่อน)'}
                                </p>
                              </div>
                              <ChevronRight className="w-4 h-4 text-teal-600 shrink-0" />
                            </button>
                          );
                        }
                      }

                      const entry = entries[cellKey];
                      const isTwoHours = Boolean(
                        nextSlot && entry?.durationHours === 2
                      );
                      const isBooked = hasEntryContent(entry) || isTwoHours;

                      if (isBooked) {
                        return (
                          <button
                            key={item.compositeKey}
                            type="button"
                            onClick={() =>
                              onTapCell(item.pageId, slot.id, item.col.id)
                            }
                            className="min-h-[54px] px-3 py-2 bg-white border border-teal-300 hover:bg-teal-50/40 rounded-xl text-left flex items-center justify-between gap-2 transition-colors cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 text-xs">
                                <span className="font-semibold text-teal-800">
                                  {item.displayLabel}
                                </span>
                                {isTwoHours && nextSlot && (
                                  <>
                                    <span className="text-slate-300">·</span>
                                    <span className="text-teal-700 font-medium">
                                      2 ชม. ({slot.start}–{nextSlot.end})
                                    </span>
                                  </>
                                )}
                              </div>
                              <p className="text-sm font-semibold text-slate-950 truncate">
                                {entry?.name.trim() || '(ยังไม่ระบุชื่อ)'}
                              </p>
                              {(entry?.hn || entry?.symptom) && (
                                <p className="text-[11px] text-slate-500 truncate">
                                  {[
                                    entry.hn ? `HN ${entry.hn}` : '',
                                    entry.symptom,
                                  ]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </p>
                              )}
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                          </button>
                        );
                      }

                      return (
                        <button
                          key={item.compositeKey}
                          type="button"
                          onClick={() =>
                            onTapCell(item.pageId, slot.id, item.col.id)
                          }
                          className="min-h-[48px] px-3 py-2 bg-white border border-slate-200 hover:border-teal-500 active:bg-slate-50 rounded-xl text-left flex items-center justify-between gap-2 transition-colors cursor-pointer"
                        >
                          <span className="text-xs font-medium text-slate-700 truncate">
                            {item.displayLabel}
                          </span>
                          <span className="text-xs font-medium text-teal-700 whitespace-nowrap shrink-0">
                            + ลงนัด
                          </span>
                        </button>
                      );
                    }

                    // Cabinet or blank
                    const noteVal = (cabinetNotes[cellKey] ?? '').trim();
                    return (
                      <button
                        key={item.compositeKey}
                        type="button"
                        onClick={() =>
                          onTapCell(item.pageId, slot.id, item.col.id)
                        }
                        className={`min-h-[48px] px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          noteVal
                            ? 'bg-white border-teal-300'
                            : 'bg-slate-50/70 border-slate-200 hover:border-teal-500'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="block text-[11px] font-medium text-slate-500">
                            {item.displayLabel}
                          </span>
                          <span
                            className={`block text-xs truncate ${
                              noteVal
                                ? 'font-semibold text-slate-900'
                                : 'text-slate-400'
                            }`}
                          >
                            {noteVal || 'ว่าง'}
                          </span>
                        </div>
                        <span className="text-xs font-medium text-teal-700 whitespace-nowrap shrink-0">
                          {noteVal ? 'แก้ไข' : '+ บันทึก'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};

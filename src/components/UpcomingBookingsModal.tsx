import React, { useMemo, useState } from 'react';
import { CalendarDays, Download, Search, Trash2, X } from 'lucide-react';
import {
  formatThaiDateFull,
  getTodayIso,
  resolveSlotInfo,
} from '../data/defaultSchedule';
import { SchedulePageData, SchedulesByDate } from '../types/schedule';

interface UpcomingBookingsModalProps {
  open: boolean;
  onClose: () => void;
  pages: SchedulePageData[];
  schedulesByDate: SchedulesByDate;
  onJumpToDate: (dateIso: string, sessionMode: 'inHours' | 'afterHours') => void;
  onDeleteEntry: (dateIso: string, cellKey: string, isCabinetOrBlank: boolean) => void;
  onExportAllCsv: () => void;
}

interface FlattenedBooking {
  dateIso: string;
  cellKey: string;
  sessionMode: 'inHours' | 'afterHours';
  timeLabel: string;
  slotOrder: number;
  pageLabel: string;
  colLabel: string;
  name: string;
  hn: string;
  phone: string;
  symptom: string;
  isCabinetOrBlank: boolean;
}

export const UpcomingBookingsModal: React.FC<UpcomingBookingsModalProps> = ({
  open,
  onClose,
  pages,
  schedulesByDate,
  onJumpToDate,
  onDeleteEntry,
  onExportAllCsv,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [scope, setScope] = useState<'upcoming' | 'all'>('upcoming');

  const todayIso = getTodayIso();

  const colLookup = useMemo(() => {
    const map = new Map<string, { pageLabel: string; colLabel: string }>();
    for (const p of pages) {
      const pageLabel = p.id === 'page1' ? 'แผ่นที่ 1' : 'แผ่นที่ 2';
      for (const c of p.columns) {
        map.set(`${p.id}__${c.id}`, {
          pageLabel,
          colLabel: c.label || 'ช่องว่าง',
        });
      }
    }
    return map;
  }, [pages]);

  const groupedByDate = useMemo(() => {
    const groups: Array<{ dateIso: string; items: FlattenedBooking[] }> = [];
    const sortedDates = Object.keys(schedulesByDate).sort();
    const q = searchQuery.trim().toLowerCase();

    for (const dateIso of sortedDates) {
      if (scope === 'upcoming' && dateIso < todayIso) continue;

      const dayData = schedulesByDate[dateIso];
      if (!dayData) continue;

      const items: FlattenedBooking[] = [];

      for (const [cellKey, entry] of Object.entries(dayData.entries)) {
        if (!entry.name && !entry.hn && !entry.phone && !entry.symptom) continue;
        const [pageId, slotId, colId] = cellKey.split('__');
        const slotInfo = resolveSlotInfo(slotId, entry.durationHours);
        const colInfo = colLookup.get(`${pageId}__${colId}`) ?? {
          pageLabel: pageId === 'page2' ? 'แผ่นที่ 2' : 'แผ่นที่ 1',
          colLabel: colId,
        };

        if (
          q &&
          !entry.name.toLowerCase().includes(q) &&
          !entry.hn.toLowerCase().includes(q) &&
          !entry.phone.toLowerCase().includes(q) &&
          !entry.symptom.toLowerCase().includes(q) &&
          !colInfo.colLabel.toLowerCase().includes(q)
        ) {
          continue;
        }

        items.push({
          dateIso,
          cellKey,
          sessionMode: slotInfo.sessionMode,
          timeLabel: slotInfo.label,
          slotOrder: slotInfo.order,
          pageLabel: colInfo.pageLabel,
          colLabel: colInfo.colLabel,
          name: entry.name,
          hn: entry.hn,
          phone: entry.phone,
          symptom: entry.symptom,
          isCabinetOrBlank: false,
        });
      }

      for (const [cellKey, note] of Object.entries(dayData.cabinetNotes)) {
        if (!note.trim()) continue;
        const [pageId, slotId, colId] = cellKey.split('__');
        const slotInfo = resolveSlotInfo(slotId);
        const colInfo = colLookup.get(`${pageId}__${colId}`) ?? {
          pageLabel: pageId === 'page2' ? 'แผ่นที่ 2' : 'แผ่นที่ 1',
          colLabel: 'ช่องว่าง',
        };

        if (
          q &&
          !note.toLowerCase().includes(q) &&
          !colInfo.colLabel.toLowerCase().includes(q)
        ) {
          continue;
        }

        items.push({
          dateIso,
          cellKey,
          sessionMode: slotInfo.sessionMode,
          timeLabel: slotInfo.label,
          slotOrder: slotInfo.order,
          pageLabel: colInfo.pageLabel,
          colLabel: colInfo.colLabel,
          name: note.trim(),
          hn: '',
          phone: '',
          symptom: '',
          isCabinetOrBlank: true,
        });
      }

      if (items.length > 0) {
        items.sort((a, b) => a.slotOrder - b.slotOrder);
        groups.push({ dateIso, items });
      }
    }

    return groups;
  }, [schedulesByDate, scope, todayIso, searchQuery, colLookup]);

  if (!open) return null;

  const totalCount = groupedByDate.reduce((sum, g) => sum + g.items.length, 0);

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upcoming-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <CalendarDays className="w-4 h-4 text-teal-700 shrink-0" />
            <div>
              <h2
                id="upcoming-modal-title"
                className="text-base font-semibold text-slate-900"
              >
                รายการนัดหมายทั้งหมด ({totalCount} รายการ)
              </h2>
              <p className="text-xs text-slate-500">
                ค้นหาชื่อคนไข้หรือ HN และเปิดดูตารางของวันนั้นเพื่อสั่งพิมพ์ได้ทันที
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & Filter */}
        <div className="px-5 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อผู้รับบริการ, HN, เบอร์โทร, อาการ หรือผู้ช่วย..."
              className="w-full pl-8 pr-3 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
            />
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
              <button
                type="button"
                onClick={() => setScope('upcoming')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  scope === 'upcoming'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ตั้งแต่วันนี้ / ล่วงหน้า
              </button>
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  scope === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ทั้งหมด
              </button>
            </div>

            <button
              type="button"
              onClick={onExportAllCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-900 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              ส่งออกทั้งหมด (CSV)
            </button>
          </div>
        </div>

        {/* List Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {groupedByDate.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-medium text-slate-700">
                {searchQuery
                  ? 'ไม่พบรายการนัดที่ตรงกับคำค้นหา'
                  : 'ยังไม่มีรายการนัดหมายในช่วงเวลานี้'}
              </p>
              <p className="text-xs text-slate-500">
                กดปุ่ม &quot;+ ลงนัดคนไข้&quot; หรือพิมพ์ลงในช่องตารางเพื่อเริ่มบันทึกนัดล่วงหน้า
              </p>
            </div>
          ) : (
            groupedByDate.map((group) => (
              <div key={group.dateIso} className="space-y-2">
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                    <span>{formatThaiDateFull(group.dateIso)}</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-teal-800 font-medium">
                      {group.items.length} รายการ
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onJumpToDate(
                        group.dateIso,
                        group.items[0]?.sessionMode ?? 'inHours'
                      );
                      onClose();
                    }}
                    className="text-xs font-medium text-teal-700 hover:text-teal-900 underline underline-offset-2 cursor-pointer"
                  >
                    เปิดตารางวันนี้
                  </button>
                </div>

                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                  {group.items.map((item) => (
                    <div
                      key={item.cellKey}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                          <span className="font-mono-num font-semibold text-slate-900">
                            {item.timeLabel}
                          </span>
                          <span className="text-slate-300">/</span>
                          <span className="font-medium text-teal-800">
                            {item.colLabel}
                          </span>
                          <span className="text-slate-400 text-[11px]">
                            ({item.pageLabel})
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-700">
                          <span className="font-semibold text-slate-950">
                            {item.name || '(ไม่ระบุชื่อ)'}
                          </span>
                          {item.hn && (
                            <>
                              <span className="text-slate-300">·</span>
                              <span className="font-mono-num text-slate-600">
                                HN {item.hn}
                              </span>
                            </>
                          )}
                          {item.phone && (
                            <>
                              <span className="text-slate-300">·</span>
                              <span className="font-mono-num text-slate-600">
                                โทร {item.phone}
                              </span>
                            </>
                          )}
                          {item.symptom && (
                            <>
                              <span className="text-slate-300">·</span>
                              <span className="text-slate-600">
                                {item.symptom}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onJumpToDate(group.dateIso, item.sessionMode);
                            onClose();
                          }}
                          className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded transition-colors whitespace-nowrap cursor-pointer"
                        >
                          ดูตาราง
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onDeleteEntry(
                              group.dateIso,
                              item.cellKey,
                              item.isCabinetOrBlank
                            )
                          }
                          title="ลบนัดนี้"
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Download,
  FileDown,
  Printer,
  SlidersHorizontal,
  UserRound,
  Users,
} from 'lucide-react';
import { A4ScheduleSheet } from './components/A4ScheduleSheet';
import { AssistantNamesModal } from './components/AssistantNamesModal';
import { BookingModal } from './components/BookingModal';
import { InspectorPanel } from './components/InspectorPanel';
import { PatientHistoryModal } from './components/PatientHistoryModal';
import { ScaledPaperFrame } from './components/ScaledPaperFrame';
import { UpcomingBookingsModal } from './components/UpcomingBookingsModal';
import {
  AFTER_HOURS_TIME_SLOTS,
  DEFAULT_PAGES,
  DEFAULT_SETTINGS,
  DEFAULT_TIME_SLOTS,
  addDaysIso,
  formatThaiDateFull,
  getTodayIso,
} from './data/defaultSchedule';
import {
  AppointmentEntry,
  ColumnKind,
  PatientProfile,
  SchedulePageData,
  SchedulesByDate,
  SessionMode,
  SheetSettings,
  ViewMode,
} from './types/schedule';
import {
  downloadAllBookingsCsv,
  downloadScheduleCsv,
} from './utils/exportCsv';
import { downloadSchedulePdf } from './utils/exportPdf';

const STORAGE_KEY = 'thai_med_schedule_v3';
const LEGACY_V2_KEY = 'thai_med_schedule_v2';
const LEGACY_V1_KEY = 'thai_med_schedule_v1';

interface SavedStateV3 {
  settings: SheetSettings;
  pages: SchedulePageData[];
  selectedDateIso: string;
  schedulesByDate: SchedulesByDate;
  patientDirectory?: PatientProfile[];
}

interface LegacySavedState {
  settings?: SheetSettings;
  pages?: SchedulePageData[];
  entries?: Record<string, AppointmentEntry>;
  cabinetNotes?: Record<string, string>;
}

function mergePatientIntoDirectory(
  list: PatientProfile[],
  entry: AppointmentEntry
): PatientProfile[] {
  const name = entry.name.trim();
  const hn = entry.hn.trim();
  const phone = entry.phone.trim();
  const symptom = entry.symptom.trim();
  if (name.length < 2 && hn.length < 2) return list;

  const normHn = hn.toLowerCase();
  const normName = name.toLowerCase();

  const matchIdx = list.findIndex((p) => {
    const pHn = p.hn.trim().toLowerCase();
    const pName = p.name.trim().toLowerCase();
    if (normHn && pHn && normHn === pHn) return true;
    if (normName && pName && normName === pName) return true;
    return false;
  });

  const nowIso = new Date().toISOString();

  if (matchIdx >= 0) {
    const existing = list[matchIdx];
    const nextName = name || existing.name;
    const nextHn = hn || existing.hn;
    const nextPhone = phone || existing.phone;
    const nextSymptom = symptom || existing.defaultSymptom;

    const changed =
      nextName !== existing.name ||
      nextHn !== existing.hn ||
      nextPhone !== existing.phone ||
      nextSymptom !== existing.defaultSymptom;

    if (!changed) return list;

    const nextList = [...list];
    nextList[matchIdx] = {
      ...existing,
      name: nextName,
      hn: nextHn,
      phone: nextPhone,
      defaultSymptom: nextSymptom,
      updatedAt: nowIso,
    };
    return nextList;
  }

  const created: PatientProfile = {
    id: `pt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    hn,
    phone,
    defaultSymptom: symptom,
    updatedAt: nowIso,
  };
  return [created, ...list];
}

function buildInitialPatientDirectory(
  schedulesByDate: SchedulesByDate
): PatientProfile[] {
  let directory: PatientProfile[] = [];
  const sortedDates = Object.keys(schedulesByDate).sort();
  for (const dateIso of sortedDates) {
    const day = schedulesByDate[dateIso];
    if (!day) continue;
    for (const entry of Object.values(day.entries)) {
      directory = mergePatientIntoDirectory(directory, entry);
    }
  }
  return directory;
}

function loadSavedState(): SavedStateV3 | null {
  try {
    const rawV3 = localStorage.getItem(STORAGE_KEY);
    if (rawV3) {
      const parsed = JSON.parse(rawV3) as Partial<SavedStateV3>;
      if (parsed.settings && parsed.pages) {
        const schedules = parsed.schedulesByDate ?? {};
        return {
          settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
          pages: parsed.pages,
          selectedDateIso:
            parsed.selectedDateIso ||
            parsed.settings.customDateIso ||
            getTodayIso(),
          schedulesByDate: schedules,
          patientDirectory: Array.isArray(parsed.patientDirectory)
            ? parsed.patientDirectory
            : buildInitialPatientDirectory(schedules),
        };
      }
    }

    const rawLegacy =
      localStorage.getItem(LEGACY_V2_KEY) ?? localStorage.getItem(LEGACY_V1_KEY);
    if (rawLegacy) {
      const parsed = JSON.parse(rawLegacy) as LegacySavedState;
      if (parsed.settings && parsed.pages) {
        const dateIso = parsed.settings.customDateIso || getTodayIso();
        const migratedPages = parsed.pages.map((p) => {
          if (p.id !== 'page2') return p;
          if (p.columns.some((c) => c.id === 'p2-blank1')) return p;
          const idx = p.columns.findIndex((c) => c.id === 'p2-c4');
          const cols = [...p.columns];
          cols.splice(idx >= 0 ? idx + 1 : cols.length, 0, {
            id: 'p2-blank1',
            label: '',
            kind: 'blank',
          });
          return {
            ...p,
            title: 'แผ่นที่ 2 — ผู้ให้บริการ 4 ท่าน ช่องว่าง และตู้อบ',
            columns: cols,
          };
        });

        const hasLegacyEntries =
          Object.keys(parsed.entries ?? {}).length > 0 ||
          Object.keys(parsed.cabinetNotes ?? {}).length > 0;

        const schedules: SchedulesByDate = hasLegacyEntries
          ? {
              [dateIso]: {
                entries: parsed.entries ?? {},
                cabinetNotes: parsed.cabinetNotes ?? {},
              },
            }
          : {};

        return {
          settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
          pages: migratedPages,
          selectedDateIso: dateIso,
          schedulesByDate: schedules,
          patientDirectory: buildInitialPatientDirectory(schedules),
        };
      }
    }
    return null;
  } catch {
    return null;
  }
}

export default function App() {
  const initial = useMemo(() => loadSavedState(), []);

  const [settings, setSettings] = useState<SheetSettings>(
    initial?.settings ?? DEFAULT_SETTINGS
  );
  const [pages, setPages] = useState<SchedulePageData[]>(
    initial?.pages ?? DEFAULT_PAGES
  );
  const [selectedDateIso, setSelectedDateIso] = useState<string>(
    initial?.selectedDateIso ?? getTodayIso()
  );
  const [schedulesByDate, setSchedulesByDate] = useState<SchedulesByDate>(
    initial?.schedulesByDate ?? {}
  );
  const [patientDirectory, setPatientDirectory] = useState<PatientProfile[]>(
    initial?.patientDirectory ?? []
  );

  const [viewMode, setViewMode] = useState<ViewMode>('both');
  const [showSidebarMobile, setShowSidebarMobile] = useState<boolean>(false);
  const [showNamesModal, setShowNamesModal] = useState<boolean>(false);
  const [showBookingModal, setShowBookingModal] = useState<boolean>(false);
  const [showUpcomingModal, setShowUpcomingModal] = useState<boolean>(false);
  const [showPatientHistoryModal, setShowPatientHistoryModal] =
    useState<boolean>(false);
  const [preselectedPatient, setPreselectedPatient] =
    useState<PatientProfile | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const payload: SavedStateV3 = {
        settings,
        pages,
        selectedDateIso,
        schedulesByDate,
        patientDirectory,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings, pages, selectedDateIso, schedulesByDate, patientDirectory]);

  const handleSelectDate = (nextDateIso: string, enablePrintDate = false) => {
    setSelectedDateIso(nextDateIso);
    setSettings((prev) => ({
      ...prev,
      customDateIso: nextDateIso,
      dateMode: enablePrintDate ? 'custom' : prev.dateMode,
    }));
  };

  const handleChangeSettings = <K extends keyof SheetSettings>(
    key: K,
    value: SheetSettings[K]
  ) => {
    if (key === 'customDateIso' && typeof value === 'string') {
      setSelectedDateIso(value);
    }
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const activeDaySchedule = useMemo(
    () =>
      schedulesByDate[selectedDateIso] ?? {
        entries: {},
        cabinetNotes: {},
      },
    [schedulesByDate, selectedDateIso]
  );

  const entries = activeDaySchedule.entries;
  const cabinetNotes = activeDaySchedule.cabinetNotes;

  const findMatchingPatientProfile = (
    field: 'name' | 'hn',
    value: string
  ): PatientProfile | undefined => {
    const q = value.trim().toLowerCase();
    if (!q) return undefined;
    return patientDirectory.find((p) =>
      field === 'hn'
        ? p.hn.trim().toLowerCase() === q
        : p.name.trim().toLowerCase() === q
    );
  };

  const applyAutofillFromDirectory = (
    entry: AppointmentEntry,
    field: keyof AppointmentEntry
  ): AppointmentEntry => {
    if (field !== 'name' && field !== 'hn') return entry;
    const matched = findMatchingPatientProfile(field, entry[field]);
    if (!matched) return entry;

    return {
      name: entry.name.trim() ? entry.name : matched.name,
      hn: entry.hn.trim() ? entry.hn : matched.hn,
      phone: entry.phone.trim() ? entry.phone : matched.phone,
      symptom: entry.symptom.trim() ? entry.symptom : matched.defaultSymptom,
      ...(entry.durationHours === 2 ? { durationHours: 2 as const } : {}),
    };
  };

  const handleUpdateEntry = (
    cellKey: string,
    field: keyof AppointmentEntry,
    value: string
  ) => {
    setSchedulesByDate((prev) => {
      const day = prev[selectedDateIso] ?? { entries: {}, cabinetNotes: {} };
      const current = day.entries[cellKey] ?? {
        name: '',
        hn: '',
        phone: '',
        symptom: '',
      };
      let updatedEntry: AppointmentEntry = { ...current, [field]: value };
      if (field === 'name' || field === 'hn') {
        updatedEntry = applyAutofillFromDirectory(updatedEntry, field);
      }

      const nextEntries = { ...day.entries, [cellKey]: updatedEntry };

      if (
        !updatedEntry.name &&
        !updatedEntry.hn &&
        !updatedEntry.phone &&
        !updatedEntry.symptom &&
        updatedEntry.durationHours !== 2
      ) {
        delete nextEntries[cellKey];
      }

      return {
        ...prev,
        [selectedDateIso]: {
          ...day,
          entries: nextEntries,
        },
      };
    });
  };

  const handleEntryBlur = (
    cellKey: string,
    field: keyof AppointmentEntry
  ) => {
    const day = schedulesByDate[selectedDateIso];
    const current = day?.entries[cellKey];
    if (!current) return;

    const filled = applyAutofillFromDirectory(current, field);
    if (
      filled.name !== current.name ||
      filled.hn !== current.hn ||
      filled.phone !== current.phone ||
      filled.symptom !== current.symptom
    ) {
      setSchedulesByDate((prev) => {
        const prevDay = prev[selectedDateIso] ?? { entries: {}, cabinetNotes: {} };
        return {
          ...prev,
          [selectedDateIso]: {
            ...prevDay,
            entries: {
              ...prevDay.entries,
              [cellKey]: filled,
            },
          },
        };
      });
    }

    setPatientDirectory((prev) => mergePatientIntoDirectory(prev, filled));
  };

  const handleToggleDuration = (
    pageId: 'page1' | 'page2',
    slotId: string,
    colId: string,
    nextSlotId: string | null
  ) => {
    const cellKey = `${pageId}__${slotId}__${colId}`;
    if (nextSlotId) {
      const nextCellKey = `${pageId}__${nextSlotId}__${colId}`;
      const nextEntry = entries[nextCellKey];
      if (
        nextEntry &&
        (nextEntry.name.trim() ||
          nextEntry.hn.trim() ||
          nextEntry.phone.trim() ||
          nextEntry.symptom.trim())
      ) {
        showNotice('ช่องเวลาถัดไปมีนัดหมายอยู่แล้ว กรุณาลบหรือย้ายนัดก่อนรวม 2 ชม.', 5000);
        return;
      }

      setSchedulesByDate((prev) => {
        const day = prev[selectedDateIso] ?? { entries: {}, cabinetNotes: {} };
        const current = day.entries[cellKey] ?? {
          name: '',
          hn: '',
          phone: '',
          symptom: '',
        };
        const nextEntries = {
          ...day.entries,
          [cellKey]: { ...current, durationHours: 2 as const },
        };
        delete nextEntries[nextCellKey];
        return {
          ...prev,
          [selectedDateIso]: {
            ...day,
            entries: nextEntries,
          },
        };
      });
      showNotice('ปรับช่องนัดเป็นแบบต่อเนื่อง 2 ชั่วโมงแล้ว');
    } else {
      setSchedulesByDate((prev) => {
        const day = prev[selectedDateIso] ?? { entries: {}, cabinetNotes: {} };
        const current = day.entries[cellKey];
        if (!current) return prev;
        const nextEntries = { ...day.entries };
        const splitEntry: AppointmentEntry = {
          name: current.name,
          hn: current.hn,
          phone: current.phone,
          symptom: current.symptom,
        };
        if (
          !splitEntry.name &&
          !splitEntry.hn &&
          !splitEntry.phone &&
          !splitEntry.symptom
        ) {
          delete nextEntries[cellKey];
        } else {
          nextEntries[cellKey] = splitEntry;
        }
        return {
          ...prev,
          [selectedDateIso]: {
            ...day,
            entries: nextEntries,
          },
        };
      });
      showNotice('แยกกลับเป็นช่องนัด 1 ชั่วโมงแล้ว');
    }
  };

  const handleUpdateCabinetNote = (cellKey: string, value: string) => {
    setSchedulesByDate((prev) => {
      const day = prev[selectedDateIso] ?? { entries: {}, cabinetNotes: {} };
      const nextNotes = { ...day.cabinetNotes, [cellKey]: value };
      if (!value) {
        delete nextNotes[cellKey];
      }
      return {
        ...prev,
        [selectedDateIso]: {
          ...day,
          cabinetNotes: nextNotes,
        },
      };
    });
  };

  const handleSaveBooking = (payload: {
    dateIso: string;
    sessionMode: SessionMode;
    pageId: 'page1' | 'page2';
    slotId: string;
    nextSlotId: string | null;
    colId: string;
    kind: 'practitioner' | 'blank' | 'cabinet';
    entry: AppointmentEntry;
    note: string;
    jumpToDate: boolean;
  }) => {
    const cellKey = `${payload.pageId}__${payload.slotId}__${payload.colId}`;
    const slotList =
      payload.sessionMode === 'afterHours'
        ? AFTER_HOURS_TIME_SLOTS
        : DEFAULT_TIME_SLOTS;
    const slotIdx = slotList.findIndex((s) => s.id === payload.slotId);
    const prevSlot =
      slotIdx > 0 && !slotList[slotIdx - 1].isLunch
        ? slotList[slotIdx - 1]
        : null;

    setSchedulesByDate((prev) => {
      const day = prev[payload.dateIso] ?? { entries: {}, cabinetNotes: {} };
      if (payload.kind === 'practitioner') {
        const nextEntries = {
          ...day.entries,
          [cellKey]: payload.entry,
        };

        // Clear covered second slot if booking 2 hours
        if (payload.entry.durationHours === 2 && payload.nextSlotId) {
          delete nextEntries[
            `${payload.pageId}__${payload.nextSlotId}__${payload.colId}`
          ];
        }

        // If previous slot had a 2-hour booking spanning into this slot, split it back to 1 hour
        if (prevSlot) {
          const prevKey = `${payload.pageId}__${prevSlot.id}__${payload.colId}`;
          const prevEntry = nextEntries[prevKey];
          if (prevEntry?.durationHours === 2) {
            nextEntries[prevKey] = {
              name: prevEntry.name,
              hn: prevEntry.hn,
              phone: prevEntry.phone,
              symptom: prevEntry.symptom,
            };
          }
        }

        return {
          ...prev,
          [payload.dateIso]: {
            ...day,
            entries: nextEntries,
          },
        };
      }
      return {
        ...prev,
        [payload.dateIso]: {
          ...day,
          cabinetNotes: {
            ...day.cabinetNotes,
            [cellKey]: payload.note,
          },
        },
      };
    });

    if (payload.kind === 'practitioner') {
      setPatientDirectory((prev) =>
        mergePatientIntoDirectory(prev, payload.entry)
      );
    }

    if (payload.jumpToDate) {
      setSelectedDateIso(payload.dateIso);
      setSettings((prev) => ({
        ...prev,
        sessionMode: payload.sessionMode,
        customDateIso: payload.dateIso,
        dateMode: 'custom',
      }));
      showNotice(`บันทึกนัดวันที่ ${formatThaiDateFull(payload.dateIso)} แล้ว`);
    }
  };

  const handleSavePatientProfile = (
    profile: Omit<PatientProfile, 'updatedAt'>
  ) => {
    const nowIso = new Date().toISOString();
    setPatientDirectory((prev) => {
      const existsIdx = prev.findIndex((p) => p.id === profile.id);
      if (existsIdx >= 0) {
        const next = [...prev];
        next[existsIdx] = { ...profile, updatedAt: nowIso };
        return next;
      }
      return [{ ...profile, updatedAt: nowIso }, ...prev];
    });
    showNotice('บันทึกประวัติคนไข้แล้ว');
  };

  const handleDeletePatientProfile = (id: string) => {
    setPatientDirectory((prev) => prev.filter((p) => p.id !== id));
  };

  const handleDeleteBooking = (
    dateIso: string,
    cellKey: string,
    isCabinetOrBlank: boolean
  ) => {
    setSchedulesByDate((prev) => {
      const day = prev[dateIso];
      if (!day) return prev;
      if (isCabinetOrBlank) {
        const nextNotes = { ...day.cabinetNotes };
        delete nextNotes[cellKey];
        return { ...prev, [dateIso]: { ...day, cabinetNotes: nextNotes } };
      }
      const nextEntries = { ...day.entries };
      delete nextEntries[cellKey];
      return { ...prev, [dateIso]: { ...day, entries: nextEntries } };
    });
  };

  const handleUpdateColumnLabel = (
    pageId: 'page1' | 'page2',
    colId: string,
    label: string
  ) => {
    setPages((prev) =>
      prev.map((page) =>
        page.id !== pageId
          ? page
          : {
              ...page,
              columns: page.columns.map((col) =>
                col.id === colId ? { ...col, label } : col
              ),
            }
      )
    );
  };

  const handleUpdateColumnKind = (
    pageId: 'page1' | 'page2',
    colId: string,
    kind: ColumnKind
  ) => {
    setPages((prev) =>
      prev.map((page) =>
        page.id !== pageId
          ? page
          : {
              ...page,
              columns: page.columns.map((col) =>
                col.id === colId ? { ...col, kind } : col
              ),
            }
      )
    );
  };

  const handleMoveColumn = (
    pageId: 'page1' | 'page2',
    colId: string,
    direction: 'up' | 'down'
  ) => {
    setPages((prev) =>
      prev.map((page) => {
        if (page.id !== pageId) return page;
        const idx = page.columns.findIndex((c) => c.id === colId);
        if (idx < 0) return page;
        const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
        if (targetIdx < 0 || targetIdx >= page.columns.length) return page;
        const nextCols = [...page.columns];
        const [moved] = nextCols.splice(idx, 1);
        nextCols.splice(targetIdx, 0, moved);
        return { ...page, columns: nextCols };
      })
    );
  };

  const handleAddColumn = (pageId: 'page1' | 'page2', kind: ColumnKind) => {
    setPages((prev) =>
      prev.map((page) => {
        if (page.id !== pageId) return page;
        const count =
          page.columns.filter((c) => c.kind === kind).length + 1;
        const label =
          kind === 'cabinet'
            ? `ตู้อบ ${count}`
            : kind === 'blank'
            ? ''
            : `ผู้ช่วย ${count}`;
        const newCol = {
          id: `${pageId}-${kind}-${Date.now()}`,
          label,
          kind,
        };
        return {
          ...page,
          columns: [...page.columns, newCol],
        };
      })
    );
  };

  const handleRemoveColumn = (pageId: 'page1' | 'page2', colId: string) => {
    setPages((prev) =>
      prev.map((page) => {
        if (page.id !== pageId || page.columns.length <= 1) return page;
        return {
          ...page,
          columns: page.columns.filter((c) => c.id !== colId),
        };
      })
    );
  };

  const handleResetDefaults = () => {
    setSettings(DEFAULT_SETTINGS);
    setPages(DEFAULT_PAGES);
  };

  const handleClearEntries = () => {
    setSchedulesByDate((prev) => {
      const next = { ...prev };
      delete next[selectedDateIso];
      return next;
    });
    showNotice(`ล้างข้อมูลนัดวันที่ ${formatThaiDateFull(selectedDateIso)} แล้ว`);
  };

  const activeDayBookedCount = useMemo(() => {
    const entryCount = Object.values(entries).filter(
      (e) => e.name.trim() || e.hn.trim() || e.phone.trim() || e.symptom.trim()
    ).length;
    const noteCount = Object.values(cabinetNotes).filter((v) =>
      v.trim()
    ).length;
    return entryCount + noteCount;
  }, [entries, cabinetNotes]);

  const hasEntries = activeDayBookedCount > 0;

  const totalScheduledCount = useMemo(() => {
    let total = 0;
    for (const day of Object.values(schedulesByDate)) {
      total += Object.values(day.entries).filter(
        (e) => e.name.trim() || e.hn.trim() || e.phone.trim() || e.symptom.trim()
      ).length;
      total += Object.values(day.cabinetNotes).filter((v) => v.trim()).length;
    }
    return total;
  }, [schedulesByDate]);

  const activeTimeSlots = useMemo(
    () =>
      settings.sessionMode === 'afterHours'
        ? AFTER_HOURS_TIME_SLOTS
        : DEFAULT_TIME_SLOTS,
    [settings.sessionMode]
  );

  const visiblePages = useMemo(() => {
    if (viewMode === 'page1') return pages.filter((p) => p.id === 'page1');
    if (viewMode === 'page2') return pages.filter((p) => p.id === 'page2');
    return pages;
  }, [pages, viewMode]);

  const showNotice = (message: string, durationMs = 4000) => {
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current);
    }
    setActionNotice(message);
    noticeTimerRef.current = window.setTimeout(() => {
      setActionNotice(null);
    }, durationMs);
  };

  const handleDownloadPdf = async () => {
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      const pageCount = await downloadSchedulePdf({
        ...settings,
        customDateIso: selectedDateIso,
      });
      showNotice(`บันทึกไฟล์ PDF แล้ว (${pageCount} แผ่น A4 แนวนอน)`);
    } catch {
      showNotice('ไม่สามารถสร้างไฟล์ PDF ได้ กรุณาลองใหม่อีกครั้ง', 5000);
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePrint = () => {
    const inIframe = (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

    window.print();

    if (inIframe) {
      showNotice(
        'หากหน้าต่างพิมพ์ไม่เปิดในโหมดตัวอย่าง ให้กด "บันทึกเป็น PDF" แล้วสั่งพิมพ์จากไฟล์ PDF',
        6500
      );
    }
  };

  const handleExportCsv = () => {
    const { rowCount, filledCount } = downloadScheduleCsv({
      dateIso: selectedDateIso,
      pages,
      timeSlots: activeTimeSlots,
      settings,
      entries,
      cabinetNotes,
    });
    const msg =
      filledCount > 0
        ? `ส่งออก CSV แล้ว (${filledCount} รายการ)`
        : `ส่งออก CSV ตารางเปล่าแล้ว (${rowCount} ช่อง)`;
    showNotice(msg);
  };

  const handleExportAllCsv = () => {
    const count = downloadAllBookingsCsv(pages, schedulesByDate);
    showNotice(`ส่งออกรายการนัดทั้งหมดแล้ว (${count} รายการ)`);
  };

  const todayIso = getTodayIso();

  return (
    <div className="print-root min-h-screen flex flex-col bg-slate-100 text-slate-900 font-ui">
      {/* Top Bar */}
      <header className="no-print sticky top-0 z-20 bg-white border-b border-slate-200 px-5 lg:px-6 h-14 flex items-center justify-between gap-8">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setShowSidebarMobile((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
            aria-label="เปิดแถบปรับแต่งสัดส่วน"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
          <span className="text-base font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            ตารางนัดคลินิกแพทย์แผนไทย
          </span>
        </div>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
          {(
            [
              { id: 'both', label: 'แสดงทั้ง 2 แผ่น' },
              { id: 'page1', label: 'แผ่นที่ 1 (5 ท่าน)' },
              { id: 'page2', label: 'แผ่นที่ 2 (4 ท่าน + ตู้อบ)' },
            ] as Array<{ id: ViewMode; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setViewMode(item.id)}
              className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                viewMode === item.id
                  ? 'border-teal-700 text-slate-950 font-semibold'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            disabled={isExportingPdf}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>{isExportingPdf ? 'กำลังสร้าง PDF...' : 'บันทึกเป็น PDF'}</span>
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Inspector Sidebar */}
        <div
          className={`${
            showSidebarMobile ? 'block' : 'hidden'
          } lg:block lg:h-[calc(100vh-3.5rem)] lg:sticky lg:top-14 shrink-0`}
        >
          <InspectorPanel
            settings={settings}
            onChangeSettings={handleChangeSettings}
            pages={pages}
            onUpdateColumnLabel={handleUpdateColumnLabel}
            onUpdateColumnKind={handleUpdateColumnKind}
            onMoveColumn={handleMoveColumn}
            onAddColumn={handleAddColumn}
            onRemoveColumn={handleRemoveColumn}
            onResetDefaults={handleResetDefaults}
            onClearEntries={handleClearEntries}
            onExportCsv={handleExportCsv}
            hasEntries={hasEntries}
          />
        </div>

        {/* Paper Preview & Print Stage */}
        <main className="print-container flex-1 min-w-0 bg-slate-200/75 p-4 sm:p-5 lg:px-6 lg:py-5 overflow-y-auto">
          {/* Unified 2-Tier Workspace Toolbar */}
          <div className="no-print max-w-[1120px] mx-auto mb-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
            {/* Tier 1: Date Selector & Primary Patient Workflow */}
            <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
              {/* Left: Advance Date Navigation */}
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="inline-flex items-center border border-slate-200 rounded-lg bg-slate-50 overflow-hidden">
                  <button
                    type="button"
                    onClick={() =>
                      handleSelectDate(addDaysIso(selectedDateIso, -1), true)
                    }
                    title="วันก่อนหน้า"
                    className="p-1.5 text-slate-600 hover:bg-slate-200/70 transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <input
                    type="date"
                    value={selectedDateIso}
                    onChange={(e) => {
                      if (e.target.value) handleSelectDate(e.target.value, true);
                    }}
                    aria-label="เลือกวันที่นัดหมาย"
                    className="px-2 py-1 text-xs font-mono-num text-slate-900 bg-transparent focus:outline-none cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      handleSelectDate(addDaysIso(selectedDateIso, 1), true)
                    }
                    title="วันถัดไป"
                    className="p-1.5 text-slate-600 hover:bg-slate-200/70 transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {selectedDateIso !== todayIso && (
                  <button
                    type="button"
                    onClick={() => handleSelectDate(todayIso, true)}
                    className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    วันนี้
                  </button>
                )}

                <span className="text-xs font-medium text-slate-800">
                  {formatThaiDateFull(selectedDateIso)}
                </span>

                {activeDayBookedCount > 0 && (
                  <span className="text-xs text-teal-800 font-medium tabular-nums">
                    · นัดแล้ว {activeDayBookedCount} ราย
                  </span>
                )}

                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer pl-1">
                  <input
                    type="checkbox"
                    checked={settings.dateMode === 'custom'}
                    onChange={(e) =>
                      handleChangeSettings(
                        'dateMode',
                        e.target.checked ? 'custom' : 'blank'
                      )
                    }
                    className="h-3.5 w-3.5 rounded border-slate-300 accent-teal-700"
                  />
                  <span className="whitespace-nowrap">พิมพ์วันที่บนหัวกระดาษ</span>
                </label>
              </div>

              {/* Right: Primary Patient Booking Actions */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setPreselectedPatient(null);
                    setShowBookingModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  <span>ลงนัดคนไข้</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowPatientHistoryModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <UserRound className="w-3.5 h-3.5 text-teal-700" />
                  <span>ประวัติคนไข้ ({patientDirectory.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowUpcomingModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <CalendarDays className="w-3.5 h-3.5 text-teal-700" />
                  <span>รายการนัดทั้งหมด ({totalScheduledCount})</span>
                </button>
              </div>
            </div>

            {/* Tier 2: Quiet Hint / Feedback & Sheet Utilities */}
            <div className="px-4 py-2 bg-slate-50/80 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 text-xs">
                {actionNotice ? (
                  <span className="font-medium text-teal-800">
                    {actionNotice}
                  </span>
                ) : (
                  <span className="text-slate-500">
                    คลิกพิมพ์ลงในช่องตารางได้โดยตรง ชี้ที่ช่องเพื่อรวมนัด 2 ชม. หรือกด &quot;ลงนัดคนไข้&quot; เพื่อลงนัดล่วงหน้า
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="flex md:hidden items-center">
                  <select
                    value={viewMode}
                    onChange={(e) => setViewMode(e.target.value as ViewMode)}
                    aria-label="เลือกหน้าที่แสดง"
                    className="px-2 py-1 text-xs bg-white border border-slate-300 rounded-md text-slate-800"
                  >
                    <option value="both">แสดงทั้ง 2 แผ่น</option>
                    <option value="page1">แผ่นที่ 1 (5 ท่าน)</option>
                    <option value="page2">แผ่นที่ 2 (4 ท่าน + ตู้อบ)</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => setShowNamesModal(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5 text-slate-500" />
                  <span>แก้ไขชื่อผู้ช่วย</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-teal-700" />
                  <span>ส่งออก CSV</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-slate-600" />
                  <span>สั่งพิมพ์</span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center gap-6 print:block print:gap-0">
            {visiblePages.map((page) => (
              <ScaledPaperFrame key={page.id} pageLabel={page.title}>
                <A4ScheduleSheet
                  page={page}
                  timeSlots={activeTimeSlots}
                  settings={{ ...settings, customDateIso: selectedDateIso }}
                  entries={entries}
                  onUpdateEntry={handleUpdateEntry}
                  onEntryBlur={handleEntryBlur}
                  onToggleDuration={handleToggleDuration}
                  onUpdateColumnLabel={handleUpdateColumnLabel}
                  cabinetNotes={cabinetNotes}
                  onUpdateCabinetNote={handleUpdateCabinetNote}
                />
              </ScaledPaperFrame>
            ))}
          </div>
        </main>
      </div>

      {/* Browser Autocomplete Datalists for Direct Sheet Input */}
      <datalist id="clinic-patient-names" className="no-print">
        {patientDirectory.map((p) =>
          p.name.trim() ? (
            <option
              key={p.id}
              value={p.name}
              label={[p.hn ? `HN ${p.hn}` : '', p.phone, p.defaultSymptom]
                .filter(Boolean)
                .join(' · ')}
            />
          ) : null
        )}
      </datalist>
      <datalist id="clinic-patient-hns" className="no-print">
        {patientDirectory.map((p) =>
          p.hn.trim() ? (
            <option
              key={p.id}
              value={p.hn}
              label={[p.name, p.phone, p.defaultSymptom]
                .filter(Boolean)
                .join(' · ')}
            />
          ) : null
        )}
      </datalist>

      <AssistantNamesModal
        open={showNamesModal}
        onClose={() => setShowNamesModal(false)}
        pages={pages}
        onUpdateColumnLabel={handleUpdateColumnLabel}
        onUpdateColumnKind={handleUpdateColumnKind}
        onMoveColumn={handleMoveColumn}
        onAddColumn={handleAddColumn}
        onRemoveColumn={handleRemoveColumn}
      />

      <BookingModal
        open={showBookingModal}
        onClose={() => {
          setShowBookingModal(false);
          setPreselectedPatient(null);
        }}
        initialDateIso={selectedDateIso}
        initialSessionMode={settings.sessionMode}
        pages={pages}
        schedulesByDate={schedulesByDate}
        patientProfiles={patientDirectory}
        preselectedPatient={preselectedPatient}
        onSaveBooking={handleSaveBooking}
      />

      <PatientHistoryModal
        open={showPatientHistoryModal}
        onClose={() => setShowPatientHistoryModal(false)}
        patients={patientDirectory}
        schedulesByDate={schedulesByDate}
        pages={pages}
        onSavePatient={handleSavePatientProfile}
        onDeletePatient={handleDeletePatientProfile}
        onBookPatient={(patient) => {
          setPreselectedPatient(patient);
          setShowBookingModal(true);
        }}
      />

      <UpcomingBookingsModal
        open={showUpcomingModal}
        onClose={() => setShowUpcomingModal(false)}
        pages={pages}
        schedulesByDate={schedulesByDate}
        onJumpToDate={(dateIso, mode) => {
          setSelectedDateIso(dateIso);
          setSettings((prev) => ({
            ...prev,
            sessionMode: mode,
            customDateIso: dateIso,
            dateMode: 'custom',
          }));
        }}
        onDeleteEntry={handleDeleteBooking}
        onExportAllCsv={handleExportAllCsv}
      />
    </div>
  );
}

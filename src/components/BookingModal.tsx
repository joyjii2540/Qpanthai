import React, { useEffect, useMemo, useState } from 'react';
import { CalendarPlus, Check, AlertTriangle, X } from 'lucide-react';
import {
  AFTER_HOURS_TIME_SLOTS,
  DEFAULT_TIME_SLOTS,
  addDaysIso,
  formatThaiDateFull,
  getNextContinuousSlot,
  getTodayIso,
} from '../data/defaultSchedule';
import {
  AppointmentEntry,
  PatientProfile,
  SchedulePageData,
  SchedulesByDate,
  SessionMode,
} from '../types/schedule';

interface BookingModalProps {
  open: boolean;
  onClose: () => void;
  initialDateIso: string;
  initialSessionMode: SessionMode;
  initialSlotId?: string | null;
  initialTargetColKey?: string | null;
  pages: SchedulePageData[];
  schedulesByDate: SchedulesByDate;
  patientProfiles: PatientProfile[];
  preselectedPatient?: PatientProfile | null;
  onSaveBooking: (payload: {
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
  }) => void;
  onDeleteBooking?: (
    dateIso: string,
    cellKey: string,
    isCabinetOrBlank: boolean
  ) => void;
}

export const BookingModal: React.FC<BookingModalProps> = ({
  open,
  onClose,
  initialDateIso,
  initialSessionMode,
  initialSlotId,
  initialTargetColKey,
  pages,
  schedulesByDate,
  patientProfiles,
  preselectedPatient,
  onSaveBooking,
  onDeleteBooking,
}) => {
  const [dateIso, setDateIso] = useState(initialDateIso);
  const [sessionMode, setSessionMode] = useState<SessionMode>(initialSessionMode);
  const [slotId, setSlotId] = useState<string>('');
  const [durationHours, setDurationHours] = useState<1 | 2>(1);
  const [targetColKey, setTargetColKey] = useState<string>(''); // `${pageId}__${colId}`
  const [name, setName] = useState('');
  const [hn, setHn] = useState('');
  const [phone, setPhone] = useState('');
  const [symptom, setSymptom] = useState('');
  const [note, setNote] = useState('');
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const fullTimeSlots = useMemo(
    () =>
      sessionMode === 'afterHours'
        ? AFTER_HOURS_TIME_SLOTS
        : DEFAULT_TIME_SLOTS,
    [sessionMode]
  );

  const timeSlots = useMemo(
    () => fullTimeSlots.filter((s) => !s.isLunch),
    [fullTimeSlots]
  );

  const allColumns = useMemo(
    () =>
      pages.flatMap((page) =>
        page.columns.map((col) => ({
          pageId: page.id,
          pageLabel: page.id === 'page1' ? 'แผ่นที่ 1' : 'แผ่นที่ 2',
          col,
          compositeKey: `${page.id}__${col.id}`,
        }))
      ),
    [pages]
  );

  useEffect(() => {
    if (!open) return;
    setDateIso(initialDateIso);
    setSessionMode(initialSessionMode);
    setSavedBanner(null);
    setShowSuggestions(false);

    if (initialSlotId) {
      setSlotId(initialSlotId);
    }
    if (initialTargetColKey) {
      setTargetColKey(initialTargetColKey);
    }

    if (preselectedPatient) {
      setDurationHours(1);
      setName(preselectedPatient.name);
      setHn(preselectedPatient.hn);
      setPhone(preselectedPatient.phone);
      setSymptom(preselectedPatient.defaultSymptom);
      setNote('');
    } else if (initialSlotId && initialTargetColKey) {
      const [pId, cId] = initialTargetColKey.split('__');
      const targetCol = allColumns.find((c) => c.compositeKey === initialTargetColKey);
      const day = schedulesByDate[initialDateIso];
      const cellKey = `${pId}__${initialSlotId}__${cId}`;
      if (targetCol?.col.kind === 'practitioner') {
        const existing = day?.entries[cellKey];
        setName(existing?.name ?? '');
        setHn(existing?.hn ?? '');
        setPhone(existing?.phone ?? '');
        setSymptom(existing?.symptom ?? '');
        setDurationHours(existing?.durationHours === 2 ? 2 : 1);
        setNote('');
      } else {
        setDurationHours(1);
        setName('');
        setHn('');
        setPhone('');
        setSymptom('');
        setNote(day?.cabinetNotes[cellKey] ?? '');
      }
    } else {
      setDurationHours(1);
      setName('');
      setHn('');
      setPhone('');
      setSymptom('');
      setNote('');
    }
  }, [
    open,
    initialDateIso,
    initialSessionMode,
    initialSlotId,
    initialTargetColKey,
    preselectedPatient,
  ]);

  useEffect(() => {
    if (!open) return;
    if (!timeSlots.some((s) => s.id === slotId)) {
      setSlotId(timeSlots[0]?.id ?? '');
    }
  }, [open, timeSlots, slotId]);

  useEffect(() => {
    if (!open) return;
    if (!allColumns.some((c) => c.compositeKey === targetColKey)) {
      const firstPractitioner =
        allColumns.find((c) => c.col.kind === 'practitioner') ?? allColumns[0];
      if (firstPractitioner) {
        setTargetColKey(firstPractitioner.compositeKey);
      }
    }
  }, [open, allColumns, targetColKey]);

  const selectedColObj = useMemo(
    () => allColumns.find((c) => c.compositeKey === targetColKey) ?? allColumns[0],
    [allColumns, targetColKey]
  );

  const selectedSlotObj = useMemo(
    () => timeSlots.find((s) => s.id === slotId) ?? timeSlots[0],
    [timeSlots, slotId]
  );

  const nextContinuousSlot = useMemo(
    () => (slotId ? getNextContinuousSlot(fullTimeSlots, slotId) : null),
    [fullTimeSlots, slotId]
  );

  const isPractitioner = selectedColObj?.col.kind === 'practitioner';
  const effectiveDuration: 1 | 2 =
    isPractitioner && durationHours === 2 && nextContinuousSlot ? 2 : 1;

  const dayData = schedulesByDate[dateIso];

  // Check if selected slot(s) already have a booking (including covered from slot above)
  const existingAtSelected = useMemo(() => {
    if (!selectedColObj || !slotId || !dayData) return null;
    const cellKey = `${selectedColObj.pageId}__${slotId}__${selectedColObj.col.id}`;
    if (selectedColObj.col.kind === 'practitioner') {
      const e = dayData.entries[cellKey];
      if (e && (e.name || e.hn || e.phone || e.symptom)) {
        return { kind: 'practitioner' as const, entry: e };
      }

      // Check if covered by a 2-hour booking from previous slot
      const fullIdx = fullTimeSlots.findIndex((s) => s.id === slotId);
      if (fullIdx > 0 && !fullTimeSlots[fullIdx - 1].isLunch) {
        const prevKey = `${selectedColObj.pageId}__${fullTimeSlots[fullIdx - 1].id}__${selectedColObj.col.id}`;
        const prevE = dayData.entries[prevKey];
        if (prevE?.durationHours === 2 && (prevE.name || prevE.hn || prevE.phone || prevE.symptom)) {
          return { kind: 'practitioner' as const, entry: prevE };
        }
      }

      // If booking 2 hours, also check second slot
      if (effectiveDuration === 2 && nextContinuousSlot) {
        const nextKey = `${selectedColObj.pageId}__${nextContinuousSlot.id}__${selectedColObj.col.id}`;
        const nextE = dayData.entries[nextKey];
        if (nextE && (nextE.name || nextE.hn || nextE.phone || nextE.symptom)) {
          return { kind: 'practitioner' as const, entry: nextE };
        }
      }
    } else {
      const n = dayData.cabinetNotes[cellKey];
      if (n && n.trim()) {
        return { kind: 'note' as const, note: n };
      }
    }
    return null;
  }, [dayData, selectedColObj, slotId, fullTimeSlots, effectiveDuration, nextContinuousSlot]);

  // Filter returning patient suggestions from persistent directory
  const matchedSuggestions = useMemo(() => {
    const qName = name.trim().toLowerCase();
    const qHn = hn.trim().toLowerCase();
    const q = qName || qHn;
    if (!q || patientProfiles.length === 0) return [];
    return patientProfiles
      .filter((p) => {
        const matchName = qName && p.name.toLowerCase().includes(qName);
        const matchHn = qHn && p.hn.toLowerCase().includes(qHn);
        const matchFallback =
          p.name.toLowerCase().includes(q) || p.hn.toLowerCase().includes(q);
        return Boolean(matchName || matchHn || matchFallback);
      })
      .slice(0, 6);
  }, [name, hn, patientProfiles]);

  if (!open) return null;

  const canSubmit = isPractitioner
    ? Boolean(name.trim() || hn.trim() || phone.trim() || symptom.trim())
    : Boolean(note.trim());

  const handleSubmit = (keepOpen: boolean) => {
    if (!selectedColObj || !slotId || !canSubmit) return;

    onSaveBooking({
      dateIso,
      sessionMode,
      pageId: selectedColObj.pageId,
      slotId,
      nextSlotId:
        effectiveDuration === 2 && nextContinuousSlot
          ? nextContinuousSlot.id
          : null,
      colId: selectedColObj.col.id,
      kind: selectedColObj.col.kind,
      entry: {
        name: name.trim(),
        hn: hn.trim(),
        phone: phone.trim(),
        symptom: symptom.trim(),
        ...(effectiveDuration === 2 ? { durationHours: 2 as const } : {}),
      },
      note: note.trim(),
      jumpToDate: !keepOpen,
    });

    if (keepOpen) {
      setSavedBanner(
        `บันทึกนัด ${formatThaiDateFull(dateIso)} เรียบร้อย — สามารถลงนัดวันหรือรอบถัดไปได้ทันที`
      );
    } else {
      setName('');
      setHn('');
      setPhone('');
      setSymptom('');
      setNote('');
      onClose();
    }
  };

  const todayIso = getTodayIso();

  const isEditingExistingCell = Boolean(
    selectedColObj &&
      slotId &&
      dayData &&
      (isPractitioner
        ? dayData.entries[`${selectedColObj.pageId}__${slotId}__${selectedColObj.col.id}`]
        : dayData.cabinetNotes[`${selectedColObj.pageId}__${slotId}__${selectedColObj.col.id}`])
  );

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl max-h-[92vh] flex flex-col bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl shadow-lg overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <CalendarPlus className="w-4 h-4 text-teal-700 shrink-0" />
            <div>
              <h2
                id="booking-modal-title"
                className="text-base font-semibold text-slate-900"
              >
                ลงนัดผู้รับบริการ / นัดล่วงหน้า
              </h2>
              <p className="text-xs text-slate-500">
                เลือกวันที่ ช่วงเวลา และผู้ช่วยเพื่อบันทึกลงตารางนัด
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

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {savedBanner && (
            <div className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-teal-900 bg-teal-50 border border-teal-200 rounded-lg">
              <Check className="w-4 h-4 text-teal-700 shrink-0" />
              <span>{savedBanner}</span>
            </div>
          )}

          {/* Date Picker + Quick Jump */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="booking-date"
                className="text-xs font-semibold text-slate-700"
              >
                วันที่นัดหมาย
              </label>
              <span className="text-xs text-teal-800 font-medium">
                {formatThaiDateFull(dateIso)}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="booking-date"
                type="date"
                value={dateIso}
                onChange={(e) => {
                  if (e.target.value) setDateIso(e.target.value);
                }}
                className="px-3 py-1.5 text-xs font-mono-num text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
              />
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { label: 'วันนี้', value: todayIso },
                  { label: 'พรุ่งนี้', value: addDaysIso(todayIso, 1) },
                  { label: '+7 วัน', value: addDaysIso(dateIso, 7) },
                  { label: '+14 วัน', value: addDaysIso(dateIso, 14) },
                ].map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    onClick={() => setDateIso(q.value)}
                    className="px-2.5 py-1.5 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Session + Time + Practitioner */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">
                ประเภทใบนัด
              </label>
              <select
                value={sessionMode}
                onChange={(e) => setSessionMode(e.target.value as SessionMode)}
                className="w-full px-2.5 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
              >
                <option value="inHours">ในเวลาราชการ</option>
                <option value="afterHours">นอกเวลา (3 รอบ)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">
                ช่วงเวลา
              </label>
              <select
                value={slotId}
                onChange={(e) => setSlotId(e.target.value)}
                className="w-full px-2.5 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
              >
                {timeSlots.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.start} – {s.end} น.
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">
                ผู้ช่วย / ช่อง
              </label>
              <select
                value={targetColKey}
                onChange={(e) => setTargetColKey(e.target.value)}
                className="w-full px-2.5 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
              >
                {allColumns.map((item) => {
                  const key = `${item.pageId}__${slotId}__${item.col.id}`;
                  let bookedName =
                    item.col.kind === 'practitioner'
                      ? dayData?.entries[key]?.name?.trim()
                      : dayData?.cabinetNotes[key]?.trim();
                  if (!bookedName && item.col.kind === 'practitioner' && dayData) {
                    const fullIdx = fullTimeSlots.findIndex((s) => s.id === slotId);
                    if (fullIdx > 0 && !fullTimeSlots[fullIdx - 1].isLunch) {
                      const prevKey = `${item.pageId}__${fullTimeSlots[fullIdx - 1].id}__${item.col.id}`;
                      if (dayData.entries[prevKey]?.durationHours === 2) {
                        bookedName = dayData.entries[prevKey]?.name?.trim() || 'นัด 2 ชม.';
                      }
                    }
                  }
                  const statusText = bookedName
                    ? ` (มีนัด: ${bookedName})`
                    : ' (ว่าง)';
                  return (
                    <option key={item.compositeKey} value={item.compositeKey}>
                      {item.col.label || 'ช่องว่าง'} · {item.pageLabel}
                      {statusText}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          {isPractitioner && (
            <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg">
              <div className="space-y-0.5">
                <span className="block text-xs font-semibold text-slate-800">
                  ระยะเวลานัดหมาย
                </span>
                <span className="block text-[11px] text-slate-500 font-mono-num">
                  {selectedSlotObj
                    ? effectiveDuration === 2 && nextContinuousSlot
                      ? `ช่วงเวลา ${selectedSlotObj.start} – ${nextContinuousSlot.end} น. (รวม 2 ชั่วโมง)`
                      : `ช่วงเวลา ${selectedSlotObj.start} – ${selectedSlotObj.end} น. (1 ชั่วโมง)`
                    : ''}
                </span>
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg shrink-0">
                <button
                  type="button"
                  onClick={() => setDurationHours(1)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    effectiveDuration === 1
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  1 ชั่วโมง
                </button>
                <button
                  type="button"
                  disabled={!nextContinuousSlot}
                  onClick={() => setDurationHours(2)}
                  title={
                    nextContinuousSlot
                      ? `นัดต่อเนื่องถึง ${nextContinuousSlot.end} น.`
                      : 'รอบนี้ไม่สามารถต่อชั่วโมงถัดไปได้ (ติดพักกลางวันหรือรอบสุดท้าย)'
                  }
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    effectiveDuration === 2
                      ? 'bg-teal-700 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  2 ชั่วโมง
                </button>
              </div>
            </div>
          )}

          {existingAtSelected && (
            <div className="flex items-start gap-2 px-3 py-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                ช่องเวลานี้มีข้อมูลเดิมอยู่แล้ว (
                {existingAtSelected.kind === 'practitioner'
                  ? existingAtSelected.entry.name || existingAtSelected.entry.hn || 'มีนัดหมาย'
                  : existingAtSelected.note}
                ) หากบันทึกจะเขียนทับช่องนี้
              </span>
            </div>
          )}

          <hr className="border-slate-100" />

          {/* Patient Inputs */}
          {isPractitioner ? (
            <div className="space-y-3">
              <div className="relative space-y-1">
                <label
                  htmlFor="patient-name"
                  className="block text-xs font-semibold text-slate-700"
                >
                  ชื่อ-นามสกุลผู้รับบริการ
                </label>
                <input
                  id="patient-name"
                  type="text"
                  value={name}
                  placeholder="เช่น นางสมหญิง รักไทย"
                  onFocus={() => setShowSuggestions(true)}
                  onBlur={() => {
                    window.setTimeout(() => setShowSuggestions(false), 150);
                  }}
                  onChange={(e) => {
                    setName(e.target.value);
                    setShowSuggestions(true);
                  }}
                  className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
                />
                {showSuggestions && matchedSuggestions.length > 0 && (
                  <div className="absolute z-10 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-md overflow-hidden">
                    <div className="px-3 py-1.5 text-[11px] font-medium text-slate-500 bg-slate-50 border-b border-slate-100">
                      ประวัติคนไข้เดิมที่จำไว้ (คลิกเพื่อกรอกข้อมูลอัตโนมัติ)
                    </div>
                    {matchedSuggestions.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setName(p.name);
                          if (p.hn) setHn(p.hn);
                          if (p.phone) setPhone(p.phone);
                          if (p.defaultSymptom) setSymptom(p.defaultSymptom);
                          setShowSuggestions(false);
                        }}
                        className="w-full text-left px-3 py-2 text-xs hover:bg-teal-50 flex items-center justify-between gap-2 border-b last:border-b-0 border-slate-100 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <span className="font-medium text-slate-900">
                            {p.name}
                          </span>
                          {p.defaultSymptom && (
                            <span className="ml-2 text-[11px] text-slate-500">
                              ({p.defaultSymptom})
                            </span>
                          )}
                        </div>
                        <span className="text-slate-500 font-mono-num shrink-0">
                          {p.hn ? `HN ${p.hn}` : ''}{' '}
                          {p.phone ? `· ${p.phone}` : ''}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="patient-hn"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    HN
                  </label>
                  <input
                    id="patient-hn"
                    type="text"
                    value={hn}
                    placeholder="เช่น 67-001234"
                    onFocus={() => setShowSuggestions(true)}
                    onBlur={() => {
                      window.setTimeout(() => setShowSuggestions(false), 150);
                    }}
                    onChange={(e) => {
                      setHn(e.target.value);
                      setShowSuggestions(true);
                    }}
                    className="w-full px-3 py-2 text-sm font-mono-num text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="patient-phone"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    เบอร์โทร
                  </label>
                  <input
                    id="patient-phone"
                    type="tel"
                    value={phone}
                    placeholder="เช่น 081-234-5678"
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="patient-symptom"
                  className="block text-xs font-semibold text-slate-700"
                >
                  อาการ / หัตถการที่นัด
                </label>
                <input
                  id="patient-symptom"
                  type="text"
                  value={symptom}
                  placeholder="เช่น ปวดบ่าคอ / นวดไทย + ประคบสมุนไพร"
                  onChange={(e) => setSymptom(e.target.value)}
                  className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              <label
                htmlFor="cabinet-note"
                className="block text-xs font-semibold text-slate-700"
              >
                ข้อความในช่อง ({selectedColObj?.col.label || 'ช่องว่าง'})
              </label>
              <textarea
                id="cabinet-note"
                rows={3}
                value={note}
                placeholder="พิมพ์ชื่อผู้รับบริการหรือรายละเอียดในช่องนี้"
                onChange={(e) => setNote(e.target.value)}
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <div>
            {isEditingExistingCell && onDeleteBooking && selectedColObj && (
              <button
                type="button"
                onClick={() => {
                  const cellKey = `${selectedColObj.pageId}__${slotId}__${selectedColObj.col.id}`;
                  onDeleteBooking(dateIso, cellKey, !isPractitioner);
                  onClose();
                }}
                className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                ลบนัดนี้
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              disabled={!canSubmit}
              onClick={() => handleSubmit(true)}
              className="hidden sm:inline-flex items-center min-h-[38px] px-3.5 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              บันทึกและลงนัดต่อ
            </button>
            <button
              type="button"
              disabled={!canSubmit}
              onClick={() => handleSubmit(false)}
              className="min-h-[38px] px-4 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              บันทึกนัด
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

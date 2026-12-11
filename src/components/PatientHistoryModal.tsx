import React, { useMemo, useState } from 'react';
import {
  CalendarPlus,
  ChevronDown,
  ChevronUp,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import { formatThaiDateFull, resolveSlotInfo } from '../data/defaultSchedule';
import {
  PatientProfile,
  SchedulePageData,
  SchedulesByDate,
} from '../types/schedule';

interface PatientHistoryModalProps {
  open: boolean;
  onClose: () => void;
  patients: PatientProfile[];
  schedulesByDate: SchedulesByDate;
  pages: SchedulePageData[];
  onSavePatient: (profile: Omit<PatientProfile, 'updatedAt'>) => void;
  onDeletePatient: (id: string) => void;
  onBookPatient: (patient: PatientProfile) => void;
}

interface PatientVisitItem {
  dateIso: string;
  timeLabel: string;
  colLabel: string;
  symptom: string;
}

export const PatientHistoryModal: React.FC<PatientHistoryModalProps> = ({
  open,
  onClose,
  patients,
  schedulesByDate,
  pages,
  onSavePatient,
  onDeletePatient,
  onBookPatient,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [formName, setFormName] = useState('');
  const [formHn, setFormHn] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formSymptom, setFormSymptom] = useState('');
  const [formNotes, setFormNotes] = useState('');

  const colLookup = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of pages) {
      for (const c of p.columns) {
        map.set(`${p.id}__${c.id}`, c.label || 'ช่องว่าง');
      }
    }
    return map;
  }, [pages]);

  // Build visit history index keyed by HN and normalized name
  const visitsByPatientId = useMemo(() => {
    const result = new Map<string, PatientVisitItem[]>();
    const sortedDates = Object.keys(schedulesByDate).sort().reverse();

    for (const patient of patients) {
      const pHn = patient.hn.trim().toLowerCase();
      const pName = patient.name.trim().toLowerCase();
      const list: PatientVisitItem[] = [];

      for (const dateIso of sortedDates) {
        const day = schedulesByDate[dateIso];
        if (!day) continue;

        for (const [cellKey, entry] of Object.entries(day.entries)) {
          if (!entry.name && !entry.hn && !entry.phone && !entry.symptom) continue;
          const eHn = entry.hn.trim().toLowerCase();
          const eName = entry.name.trim().toLowerCase();
          const matched =
            (pHn && eHn && pHn === eHn) ||
            (pName && eName && pName === eName);
          if (!matched) continue;

          const [pageId, slotId, colId] = cellKey.split('__');
          const slotInfo = resolveSlotInfo(slotId, entry.durationHours);
          list.push({
            dateIso,
            timeLabel: slotInfo.label,
            colLabel: colLookup.get(`${pageId}__${colId}`) ?? colId,
            symptom: entry.symptom.trim(),
          });
        }
      }

      result.set(patient.id, list);
    }

    return result;
  }, [patients, schedulesByDate, colLookup]);

  const filteredPatients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sorted = [...patients].sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    );
    if (!q) return sorted;
    return sorted.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.hn.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q) ||
        p.defaultSymptom.toLowerCase().includes(q) ||
        (p.notes ?? '').toLowerCase().includes(q)
    );
  }, [patients, searchQuery]);

  if (!open) return null;

  const resetForm = () => {
    setFormName('');
    setFormHn('');
    setFormPhone('');
    setFormSymptom('');
    setFormNotes('');
    setEditingId(null);
    setShowAddForm(false);
  };

  const startEdit = (p: PatientProfile) => {
    setEditingId(p.id);
    setFormName(p.name);
    setFormHn(p.hn);
    setFormPhone(p.phone);
    setFormSymptom(p.defaultSymptom);
    setFormNotes(p.notes ?? '');
    setShowAddForm(true);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() && !formHn.trim()) return;
    onSavePatient({
      id: editingId ?? `pt-${Date.now()}`,
      name: formName.trim(),
      hn: formHn.trim(),
      phone: formPhone.trim(),
      defaultSymptom: formSymptom.trim(),
      notes: formNotes.trim(),
    });
    resetForm();
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="patient-history-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <UserRound className="w-4 h-4 text-teal-700 shrink-0" />
            <div>
              <h2
                id="patient-history-title"
                className="text-base font-semibold text-slate-900"
              >
                ทะเบียนประวัติคนไข้เดิม ({patients.length} ราย)
              </h2>
              <p className="text-xs text-slate-500">
                ระบบจดจำชื่อ HN เบอร์โทร และอาการประจำของคนไข้ให้อัตโนมัติเพื่อเรียกใช้ลงนัดครั้งถัดไป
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

        {/* Search + Add Trigger */}
        <div className="px-5 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อคนไข้, HN, เบอร์โทร หรืออาการประจำ..."
              className="w-full pl-8 pr-3 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              if (showAddForm && !editingId) {
                resetForm();
              } else {
                resetForm();
                setShowAddForm(true);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>เพิ่มประวัติคนไข้</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {showAddForm && (
            <form
              onSubmit={handleSaveForm}
              className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-900">
                  {editingId ? 'แก้ไขข้อมูลคนไข้' : 'เพิ่มประวัติคนไข้ใหม่'}
                </h3>
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  ยกเลิก
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="ชื่อ-นามสกุล *"
                  className="px-2.5 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
                />
                <input
                  type="text"
                  value={formHn}
                  onChange={(e) => setFormHn(e.target.value)}
                  placeholder="HN"
                  className="px-2.5 py-1.5 text-xs font-mono-num text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
                />
                <input
                  type="tel"
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                  placeholder="เบอร์โทร"
                  className="px-2.5 py-1.5 text-xs font-mono-num text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={formSymptom}
                  onChange={(e) => setFormSymptom(e.target.value)}
                  placeholder="อาการ / หัตถการประจำ"
                  className="px-2.5 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
                />
                <input
                  type="text"
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="หมายเหตุเพิ่มเติม (ถ้ามี)"
                  className="px-2.5 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!formName.trim() && !formHn.trim()}
                  className="px-3.5 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-40 rounded-md transition-colors cursor-pointer"
                >
                  {editingId ? 'บันทึกการแก้ไข' : 'บันทึกประวัติคนไข้'}
                </button>
              </div>
            </form>
          )}

          {filteredPatients.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-medium text-slate-700">
                {searchQuery
                  ? 'ไม่พบประวัติคนไข้ที่ตรงกับคำค้นหา'
                  : 'ยังไม่มีประวัติคนไข้ที่บันทึกไว้'}
              </p>
              <p className="text-xs text-slate-500">
                เมื่อลงนัดหรือพิมพ์ชื่อคนไข้ลงในตาราง ระบบจะจดจำประวัติคนไข้ไว้ที่นี่ให้อัตโนมัติ
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
              {filteredPatients.map((patient) => {
                const visits = visitsByPatientId.get(patient.id) ?? [];
                const isExpanded = expandedId === patient.id;

                return (
                  <div key={patient.id} className="bg-white">
                    <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                          <span className="text-sm font-semibold text-slate-950">
                            {patient.name || '(ไม่ระบุชื่อ)'}
                          </span>
                          {patient.hn && (
                            <>
                              <span className="text-slate-300">·</span>
                              <span className="font-mono-num text-slate-700">
                                HN {patient.hn}
                              </span>
                            </>
                          )}
                          {patient.phone && (
                            <>
                              <span className="text-slate-300">·</span>
                              <span className="font-mono-num text-slate-600">
                                โทร {patient.phone}
                              </span>
                            </>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
                          {patient.defaultSymptom && (
                            <span>อาการประจำ: {patient.defaultSymptom}</span>
                          )}
                          {patient.notes && (
                            <>
                              {patient.defaultSymptom && (
                                <span className="text-slate-300">·</span>
                              )}
                              <span className="text-slate-500">
                                หมายเหตุ: {patient.notes}
                              </span>
                            </>
                          )}
                          {visits.length > 0 && (
                            <>
                              {(patient.defaultSymptom || patient.notes) && (
                                <span className="text-slate-300">·</span>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedId(isExpanded ? null : patient.id)
                                }
                                className="inline-flex items-center gap-0.5 text-teal-700 hover:text-teal-900 font-medium cursor-pointer"
                              >
                                <span>ประวัตินัด {visits.length} ครั้ง</span>
                                {isExpanded ? (
                                  <ChevronUp className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onBookPatient(patient);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-900 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <CalendarPlus className="w-3.5 h-3.5" />
                          <span>ลงนัด</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(patient)}
                          title="แก้ไขประวัติ"
                          className="p-1.5 text-slate-400 hover:text-slate-700 rounded transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeletePatient(patient.id)}
                          title="ลบประวัติ"
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {isExpanded && visits.length > 0 && (
                      <div className="px-4 pb-3 pt-1 bg-slate-50/70 border-t border-slate-100 space-y-1">
                        {visits.slice(0, 8).map((v, i) => (
                          <div
                            key={`${v.dateIso}-${v.timeLabel}-${i}`}
                            className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-600"
                          >
                            <span className="font-medium text-slate-800">
                              {formatThaiDateFull(v.dateIso)}
                            </span>
                            <span className="text-slate-300">·</span>
                            <span className="font-mono-num">{v.timeLabel}</span>
                            <span className="text-slate-300">·</span>
                            <span className="text-teal-800">{v.colLabel}</span>
                            {v.symptom && (
                              <>
                                <span className="text-slate-300">·</span>
                                <span>{v.symptom}</span>
                              </>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

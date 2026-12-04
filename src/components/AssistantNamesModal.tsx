import React from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-react';
import { ColumnKind, SchedulePageData } from '../types/schedule';

interface AssistantNamesModalProps {
  open: boolean;
  onClose: () => void;
  pages: SchedulePageData[];
  onUpdateColumnLabel: (
    pageId: 'page1' | 'page2',
    colId: string,
    label: string
  ) => void;
  onUpdateColumnKind: (
    pageId: 'page1' | 'page2',
    colId: string,
    kind: ColumnKind
  ) => void;
  onMoveColumn: (
    pageId: 'page1' | 'page2',
    colId: string,
    direction: 'up' | 'down'
  ) => void;
  onAddColumn: (pageId: 'page1' | 'page2', kind: ColumnKind) => void;
  onRemoveColumn: (pageId: 'page1' | 'page2', colId: string) => void;
}

export const AssistantNamesModal: React.FC<AssistantNamesModalProps> = ({
  open,
  onClose,
  pages,
  onUpdateColumnLabel,
  onUpdateColumnKind,
  onMoveColumn,
  onAddColumn,
  onRemoveColumn,
}) => {
  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="assistant-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[85vh] flex flex-col bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2
              id="assistant-modal-title"
              className="text-base font-semibold text-slate-900"
            >
              แก้ไขรายชื่อผู้ช่วยและช่องตาราง
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              แก้ไขชื่อ จัดลำดับ เพิ่ม หรือลบรายชื่อผู้ช่วยในแผ่นที่ 1 และแผ่นที่ 2 ได้ทันที
            </p>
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

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
          {pages.map((page) => (
            <div key={page.id} className="space-y-3">
              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100">
                <h3 className="text-sm font-semibold text-slate-900">
                  {page.id === 'page1' ? 'แผ่นที่ 1' : 'แผ่นที่ 2'}
                </h3>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onAddColumn(page.id, 'practitioner')}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    ผู้ช่วย
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddColumn(page.id, 'blank')}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    ช่องว่าง
                  </button>
                  {page.id === 'page2' && (
                    <button
                      type="button"
                      onClick={() => onAddColumn(page.id, 'cabinet')}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      ตู้อบ
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                {page.columns.map((col, index) => (
                  <div key={col.id} className="flex items-center gap-1.5">
                    <span className="text-[11px] font-mono-num text-slate-400 w-4 text-right shrink-0">
                      {index + 1}
                    </span>
                    <input
                      type="text"
                      value={col.label}
                      placeholder="เว้นว่าง"
                      onChange={(e) =>
                        onUpdateColumnLabel(page.id, col.id, e.target.value)
                      }
                      className="flex-1 min-w-0 px-2.5 py-1.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
                    />
                    <select
                      value={col.kind}
                      onChange={(e) =>
                        onUpdateColumnKind(
                          page.id,
                          col.id,
                          e.target.value as ColumnKind
                        )
                      }
                      aria-label={`ประเภทช่อง ${col.label || 'ช่องว่าง'}`}
                      className="px-1.5 py-1.5 text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-teal-600 shrink-0"
                    >
                      <option value="practitioner">ผู้ช่วย</option>
                      <option value="blank">ช่องว่าง</option>
                      <option value="cabinet">ตู้อบ</option>
                    </select>
                    <div className="flex items-center shrink-0">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => onMoveColumn(page.id, col.id, 'up')}
                        title="เลื่อนขึ้น"
                        className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 disabled:pointer-events-none rounded transition-colors cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={index === page.columns.length - 1}
                        onClick={() => onMoveColumn(page.id, col.id, 'down')}
                        title="เลื่อนลง"
                        className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 disabled:pointer-events-none rounded transition-colors cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={page.columns.length <= 1}
                        onClick={() => onRemoveColumn(page.id, col.id)}
                        title="ลบคอลัมน์"
                        className="p-1 text-slate-400 hover:text-red-600 disabled:opacity-30 disabled:pointer-events-none rounded transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-4">
          <span className="text-xs text-slate-500">
            บันทึกการเปลี่ยนแปลงอัตโนมัติลงในตาราง
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            เสร็จสิ้น
          </button>
        </div>
      </div>
    </div>
  );
};

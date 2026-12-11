import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Download, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  BorderWeightPreset,
  ColumnKind,
  FontScalePreset,
  LineStylePreset,
  MarginPreset,
  SchedulePageData,
  SessionMode,
  SheetSettings,
  SurfaceTintPreset,
} from '../types/schedule';

interface InspectorPanelProps {
  settings: SheetSettings;
  onChangeSettings: <K extends keyof SheetSettings>(
    key: K,
    value: SheetSettings[K]
  ) => void;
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
  onResetDefaults: () => void;
  onClearEntries: () => void;
  onExportCsv: () => void;
  hasEntries: boolean;
}

type InspectorTab = 'assistants' | 'layout' | 'header';

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  settings,
  onChangeSettings,
  pages,
  onUpdateColumnLabel,
  onUpdateColumnKind,
  onMoveColumn,
  onAddColumn,
  onRemoveColumn,
  onResetDefaults,
  onClearEntries,
  onExportCsv,
  hasEntries,
}) => {
  const [activeTab, setActiveTab] = useState<InspectorTab>('assistants');

  const segmentedBtn = (active: boolean) =>
    `flex-1 px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-teal-700 ${
      active
        ? 'bg-white text-slate-900 shadow-xs'
        : 'text-slate-600 hover:text-slate-900'
    }`;

  return (
    <aside className="no-print w-full lg:w-[276px] xl:w-[284px] h-full shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col">
      {/* Top Pinned Session Switcher + Clean 3-Tab Bar */}
      <div className="p-4 border-b border-slate-200 space-y-3 shrink-0">
        <div className="space-y-1.5">
          <span className="block text-xs font-semibold text-slate-800">
            ประเภทใบนัด
          </span>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'inHours', label: 'ในเวลาราชการ' },
                { id: 'afterHours', label: 'นอกเวลา (3 รอบ)' },
              ] as Array<{ id: SessionMode; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeSettings('sessionMode', opt.id)}
                className={segmentedBtn(settings.sessionMode === opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {settings.sessionMode === 'afterHours' && (
            <p className="text-[11px] text-slate-500">
              รอบ 16.30 – 17.30 · 17.30 – 18.30 · 18.30 – 19.30 น.
            </p>
          )}
        </div>

        {/* Clean 3-tab section selector to prevent sidebar clutter */}
        <div className="grid grid-cols-3 border-b border-slate-200 -mx-4 px-4">
          {(
            [
              { id: 'assistants', label: 'ผู้ช่วย' },
              { id: 'layout', label: 'ตาราง' },
              { id: 'header', label: 'หัวกระดาษ' },
            ] as Array<{ id: InspectorTab; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`pb-2.5 text-xs font-medium text-center border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === tab.id
                  ? 'border-teal-700 text-teal-800 font-semibold'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable Body (Only active tab shown) */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {activeTab === 'assistants' && (
          <div className="space-y-5">
            {pages.map((page) => (
              <section key={page.id} className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-slate-800">
                    {page.id === 'page1' ? 'แผ่นที่ 1' : 'แผ่นที่ 2'}
                  </h3>
                  <div className="flex items-center gap-1">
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

                <div className="space-y-1.5">
                  {page.columns.map((col, idx) => (
                    <div key={col.id} className="flex items-center gap-1">
                      <input
                        type="text"
                        value={col.label}
                        placeholder="เว้นว่าง"
                        onChange={(e) =>
                          onUpdateColumnLabel(page.id, col.id, e.target.value)
                        }
                        className="flex-1 min-w-0 px-2 py-1.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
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
                        className="w-[62px] px-1 py-1.5 text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-teal-600 shrink-0"
                      >
                        <option value="practitioner">ผู้ช่วย</option>
                        <option value="blank">ช่องว่าง</option>
                        <option value="cabinet">ตู้อบ</option>
                      </select>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onMoveColumn(page.id, col.id, 'up')}
                        title="เลื่อนขึ้น"
                        className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-25 disabled:pointer-events-none rounded transition-colors cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === page.columns.length - 1}
                        onClick={() => onMoveColumn(page.id, col.id, 'down')}
                        title="เลื่อนลง"
                        className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-25 disabled:pointer-events-none rounded transition-colors cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={page.columns.length <= 1}
                        onClick={() => onRemoveColumn(page.id, col.id)}
                        title="ลบคอลัมน์"
                        className="p-1 text-slate-400 hover:text-red-600 disabled:opacity-25 disabled:pointer-events-none rounded transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}

        {activeTab === 'layout' && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-600">
                ระยะขอบกระดาษ
              </label>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    { id: 'compact', label: 'กระชับ' },
                    { id: 'standard', label: 'มาตรฐาน' },
                    { id: 'wide', label: 'โปร่ง' },
                  ] as Array<{ id: MarginPreset; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeSettings('marginPreset', opt.id)}
                    className={segmentedBtn(settings.marginPreset === opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-600">
                ความคมชัดเส้นตาราง
              </label>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    { id: 'thin', label: 'บาง' },
                    { id: 'medium', label: 'มาตรฐาน' },
                    { id: 'bold', label: 'คมชัด' },
                  ] as Array<{ id: BorderWeightPreset; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeSettings('borderWeight', opt.id)}
                    className={segmentedBtn(settings.borderWeight === opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-600">
                เส้นบรรทัดกรอกข้อมูล
              </label>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    { id: 'dotted', label: 'จุดไข่ปลา' },
                    { id: 'solid', label: 'เส้นบาง' },
                    { id: 'none', label: 'ไม่แสดง' },
                  ] as Array<{ id: LineStylePreset; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeSettings('lineStyle', opt.id)}
                    className={segmentedBtn(settings.lineStyle === opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-600">
                ขนาดตัวอักษร
              </label>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    { id: 'sm', label: 'เล็ก' },
                    { id: 'md', label: 'มาตรฐาน' },
                    { id: 'lg', label: 'ใหญ่' },
                  ] as Array<{ id: FontScalePreset; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeSettings('fontScale', opt.id)}
                    className={segmentedBtn(settings.fontScale === opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-600">
                สีพื้นหัวตาราง
              </label>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    { id: 'tinted', label: 'แรเงาอ่อน' },
                    { id: 'plain', label: 'ขาวล้วน' },
                  ] as Array<{ id: SurfaceTintPreset; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeSettings('surfaceTint', opt.id)}
                    className={segmentedBtn(settings.surfaceTint === opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <hr className="border-slate-100" />

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-600">
                  ความกว้างช่อง &quot;เวลา&quot;
                </span>
                <span className="font-mono-num text-slate-800">
                  {settings.timeColumnWidthPct.toFixed(1)}%
                </span>
              </div>
              <input
                type="range"
                min={7}
                max={12}
                step={0.5}
                value={settings.timeColumnWidthPct}
                onChange={(e) =>
                  onChangeSettings('timeColumnWidthPct', Number(e.target.value))
                }
                className="w-full accent-teal-700 cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-600">
                  ความกว้างช่อง &quot;ตู้อบ&quot; (แผ่นที่ 2)
                </span>
                <span className="font-mono-num text-slate-800">
                  {settings.cabinetColumnWidthPct.toFixed(1)}%
                </span>
              </div>
              <input
                type="range"
                min={6}
                max={13}
                step={0.5}
                value={settings.cabinetColumnWidthPct}
                onChange={(e) =>
                  onChangeSettings(
                    'cabinetColumnWidthPct',
                    Number(e.target.value)
                  )
                }
                className="w-full accent-teal-700 cursor-pointer"
              />
            </div>

            {settings.sessionMode === 'inHours' && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-600">
                    สัดส่วนแถวพักกลางวัน
                  </span>
                  <span className="font-mono-num text-slate-800">
                    {settings.lunchHeightRatio}%
                  </span>
                </div>
                <input
                  type="range"
                  min={38}
                  max={68}
                  step={2}
                  value={settings.lunchHeightRatio}
                  onChange={(e) =>
                    onChangeSettings('lunchHeightRatio', Number(e.target.value))
                  }
                  className="w-full accent-teal-700 cursor-pointer"
                />
              </div>
            )}

            <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer">
              <span className="text-xs font-medium text-slate-700">
                แสดงเส้นบรรทัดในช่อง &quot;ตู้อบ 1–2&quot;
              </span>
              <input
                type="checkbox"
                checked={settings.showCabinetLines}
                onChange={(e) =>
                  onChangeSettings('showCabinetLines', e.target.checked)
                }
                className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600 accent-teal-700"
              />
            </label>
          </div>
        )}

        {activeTab === 'header' && (
          <div className="space-y-4">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600">
                {settings.sessionMode === 'afterHours'
                  ? 'ชื่อตาราง (นอกเวลาราชการ)'
                  : 'ชื่อตาราง (ในเวลาราชการ)'}
              </label>
              <input
                type="text"
                value={
                  settings.sessionMode === 'afterHours'
                    ? settings.afterHoursTitle
                    : settings.documentTitle
                }
                onChange={(e) =>
                  onChangeSettings(
                    settings.sessionMode === 'afterHours'
                      ? 'afterHoursTitle'
                      : 'documentTitle',
                    e.target.value
                  )
                }
                className="w-full px-2.5 py-1.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600">
                ชื่อโรงพยาบาล / หน่วยงาน
              </label>
              <input
                type="text"
                value={settings.hospitalName}
                onChange={(e) =>
                  onChangeSettings('hospitalName', e.target.value)
                }
                className="w-full px-2.5 py-1.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-600">
                รูปแบบวันที่บนหัวกระดาษ
              </label>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => onChangeSettings('dateMode', 'blank')}
                  className={segmentedBtn(settings.dateMode === 'blank')}
                >
                  เว้นช่องเขียนมือ
                </button>
                <button
                  type="button"
                  onClick={() => onChangeSettings('dateMode', 'custom')}
                  className={segmentedBtn(settings.dateMode === 'custom')}
                >
                  ระบุวันที่
                </button>
              </div>
              {settings.dateMode === 'custom' && (
                <input
                  type="date"
                  value={settings.customDateIso}
                  onChange={(e) =>
                    onChangeSettings('customDateIso', e.target.value)
                  }
                  className="w-full mt-1.5 px-2.5 py-1.5 text-xs font-mono-num text-slate-900 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
                />
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Compact Utility Footer */}
      <div className="p-3.5 border-t border-slate-200 bg-slate-50/70 space-y-2 shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onExportCsv}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-teal-900 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            ส่งออก CSV
          </button>
          <button
            type="button"
            onClick={onResetDefaults}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            คืนค่าเริ่มต้น
          </button>
        </div>
        {hasEntries && (
          <button
            type="button"
            onClick={onClearEntries}
            className="w-full px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            ล้างข้อมูลผู้รับบริการที่พิมพ์ไว้
          </button>
        )}
      </div>
    </aside>
  );
};

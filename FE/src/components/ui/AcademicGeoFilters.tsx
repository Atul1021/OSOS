import { RotateCcw, Search } from 'lucide-react'
import { SelectDropdown } from './SelectDropdown'

export interface FilterSessionOption {
  id: string
  code?: string
  name: string
  startDate?: string
  endDate?: string
  isCurrent?: boolean
}

export interface FilterGeoOption {
  id: string
  name: string
}

export interface FilterCentreOption {
  id: string
  name: string
  udiseCode?: string
  centreCode?: string | null
  districtId?: string
  blockId?: string
}

export interface FilterGradeOption {
  id: string
  code?: string
  name: string
}

export interface FilterSubjectOption {
  id: string
  code?: string
  name: string
}

export interface AcademicGeoFilterValues {
  academicSessionId: string
  stateId: string
  districtId: string
  blockId: string
  schoolId: string
  gradeId: string
  subjectId: string
  status?: string
  search?: string
}

export interface AcademicGeoFilterOptions {
  sessions?: FilterSessionOption[]
  states?: FilterGeoOption[]
  districts?: FilterGeoOption[]
  blocks?: FilterGeoOption[]
  centres?: FilterCentreOption[]
  grades?: FilterGradeOption[]
  subjects?: FilterSubjectOption[]
  statusOptions?: Array<{ value: string; label: string }>
}

interface AcademicGeoFiltersProps {
  values: AcademicGeoFilterValues
  options: AcademicGeoFilterOptions
  onChange: (next: AcademicGeoFilterValues) => void
  onReset?: () => void
  showSession?: boolean
  showState?: boolean
  showDistrict?: boolean
  showBlock?: boolean
  showCentre?: boolean
  showClass?: boolean
  showSubject?: boolean
  showStatus?: boolean
  showSearch?: boolean
  allowAllSession?: boolean
  allowAllCentre?: boolean
  allowAllClass?: boolean
  allowAllSubject?: boolean
  labels?: Partial<{
    session: string
    state: string
    district: string
    block: string
    centre: string
    classLabel: string
    subject: string
    status: string
    search: string
  }>
  searchPlaceholder?: string
}

/**
 * Centralized Academic + Geographic cascading filter bar reusable across modules
 * (Manual Attendance, BSE Mapping, Virtual Classroom, Reports, etc.).
 */
export function AcademicGeoFilters({
  values,
  options,
  onChange,
  onReset,
  showSession = true,
  showState = true,
  showDistrict = true,
  showBlock = true,
  showCentre = true,
  showClass = false,
  showSubject = false,
  showStatus = false,
  showSearch = false,
  allowAllSession = false,
  allowAllCentre = true,
  allowAllClass = true,
  allowAllSubject = true,
  labels,
  searchPlaceholder = 'Search...',
}: AcademicGeoFiltersProps) {
  const activeCount = [
    showSession,
    showState,
    showDistrict,
    showBlock,
    showCentre,
    showClass,
    showSubject,
    showStatus,
    showSearch,
  ].filter(Boolean).length

  const gridColsCls =
    activeCount >= 7
      ? 'lg:grid-cols-7'
      : activeCount === 6
        ? 'lg:grid-cols-6'
        : activeCount === 5
          ? 'lg:grid-cols-5'
          : 'lg:grid-cols-4'

  const sessionOpts = [
    ...(allowAllSession ? [{ value: '', label: 'All Sessions' }] : []),
    ...(options.sessions ?? []).map((s) => ({
      value: s.id,
      label: s.name.replace(/^Academic Session\s*/i, ''),
    })),
  ]

  const stateOpts = [
    { value: '', label: 'All States' },
    ...(options.states ?? []).map((s) => ({ value: s.id, label: s.name })),
  ]

  const districtOpts = [
    { value: '', label: 'All Districts' },
    ...(options.districts ?? []).map((d) => ({ value: d.id, label: d.name })),
  ]

  const blockOpts = [
    { value: '', label: 'All Blocks' },
    ...(options.blocks ?? []).map((b) => ({ value: b.id, label: b.name })),
  ]

  const centreOpts = [
    { value: '', label: allowAllCentre ? 'All Centres' : 'Select Centre' },
    ...(options.centres ?? []).map((c) => ({ value: c.id, label: c.name })),
  ]

  const gradeOpts = [
    ...(allowAllClass ? [{ value: '', label: 'All Classes' }] : []),
    ...(options.grades ?? []).map((g) => ({ value: g.id, label: g.name })),
  ]

  const subjectOpts = [
    ...(allowAllSubject ? [{ value: '', label: 'All Subjects' }] : []),
    ...(options.subjects ?? []).map((s) => ({ value: s.id, label: s.name })),
  ]

  return (
    <div>
      <div className={`grid grid-cols-2 items-end gap-2 md:grid-cols-4 ${gridColsCls}`}>
        {showSession && (
          <div>
            <label className="mb-1 block truncate text-[11px] font-semibold text-slate-600">
              {labels?.session ?? 'Academic Session'}
            </label>
            <SelectDropdown
              size="sm"
              value={values.academicSessionId}
              onChange={(v) => onChange({ ...values, academicSessionId: v })}
              options={sessionOpts}
            />
          </div>
        )}

        {showState && (
          <div>
            <label className="mb-1 block truncate text-[11px] font-semibold text-slate-600">
              {labels?.state ?? 'State'}
            </label>
            <SelectDropdown
              size="sm"
              value={values.stateId}
              onChange={(v) =>
                onChange({
                  ...values,
                  stateId: v,
                  districtId: '',
                  blockId: '',
                  schoolId: '',
                })
              }
              options={stateOpts}
            />
          </div>
        )}

        {showDistrict && (
          <div>
            <label className="mb-1 block truncate text-[11px] font-semibold text-slate-600">
              {labels?.district ?? 'District'}
            </label>
            <SelectDropdown
              size="sm"
              value={values.districtId}
              onChange={(v) =>
                onChange({
                  ...values,
                  districtId: v,
                  blockId: '',
                  schoolId: '',
                })
              }
              options={districtOpts}
            />
          </div>
        )}

        {showBlock && (
          <div>
            <label className="mb-1 block truncate text-[11px] font-semibold text-slate-600">
              {labels?.block ?? 'Block'}
            </label>
            <SelectDropdown
              size="sm"
              value={values.blockId}
              onChange={(v) =>
                onChange({
                  ...values,
                  blockId: v,
                  schoolId: '',
                })
              }
              options={blockOpts}
            />
          </div>
        )}

        {showCentre && (
          <div>
            <label className="mb-1 block truncate text-[11px] font-semibold text-slate-600">
              {labels?.centre ?? 'Study Centre'}
            </label>
            <SelectDropdown
              size="sm"
              value={values.schoolId}
              onChange={(v) => onChange({ ...values, schoolId: v })}
              options={centreOpts}
            />
          </div>
        )}

        {showClass && (
          <div>
            <label className="mb-1 block truncate text-[11px] font-semibold text-slate-600">
              {labels?.classLabel ?? 'Class'}
            </label>
            <SelectDropdown
              size="sm"
              value={values.gradeId}
              onChange={(v) => onChange({ ...values, gradeId: v })}
              options={gradeOpts}
            />
          </div>
        )}

        {showSubject && (
          <div>
            <label className="mb-1 block truncate text-[11px] font-semibold text-slate-600">
              {labels?.subject ?? 'Subject'}
            </label>
            <SelectDropdown
              size="sm"
              value={values.subjectId}
              onChange={(v) => onChange({ ...values, subjectId: v })}
              options={subjectOpts}
            />
          </div>
        )}

        {showStatus && options.statusOptions && (
          <div>
            <label className="mb-1 block truncate text-[11px] font-semibold text-slate-600">
              {labels?.status ?? 'Status'}
            </label>
            <SelectDropdown
              size="sm"
              value={values.status ?? ''}
              onChange={(v) => onChange({ ...values, status: v })}
              options={options.statusOptions}
            />
          </div>
        )}

        {showSearch && (
          <div>
            <label className="mb-1 block truncate text-[11px] font-semibold text-slate-600">
              {labels?.search ?? 'Search'}
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={values.search ?? ''}
                onChange={(e) => onChange({ ...values, search: e.target.value })}
                placeholder={searchPlaceholder}
                className="h-[34px] w-full rounded-xl border border-slate-200 bg-white pr-2.5 pl-8 text-xs text-slate-800 outline-none focus:border-[#0B7A75]"
              />
            </div>
          </div>
        )}
      </div>

      {onReset && (
        <div className="mt-2 flex justify-end">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800"
          >
            <RotateCcw className="h-3 w-3" />
            Reset Filters
          </button>
        </div>
      )}
    </div>
  )
}

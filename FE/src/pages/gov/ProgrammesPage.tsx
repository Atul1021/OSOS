import { useUiCopy } from '../../i18n/useUiCopy'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Compass,
  FileBarChart2,
  MapPin,
  Plus,
  School,
  Target,
} from 'lucide-react'
import { DrawerPanel, ProgressBar, SimulatedBanner, StatusBadge, TabBar, UiCard } from '../../components/ui/primitives'
import { useAppStore } from '../../store/useAppStore'
import { useGovStore } from '../../store/useGovStore'
import type { ProgrammeRecord } from '../../types/gov'

type ProgTab = 'overview' | 'coverage' | 'milestones' | 'readiness' | 'issues' | 'interventions' | 'reports'

export function ProgrammesPage() {
  const { ui, displayCopy } = useUiCopy()
  const navigate = useNavigate()
  const programmes = useGovStore((s) => s.programmes)
  const schools = useGovStore((s) => s.schools)
  const nodes = useGovStore((s) => s.hierarchyNodes)
  const masters = useGovStore((s) => s.masters)
  const addProgramme = useGovStore((s) => s.addProgramme)
  const updateMilestone = useGovStore((s) => s.updateProgrammeMilestone)
  const addIssue = useGovStore((s) => s.addProgrammeIssue)
  const resolveIssue = useGovStore((s) => s.resolveProgrammeIssue)
  const notify = useAppStore((s) => s.notify)

  const [selectedId, setSelectedId] = useState(programmes[0]?.id ?? '')
  const [activeTab, setActiveTab] = useState<ProgTab>('overview')
  const [createOpen, setCreateOpen] = useState(false)

  // New programme form state
  const [newName, setNewName] = useState('')
  const [newCode, setNewCode] = useState('PRG-2026-NEW')
  const [newCategory, setNewCategory] = useState('Foundational Literacy & Numeracy (FLN)')
  const [newDistricts, setNewDistricts] = useState<string[]>(['dist-01'])
  const [newSchools, setNewSchools] = useState<string[]>(['sch-01', 'sch-02'])
  const [newObjective, setNewObjective] = useState('')
  const [newIssueTitle, setNewIssueTitle] = useState('')

  const prog = useMemo(
    () => programmes.find((p) => p.id === selectedId) ?? programmes[0],
    [programmes, selectedId],
  )

  const programmeCategories = masters.filter((m) => m.category === 'programme' && m.status === 'Active')
  const districts = nodes.filter((n) => n.level === 'district')
  const enrolledSchools = schools.filter((s) => prog?.schoolIds.includes(s.id))

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newName.trim()) return
    const created: Omit<ProgrammeRecord, 'id'> = {
      code: newCode,
      name: newName.trim(),
      category: newCategory,
      academicSession: '2024–25',
      status: 'Active',
      ownerRole: 'State Nodal Officer',
      districtIds: newDistricts,
      blockIds: [],
      schoolIds: newSchools,
      targetGroups: ['Grades 1–5 Priority Cohort'],
      academicObjectives: [newObjective || 'Improve foundational competency mastery by +15%'],
      implementationPct: 15,
      readinessPct: 80,
      milestones: [
        {
          id: `ms-${Date.now()}`,
          title: 'School readiness & baseline orientation',
          targetDate: '2026-12-20',
          completionPct: 25,
          status: 'In Progress',
        },
      ],
      issues: [],
      interventions: [],
    }
    addProgramme(created)
    notify(ui('ui.programme-value1-created', { value1: newName }))
    setNewName('')
    setCreateOpen(false)
  }

  return (
    <div className="space-y-4">
      <SimulatedBanner label={ui('ui.government-programme-lifecycle-configuration-geographic-coverage-milestones-issues-interventions')} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-[Manrope] text-lg font-bold text-[#173f4a]">
            {ui('ui.active-education-programmes')}{displayCopy(programmes.length)})
          </h2>
          <p className="text-xs text-[#698487]">
            {ui('ui.select-any-programme-to-manage-coverage-school-readiness-milestones')}
          </p>
        </div>
        <button type="button" className="button-primary" onClick={() => setCreateOpen(true)}>
          <Plus size={14} /> {' '}{ui('ui.create-programme')}
        </button>
      </div>

      {/* Programme Listing Cards */}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
        {programmes.map((p) => {
          const isSelected = p.id === prog?.id
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedId(p.id)}
              className={`rounded-xl border p-3.5 text-left transition ${
                isSelected
                  ? 'border-[#087ea4] bg-[#f2faf7] shadow-xs'
                  : 'border-[#e7eeec] bg-white hover:border-[#9ed5c5]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-bold text-[#087ea4]">{p.code}</span>
                <StatusBadge status={p.status} />
              </div>
              <div className="mt-2 font-[Manrope] text-xs font-bold text-[#173f4a]">{displayCopy(p.name)}</div>
              <div className="mt-2 text-[11px] text-[#6d8588]">
                {displayCopy(p.schoolIds.length)} {' '}{ui('ui.schools-2')}{' '} {displayCopy(p.districtIds.length)} {' '}{ui('ui.districts')}
              </div>
              <div className="mt-2.5">
                <div className="mb-1 flex justify-between text-[10px] font-semibold text-[#47686b]">
                  <span>{ui('ui.implementation')}</span>
                  <span>{displayCopy(p.implementationPct)}%</span>
                </div>
                <ProgressBar value={p.implementationPct} />
              </div>
            </button>
          )
        })}
      </div>

      {/* Selected Programme Detail Workspace */}
      {prog && (
        <UiCard className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#edf2ef] pb-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-[#eaf7f3] px-2 py-0.5 font-mono text-[10px] font-bold text-[#087e85]">
                  {prog.code}
                </span>
                <StatusBadge status={prog.status} />
                <span className="text-xs text-[#738d90]">{ui('ui.owner')}{' '} {displayCopy(prog.ownerRole)}</span>
              </div>
              <h3 className="mt-1 font-[Manrope] text-lg font-bold text-[#173f4a]">{displayCopy(prog.name)}</h3>
            </div>
            <button
              type="button"
              className="button-outline"
              onClick={() => navigate('/app/department/mis-reports')}
            >
              <FileBarChart2 size={14} /> {' '}{ui('ui.open-programme-mis-report')}
            </button>
          </div>

          <TabBar<ProgTab>
            active={activeTab}
            onChange={setActiveTab}
            tabs={[
              { id: 'overview', label: 'Config & Objectives' },
              { id: 'coverage', label: 'Geo & Schools', count: enrolledSchools.length },
              { id: 'milestones', label: 'Milestones', count: prog.milestones.length },
              { id: 'readiness', label: 'School Readiness' },
              { id: 'issues', label: 'Operational Issues', count: prog.issues.length },
              { id: 'interventions', label: 'Interventions', count: prog.interventions.length },
              { id: 'reports', label: 'Programme Reports' },
            ]}
          />

          {activeTab === 'overview' && (
            <div className="grid gap-4 md:grid-cols-2 text-xs">
              <div className="rounded-xl border border-[#ebf1ef] p-3.5">
                <div className="text-[10px] font-bold tracking-wider text-[#7d9597] uppercase">
                  {ui('ui.programme-configuration')}
                </div>
                <div className="mt-2 space-y-1.5 text-[#35595e]">
                  <div>
                    <b>{ui('ui.category')}</b> {displayCopy(prog.category)}
                  </div>
                  <div>
                    <b>{ui('ui.academic-session')}</b> {displayCopy(prog.academicSession)}
                  </div>
                  <div>
                    <b>{ui('ui.target-student-groups')}</b> {prog.targetGroups.join(', ')}
                  </div>
                  <div>
                    <b>{ui('ui.implementation-progress')}</b> {displayCopy(prog.implementationPct)}%
                  </div>
                </div>
              </div>
              <div className="rounded-xl border border-[#ebf1ef] p-3.5">
                <div className="text-[10px] font-bold tracking-wider text-[#7d9597] uppercase">
                  {ui('ui.academic-objectives')}
                </div>
                <ul className="mt-2 space-y-1.5 text-[#35595e]">
                  {prog.academicObjectives.map((obj) => (
                    <li key={obj} className="flex items-start gap-2">
                      <Target size={13} className="mt-0.5 shrink-0 text-[#087ea4]" />
                      <span>{displayCopy(obj)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'coverage' && (
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap gap-2">
                {prog.districtIds.map((dId) => {
                  const d = nodes.find((n) => n.id === dId)
                  return (
                    <span
                      key={dId}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6ece5] bg-[#f3fbf8] px-3 py-1.5 font-semibold text-[#087e85]"
                    >
                      <MapPin size={13} /> {d?.name ?? dId}
                    </span>
                  )
                })}
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {enrolledSchools.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-xl border border-[#e8efec] p-3"
                  >
                    <div>
                      <div className="font-bold text-[#173f4a]">{displayCopy(s.name)}</div>
                      <div className="text-[11px] text-[#758f91]">
                        {ui('ui.udise')}{' '} {s.udiseCode} · {displayCopy(s.studentStrength)} {' '}{ui('ui.learners-2')}
                      </div>
                    </div>
                    <StatusBadge status={s.readinessStatus} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'milestones' && (
            <div className="space-y-2.5 text-xs">
              {prog.milestones.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e7efec] p-3"
                >
                  <div className="min-w-[220px] flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#173f4a]">{displayCopy(m.title)}</span>
                      <StatusBadge status={m.status} />
                    </div>
                    <div className="mt-1 text-[11px] text-[#748e91]">{ui('ui.target-date')}{' '} {displayCopy(m.targetDate)}</div>
                    <div className="mt-2 max-w-md">
                      <ProgressBar value={m.completionPct} />
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#087ea4]">{displayCopy(m.completionPct)}%</span>
                    <button
                      type="button"
                      className="button-quiet"
                      onClick={() => {
                        const next = Math.min(100, m.completionPct + 25)
                        updateMilestone(prog.id, m.id, next)
                        notify(ui('ui.milestone-updated-to-value1', { value1: next }))
                      }}
                    >
                      {ui('ui.25-progress')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'readiness' && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
              {enrolledSchools.map((s) => (
                <div key={s.id} className="rounded-xl border border-[#e7efec] p-3">
                  <div className="flex items-center justify-between">
                    <School size={15} className="text-[#087ea4]" />
                    <StatusBadge status={s.readinessStatus} />
                  </div>
                  <div className="mt-2 font-bold text-[#173f4a]">{displayCopy(s.name)}</div>
                  <div className="mt-1 text-[11px] text-[#738d90]">
                    {ui('ui.power')}{' '} {displayCopy(s.electricityAvailable)} {' '}{ui('ui.net')}{' '} {displayCopy(s.internetAvailable)}
                  </div>
                  <div className="mt-2 flex items-center justify-between font-semibold">
                    <span>{ui('ui.readiness-score')}</span>
                    <span className="text-[#087ea4]">{displayCopy(s.readinessScore)}%</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'issues' && (
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap gap-2">
                <input
                  value={newIssueTitle}
                  onChange={(e) => setNewIssueTitle(e.target.value)}
                  placeholder={ui('ui.log-new-operational-issue-for-this-programme')}
                  className="h-9 flex-1 rounded-lg border border-[#dce8e4] px-3"
                />
                <button
                  type="button"
                  className="button-primary"
                  onClick={() => {
                    if (!newIssueTitle.trim()) return
                    addIssue(prog.id, {
                      title: newIssueTitle.trim(),
                      severity: 'Medium',
                      locationLabel: 'Block Coordination Unit',
                      status: 'Open',
                      owner: 'Block Nodal Officer',
                    })
                    setNewIssueTitle('')
                    notify(ui('ui.operational-issue-logged'))
                  }}
                >
                  {ui('ui.log-issue')}
                </button>
              </div>
              {prog.issues.map((iss) => (
                <div
                  key={iss.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e7efec] p-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <AlertCircle size={14} className="text-[#d68f38]" />
                      <b className="text-[#173f4a]">{displayCopy(iss.title)}</b>
                      <StatusBadge status={iss.severity} />
                      <StatusBadge status={iss.status} />
                    </div>
                    <div className="mt-1 text-[11px] text-[#738d90]">
                      {displayCopy(iss.locationLabel)} {' '}{ui('ui.owner-2')}{' '} {displayCopy(iss.owner)} {' '}{ui('ui.reported')}{' '} {displayCopy(iss.reportedAt)}
                    </div>
                  </div>
                  {iss.status !== 'Resolved' && (
                    <button
                      type="button"
                      className="button-quiet"
                      onClick={() => {
                        resolveIssue(prog.id, iss.id)
                        notify(ui('ui.issue-marked-resolved'))
                      }}
                    >
                      <CheckCircle2 size={13} className="inline" /> {' '}{ui('ui.resolve')}
                    </button>
                  )}
                </div>
              ))}
              {!prog.issues.length && (
                <div className="rounded-xl border border-[#edf2ef] p-4 text-center text-[#7c9496]">
                  {ui('ui.no-operational-issues-reported-for-this-programme')}
                </div>
              )}
            </div>
          )}

          {activeTab === 'interventions' && (
            <div className="grid gap-3 md:grid-cols-2 text-xs">
              {prog.interventions.map((intv) => (
                <div key={intv.id} className="rounded-xl border border-[#e7efec] p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#173f4a]">{displayCopy(intv.title)}</span>
                    <StatusBadge status={intv.status} />
                  </div>
                  <div className="mt-1 text-[11px] text-[#6d8588]">
                    {ui('ui.target-competency')}{' '} {displayCopy(intv.targetCompetency)}
                  </div>
                  <div className="mt-2 flex justify-between text-[11px] font-semibold">
                    <span>
                      {displayCopy(intv.schoolsCount)} {' '}{ui('ui.schools-2')}{' '} {displayCopy(intv.learnersTargeted)} {' '}{ui('ui.learners-2')}
                    </span>
                    <span className="text-[#087ea4]">{displayCopy(intv.effectivenessPct)}{ui('ui.effectiveness')}</span>
                  </div>
                  <div className="mt-1.5">
                    <ProgressBar value={intv.effectivenessPct} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'reports' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e5efec] bg-[#f7fbf9] p-4 text-xs">
              <div>
                <div className="font-bold text-[#173f4a]">{ui('ui.programme-implementation-impact-reports')}</div>
                <p className="mt-0.5 text-[#698487]">
                  {ui('ui.generate-a4-printable-previews-pdf-summaries-and-csv-exports')}
                </p>
              </div>
              <button
                type="button"
                className="button-primary"
                onClick={() => navigate('/app/department/mis-reports')}
              >
                {ui('ui.open-mis-report-center')}{' '} <ArrowRight size={14} />
              </button>
            </div>
          )}
        </UiCard>
      )}

      {/* Create Programme Drawer */}
      <AnimatePresence>
        {createOpen && (
          <DrawerPanel
            title={ui('ui.create-government-programme')}
            subtitle={ui('ui.programme-configuration-2')}
            wide
            onClose={() => setCreateOpen(false)}
          >
            <form onSubmit={handleCreate} className="space-y-3 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 font-semibold text-[#3f5f63]">
                  {ui('ui.programme-code')}
                  <input
                    required
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value)}
                    className="h-9 rounded-lg border border-[#dce8e4] px-2.5 font-mono"
                  />
                </label>
                <label className="grid gap-1 font-semibold text-[#3f5f63]">
                  {ui('ui.programme-category-from-masters')}
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="h-9 rounded-lg border border-[#dce8e4] px-2.5"
                  >
                    {programmeCategories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {displayCopy(c.name)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="grid gap-1 font-semibold text-[#3f5f63]">
                {ui('ui.programme-title')}
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={ui('ui.e-g-district-numeracy-catch-up-mission')}
                  className="h-9 rounded-lg border border-[#dce8e4] px-2.5"
                />
              </label>

              <label className="grid gap-1 font-semibold text-[#3f5f63]">
                {ui('ui.primary-academic-objective')}
                <input
                  value={newObjective}
                  onChange={(e) => setNewObjective(e.target.value)}
                  placeholder={ui('ui.e-g-achieve-80-foundational-mastery-across-grades-3')}
                  className="h-9 rounded-lg border border-[#dce8e4] px-2.5"
                />
              </label>

              <div>
                <div className="mb-1 font-semibold text-[#3f5f63]">{ui('ui.geographic-coverage-districts')}</div>
                <div className="flex flex-wrap gap-2">
                  {districts.map((d) => {
                    const checked = newDistricts.includes(d.id)
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() =>
                          setNewDistricts((prev) =>
                            checked ? prev.filter((x) => x !== d.id) : [...prev, d.id],
                          )
                        }
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                          checked ? 'border-[#087ea4] bg-[#eaf7f2] text-[#087ea4]' : 'border-[#dce8e4]'
                        }`}
                      >
                        {displayCopy(d.name)}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div>
                <div className="mb-1 font-semibold text-[#3f5f63]">{ui('ui.school-selection')}{displayCopy(newSchools.length)} {' '}{ui('ui.selected')}</div>
                <div className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-[#e3ece9] p-2">
                  {schools.map((s) => {
                    const checked = newSchools.includes(s.id)
                    return (
                      <label key={s.id} className="flex items-center gap-2 rounded p-1 hover:bg-[#f6fbf9]">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setNewSchools((prev) =>
                              checked ? prev.filter((x) => x !== s.id) : [...prev, s.id],
                            )
                          }
                        />
                        <span>
                          {displayCopy(s.name)} ({s.udiseCode})
                        </span>
                      </label>
                    )
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-[#ebf1ef] pt-3">
                <button type="button" className="button-quiet" onClick={() => setCreateOpen(false)}>
                  {ui('masters.cancel')}
                </button>
                <button type="submit" className="button-primary">
                  <Compass size={14} /> {' '}{ui('ui.launch-programme')}
                </button>
              </div>
            </form>
          </DrawerPanel>
        )}
      </AnimatePresence>
    </div>
  )
}

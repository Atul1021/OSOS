import { useUiCopy } from '../../i18n/useUiCopy'
import { useMemo, useState, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  Check,
  CheckSquare,
  ClipboardCheck,
  FileCheck2,
  Headphones,
  Laptop,
  MapPin,
  Megaphone,
  MessageSquareWarning,
  Plus,
  Search,
  ShieldCheck,
  UploadCloud,
  UserCheck,
} from 'lucide-react'
import { ProgressBar, SimulatedBanner, StatusBadge, UiCard } from '../../components/ui/primitives'
import { useAppStore } from '../../store/useAppStore'
import { useGovStore } from '../../store/useGovStore'
import { portalFetch } from '../../services/portalClient'
import type { DeviceRecord } from '../../types/gov'

export type OpsSection =
  | 'training'
  | 'devices'
  | 'readiness'
  | 'monitoring'
  | 'grievances'
  | 'helpdesk'
  | 'circulars'
  | 'approvals'
  | 'quality'
  | 'import'
  | 'audit'

const OPS_TABS: { id: OpsSection; label: string; slug: string; icon: typeof UserCheck }[] = [
  { id: 'readiness', label: 'School Readiness', slug: 'school-readiness', icon: ClipboardCheck },
  { id: 'training', label: 'Teacher Training', slug: 'teacher-training', icon: UserCheck },
  { id: 'devices', label: 'Device Management', slug: 'device-management', icon: Laptop },
  { id: 'monitoring', label: 'Field Monitoring', slug: 'field-monitoring', icon: MapPin },
  { id: 'grievances', label: 'Grievances', slug: 'grievance-management', icon: MessageSquareWarning },
  { id: 'helpdesk', label: 'Helpdesk', slug: 'helpdesk', icon: Headphones },
  { id: 'circulars', label: 'Circulars', slug: 'circular-management', icon: Megaphone },
  { id: 'approvals', label: 'Approvals', slug: 'approval-workflows', icon: CheckSquare },
  { id: 'quality', label: 'Data Quality', slug: 'data-quality', icon: FileCheck2 },
  { id: 'import', label: 'Bulk Import', slug: 'bulk-data-import', icon: UploadCloud },
  { id: 'audit', label: 'Audit Trails', slug: 'audit-trails', icon: ShieldCheck },
]

export function OperationsPage({ initialSection }: { initialSection: OpsSection }) {
  const { ui, displayCopy } = useUiCopy()
  const location = useLocation()
  const navigate = useNavigate()
  const notify = useAppStore((s) => s.notify)

  const schools = useGovStore((s) => s.schools)
  const trainings = useGovStore((s) => s.trainings)
  const addTrainingBatch = useGovStore((s) => s.addTrainingBatch)
  const incrementTraining = useGovStore((s) => s.incrementTrainingCompletion)
  const devices = useGovStore((s) => s.devices)
  const addDevice = useGovStore((s) => s.addDevice)
  const updateDeviceStatus = useGovStore((s) => s.updateDeviceStatus)
  const readiness = useGovStore((s) => s.readinessAssessments)
  const submitReadiness = useGovStore((s) => s.submitReadinessAssessment)
  const visits = useGovStore((s) => s.fieldVisits)
  const addVisit = useGovStore((s) => s.addFieldVisit)
  const grievances = useGovStore((s) => s.grievances)
  const addGrievance = useGovStore((s) => s.addGrievance)
  const advanceGrievance = useGovStore((s) => s.advanceGrievanceStatus)
  const tickets = useGovStore((s) => s.tickets)
  const addTicket = useGovStore((s) => s.addHelpdeskTicket)
  const resolveTicket = useGovStore((s) => s.resolveHelpdeskTicket)
  const circulars = useGovStore((s) => s.circulars)
  const publishCircular = useGovStore((s) => s.publishCircular)
  const approvals = useGovStore((s) => s.approvals)
  const actOnApproval = useGovStore((s) => s.actOnApproval)
  const dqIssues = useGovStore((s) => s.dqIssues)
  const resolveDq = useGovStore((s) => s.resolveDqIssue)
  const importJobs = useGovStore((s) => s.importJobs)
  const commitBulkImport = useGovStore((s) => s.commitBulkImport)
  const auditTrail = useGovStore((s) => s.auditTrail)

  const currentTab = useMemo(() => {
    const matched = OPS_TABS.find((t) => location.pathname.endsWith(`/${t.slug}`))
    return matched?.id ?? initialSection
  }, [location.pathname, initialSection])

  const switchSection = (tab: (typeof OPS_TABS)[number]) => {
    const base = location.pathname.split('/').slice(0, 3).join('/') || '/app/department'
    navigate(`${base}/${tab.slug}`)
  }

  // Local interactive states for operational forms
  const [trainingTitle, setTrainingTitle] = useState('')
  const [deviceTag, setDeviceTag] = useState('LIQ-TAB-0991')
  const [deviceSchoolId, setDeviceSchoolId] = useState(schools[0]?.id ?? 'sch-01')
  const [readinessSchoolId, setReadinessSchoolId] = useState(schools[5]?.id ?? 'sch-06')
  const [pillars, setPillars] = useState({
    power: 75,
    connectivity: 70,
    devices: 80,
    teacherOrientation: 85,
    classroomSpace: 82,
    baselinePrep: 78,
  })
  const [visitPurpose, setVisitPurpose] = useState('')
  const [grievanceSubject, setGrievanceSubject] = useState('')
  const [ticketTitle, setTicketTitle] = useState('')
  const [circularTitle, setCircularTitle] = useState('')
  const [auditSearch, setAuditSearch] = useState('')
  const [importCsv, setImportCsv] = useState(
    'udiseCode,name,districtId,blockId,clusterId,principalName,studentStrength,teacherStrength\n33150100951,Govt High School Lalgudi,dist-01,blk-01,clu-01,R. Karpagam,360,16',
  )

  return (
    <div className="space-y-4">
      <SimulatedBanner label={ui('ui.government-operational-workflows-connected-directly-to-school-registry-approvals')} />

      {/* Operational Module Switcher */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#e7eeec] bg-white p-2">
        {OPS_TABS.map((tab) => {
          const active = tab.id === currentTab
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchSection(tab)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                active ? 'bg-[#087ea4] text-white' : 'bg-[#f6faf9] text-[#537073] hover:bg-[#eaf5f2]'
              }`}
            >
              <tab.icon size={13} />
              {displayCopy(tab.label)}
            </button>
          )
        })}
      </div>

      {/* 1. School Readiness Assessment */}
      {currentTab === 'readiness' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <UiCard className="space-y-3 text-xs">
            <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">
              {ui('ui.6-pillar-school-readiness-assessment')}
            </h3>
            <label className="grid gap-1 font-semibold text-[#3f5f63]">
              {ui('ui.target-school')}
              <select
                value={readinessSchoolId}
                onChange={(e) => setReadinessSchoolId(e.target.value)}
                className="h-9 rounded-lg border border-[#dce8e4] px-2.5"
              >
                {schools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {displayCopy(s.name)} ({displayCopy(s.readinessScore)}%)
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              {Object.entries(pillars).map(([key, val]) => (
                <label key={key} className="grid gap-1 font-semibold text-[#3f5f63] capitalize">
                  {key.replace(/([A-Z])/g, ' $1')}: {displayCopy(val)}%
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={val}
                    onChange={(e) => setPillars((p) => ({ ...p, [key]: Number(e.target.value) }))}
                  />
                </label>
              ))}
            </div>
            <button
              type="button"
              className="button-primary"
              onClick={() => {
                const target = schools.find((s) => s.id === readinessSchoolId)
                if (!target) return
                submitReadiness({
                  schoolId: target.id,
                  schoolName: target.name,
                  assessorName: 'Field / Cluster Officer',
                  pillars,
                  approvalStatus: 'Pending Review',
                  remarks: 'Submitted via 6-pillar operational readiness assessment.',
                })
                notify(ui('ui.updated-readiness-score-for-value1', { value1: target.name }))
              }}
            >
              <Check size={14} /> {' '}{ui('ui.submit-update-school-score')}
            </button>
          </UiCard>

          <UiCard className="space-y-2.5 text-xs">
            <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">{ui('ui.recent-readiness-assessments')}</h3>
            {readiness.map((r) => (
              <div key={r.id} className="rounded-xl border border-[#e7efec] p-3">
                <div className="flex items-center justify-between">
                  <b className="text-[#173f4a]">{displayCopy(r.schoolName)}</b>
                  <StatusBadge status={r.resultStatus} />
                </div>
                <div className="mt-1 text-[11px] text-[#738d90]">
                  {ui('ui.score')}{' '} <b>{displayCopy(r.totalScore)}%</b> · {displayCopy(r.approvalStatus)} · {displayCopy(r.assessedDate)}
                </div>
                <p className="mt-1 text-[#537073]">{displayCopy(r.remarks)}</p>
              </div>
            ))}
          </UiCard>
        </div>
      )}

      {/* 2. Teacher Training */}
      {currentTab === 'training' && (
        <div className="space-y-4 text-xs">
          <UiCard className="flex flex-wrap items-center gap-2">
            <input
              value={trainingTitle}
              onChange={(e) => setTrainingTitle(e.target.value)}
              placeholder={ui('ui.new-diet-block-training-batch-title')}
              className="h-9 flex-1 rounded-lg border border-[#dce8e4] px-3"
            />
            <button
              type="button"
              className="button-primary"
              onClick={() => {
                if (!trainingTitle.trim()) return
                addTrainingBatch({
                  code: `TRN-${Math.floor(200 + Math.random() * 700)}`,
                  title: trainingTitle.trim(),
                  competencyFocus: 'Fractions & PAL Orchestration',
                  districtName: 'Kaveri Delta District',
                  trainerName: 'Teacher Trainer',
                  mode: 'Blended',
                  startDate: '2026-12-12',
                  enrolledCount: 30,
                  completedCount: 0,
                  status: 'Scheduled',
                })
                setTrainingTitle('')
                notify(ui('ui.teacher-training-batch-scheduled'))
              }}
            >
              <Plus size={14} /> {' '}{ui('ui.schedule-batch')}
            </button>
          </UiCard>

          <div className="grid gap-3 md:grid-cols-3">
            {trainings.map((t) => {
              const pct = Math.round((t.completedCount / Math.max(t.enrolledCount, 1)) * 100)
              return (
                <UiCard key={t.id} className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold text-[#087ea4]">{t.code}</span>
                    <StatusBadge status={t.status} />
                  </div>
                  <div className="font-[Manrope] text-sm font-bold text-[#173f4a]">{displayCopy(t.title)}</div>
                  <div className="text-[11px] text-[#6d8588]">
                    {displayCopy(t.districtName)} · {displayCopy(t.mode)} · {displayCopy(t.startDate)}
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-[11px] font-semibold">
                      <span>
                        {ui('ui.completed-2')}{' '} {displayCopy(t.completedCount)}/{displayCopy(t.enrolledCount)}
                      </span>
                      <span>{displayCopy(pct)}%</span>
                    </div>
                    <ProgressBar value={pct} />
                  </div>
                  {t.completedCount < t.enrolledCount && (
                    <button
                      type="button"
                      className="button-quiet w-full"
                      onClick={() => {
                        incrementTraining(t.id)
                        notify(ui('ui.recorded-completions-for-value1', { value1: t.code }))
                      }}
                    >
                      {ui('ui.mark-3-completions')}
                    </button>
                  )}
                </UiCard>
              )
            })}
          </div>
        </div>
      )}

      {/* 3. Device Management */}
      {currentTab === 'devices' && (
        <div className="space-y-4 text-xs">
          <UiCard className="flex flex-wrap items-center gap-2">
            <input
              value={deviceTag}
              onChange={(e) => setDeviceTag(e.target.value)}
              placeholder={ui('ui.asset-tag-e-g-liq-tab-0991')}
              className="h-9 w-44 rounded-lg border border-[#dce8e4] px-3 font-mono"
            />
            <select
              value={deviceSchoolId}
              onChange={(e) => setDeviceSchoolId(e.target.value)}
              className="h-9 flex-1 rounded-lg border border-[#dce8e4] px-2.5"
            >
              {schools.map((s) => (
                <option key={s.id} value={s.id}>
                  {displayCopy(s.name)}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="button-primary"
              onClick={() => {
                const sch = schools.find((s) => s.id === deviceSchoolId)
                if (!sch || !deviceTag.trim()) return
                addDevice({
                  assetTag: deviceTag.trim(),
                  deviceType: 'Student Tablet',
                  schoolId: sch.id,
                  schoolName: sch.name,
                  status: 'Functional',
                  lastSync: 'Just now',
                  assignedCohort: 'Grade 6 PAL Cohort',
                })
                notify(ui('ui.allocated-value1-to-value2', { value1: deviceTag, value2: sch.name }))
              }}
            >
              <Plus size={14} /> {' '}{ui('ui.allocate-device')}
            </button>
          </UiCard>

          <UiCard className="overflow-x-auto p-0">
            <table className="w-full min-w-[700px] text-left">
              <thead className="bg-[#f8fbfa] text-[10px] font-bold text-[#7e9698] uppercase">
                <tr>
                  <th className="px-4 py-3">{ui('ui.asset-tag')}</th>
                  <th className="px-4 py-3">{ui('ui.type-cohort')}</th>
                  <th className="px-4 py-3">{ui('ui.school')}</th>
                  <th className="px-4 py-3">{ui('pilot.status')}</th>
                  <th className="px-4 py-3 text-right">{ui('ui.update-status')}</th>
                </tr>
              </thead>
              <tbody>
                {devices.map((d) => (
                  <tr key={d.id} className="border-t border-[#f1f5f3]">
                    <td className="px-4 py-3 font-mono font-bold text-[#173f4a]">{displayCopy(d.assetTag)}</td>
                    <td className="px-4 py-3">
                      {displayCopy(d.deviceType)} · {displayCopy(d.assignedCohort)}
                    </td>
                    <td className="px-4 py-3">{displayCopy(d.schoolName)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={d.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <select
                        value={d.status}
                        onChange={(e) => {
                          updateDeviceStatus(d.id, e.target.value as DeviceRecord['status'])
                          notify(ui('ui.value1-status-updated', { value1: d.assetTag }))
                        }}
                        className="h-7 rounded border border-[#dce8e4] px-2 text-[11px]"
                      >
                        {['Functional', 'Needs Repair', 'Offline', 'In Transit'].map((st) => (
                          <option key={st} value={st}>
                            {displayCopy(st)}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </UiCard>
        </div>
      )}

      {/* 4. Field Monitoring */}
      {currentTab === 'monitoring' && (
        <div className="space-y-4 text-xs">
          <UiCard className="flex flex-wrap gap-2">
            <input
              value={visitPurpose}
              onChange={(e) => setVisitPurpose(e.target.value)}
              placeholder={ui('ui.log-field-visit-purpose-school-observation')}
              className="h-9 flex-1 rounded-lg border border-[#dce8e4] px-3"
            />
            <button
              type="button"
              className="button-primary"
              onClick={() => {
                if (!visitPurpose.trim()) return
                addVisit({
                  visitCode: `FV-2026-${Math.floor(100 + Math.random() * 800)}`,
                  officerName: 'Field Monitoring Officer',
                  roleLabel: 'Field Monitoring Officer',
                  schoolId: schools[0].id,
                  schoolName: schools[0].name,
                  clusterName: 'Srirangam West CRC',
                  visitDate: '2026-12-03',
                  purpose: visitPurpose.trim(),
                  observationSummary: 'Verified active classroom session & device sync.',
                  actionRequired: 'No blocker; continue weekly CRC mentoring.',
                  status: 'Completed',
                })
                setVisitPurpose('')
                notify(ui('ui.field-visit-logged'))
              }}
            >
              <Plus size={14} /> {' '}{ui('ui.log-visit')}
            </button>
          </UiCard>
          <div className="grid gap-3 md:grid-cols-2">
            {visits.map((v) => (
              <UiCard key={v.id} className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold text-[#087ea4]">{displayCopy(v.visitCode)}</span>
                  <StatusBadge status={v.status} />
                </div>
                <div className="font-[Manrope] text-sm font-bold text-[#173f4a]">{displayCopy(v.schoolName)}</div>
                <div className="text-[11px] text-[#738d90]">
                  {displayCopy(v.officerName)} ({displayCopy(v.roleLabel)}) · {displayCopy(v.visitDate)}
                </div>
                <p className="text-[#4a696c]">
                  <b>{ui('ui.observation')}</b> {displayCopy(v.observationSummary)}
                </p>
                <p className="text-[#087ea4]">
                  <b>{ui('ui.action')}</b> {displayCopy(v.actionRequired)}
                </p>
              </UiCard>
            ))}
          </div>
        </div>
      )}

      {/* 5. Grievance Management */}
      {currentTab === 'grievances' && (
        <div className="space-y-4 text-xs">
          <UiCard className="flex flex-wrap gap-2">
            <input
              value={grievanceSubject}
              onChange={(e) => setGrievanceSubject(e.target.value)}
              placeholder={ui('ui.submit-institutional-grievance-no-student-pii')}
              className="h-9 flex-1 rounded-lg border border-[#dce8e4] px-3"
            />
            <button
              type="button"
              className="button-primary"
              onClick={() => {
                if (!grievanceSubject.trim()) return
                addGrievance({
                  category: 'Operations & Logistics',
                  subject: grievanceSubject.trim(),
                  schoolName: schools[0].name,
                  districtName: 'Kaveri Delta District',
                  priority: 'Medium',
                  assignedOfficer: 'Block Nodal Officer',
                  status: 'Open',
                  slaDue: '2026-12-10',
                })
                setGrievanceSubject('')
                notify(ui('ui.grievance-submitted'))
              }}
            >
              {ui('ui.submit-grievance')}
            </button>
          </UiCard>
          <div className="space-y-2.5">
            {grievances.map((g) => (
              <UiCard key={g.id} className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-[#087ea4]">{displayCopy(g.ticketNo)}</span>
                    <StatusBadge status={g.priority} />
                    <StatusBadge status={g.status} />
                  </div>
                  <div className="mt-1 font-bold text-[#173f4a]">{displayCopy(g.subject)}</div>
                  <div className="text-[11px] text-[#738d90]">
                    {displayCopy(g.schoolName)} {' '}{ui('ui.assigned')}{' '} {displayCopy(g.assignedOfficer)} {' '}{ui('ui.sla-due')}{' '} {displayCopy(g.slaDue)}
                  </div>
                </div>
                {g.status !== 'Resolved' && (
                  <button
                    type="button"
                    className="button-quiet"
                    onClick={() => {
                      const next = g.status === 'Open' ? 'Investigating' : 'Resolved'
                      advanceGrievance(g.id, next, 'Verified and closed in operational review.')
                      notify(ui('ui.value1-marked-value2', { value1: g.ticketNo, value2: next }))
                    }}
                  >
                    {ui('ui.mark')}{' '} {g.status === 'Open' ? ui('ui.investigating') : ui('pilot.resolved')}
                  </button>
                )}
              </UiCard>
            ))}
          </div>
        </div>
      )}

      {/* 6. Helpdesk */}
      {currentTab === 'helpdesk' && (
        <div className="space-y-4 text-xs">
          <SiosHelpdeskSlaDashboard />
          <UiCard className="flex flex-wrap gap-2">
            <input
              value={ticketTitle}
              onChange={(e) => setTicketTitle(e.target.value)}
              placeholder={ui('ui.raise-support-ticket-device-udise-sync-access')}
              className="h-9 flex-1 rounded-lg border border-[#dce8e4] px-3"
            />
            <button
              type="button"
              className="button-primary"
              onClick={() => {
                if (!ticketTitle.trim()) return
                addTicket({
                  module: 'School Registry',
                  issueTitle: ticketTitle.trim(),
                  requesterRole: 'School Admin',
                  schoolOrUnit: schools[0].name,
                  priority: 'Normal',
                  status: 'Open',
                  lastReply: 'Queued for Helpdesk Officer review.',
                })
                setTicketTitle('')
                notify(ui('ui.support-ticket-opened'))
              }}
            >
              {ui('ui.create-ticket')}
            </button>
          </UiCard>
          <div className="space-y-2.5">
            {tickets.map((t) => (
              <UiCard key={t.id} className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-[#087ea4]">{displayCopy(t.ticketNo)}</span>
                    <StatusBadge status={t.priority} />
                    <StatusBadge status={t.status} />
                  </div>
                  <div className="mt-1 font-bold text-[#173f4a]">{displayCopy(t.issueTitle)}</div>
                  <div className="text-[11px] text-[#738d90]">
                    {displayCopy(t.schoolOrUnit)} · {displayCopy(t.lastReply)}
                  </div>
                </div>
                {t.status !== 'Resolved' && (
                  <button
                    type="button"
                    className="button-quiet"
                    onClick={() => {
                      resolveTicket(t.id, 'Resolved by Helpdesk Officer.')
                      notify(ui('ui.value1-resolved', { value1: t.ticketNo }))
                    }}
                  >
                    {ui('ui.resolve-ticket')}
                  </button>
                )}
              </UiCard>
            ))}
          </div>
        </div>
      )}

      {/* 7. Circular Management */}
      {currentTab === 'circulars' && (
        <div className="space-y-4 text-xs">
          <UiCard className="flex flex-wrap gap-2">
            <input
              value={circularTitle}
              onChange={(e) => setCircularTitle(e.target.value)}
              placeholder={ui('ui.draft-publish-official-department-circular')}
              className="h-9 flex-1 rounded-lg border border-[#dce8e4] px-3"
            />
            <button
              type="button"
              className="button-primary"
              onClick={() => {
                if (!circularTitle.trim()) return
                publishCircular({
                  circularNo: `DIR-SE/2026/${Math.floor(120 + Math.random() * 80)}`,
                  title: circularTitle.trim(),
                  category: 'Academic & Operational',
                  issuedBy: 'State Nodal Officer',
                  targetScope: 'All Districts & Blocks',
                  status: 'Published',
                  summary: 'Issued via Phase 2 Circular Management.',
                })
                setCircularTitle('')
                notify(ui('ui.official-circular-published'))
              }}
            >
              {ui('ui.publish-circular')}
            </button>
          </UiCard>
          <div className="grid gap-3 md:grid-cols-2">
            {circulars.map((c) => (
              <UiCard key={c.id} className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold text-[#087ea4]">{displayCopy(c.circularNo)}</span>
                  <StatusBadge status={c.status} />
                </div>
                <div className="font-[Manrope] text-sm font-bold text-[#173f4a]">{displayCopy(c.title)}</div>
                <p className="text-[#567376]">{displayCopy(c.summary)}</p>
                <div className="text-[11px] text-[#758f91]">
                  {ui('ui.scope')}{' '} {displayCopy(c.targetScope)} {' '}{ui('ui.acknowledgment')}{' '} <b>{displayCopy(c.acknowledgmentPct)}%</b>
                </div>
              </UiCard>
            ))}
          </div>
        </div>
      )}

      {/* 8. Approval Workflows */}
      {currentTab === 'approvals' && (
        <div className="space-y-3 text-xs">
          {approvals.map((a) => (
            <UiCard key={a.id} className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-[#087ea4]">{displayCopy(a.requestCode)}</span>
                  <span className="rounded bg-[#eef7f4] px-2 py-0.5 text-[10px] font-semibold text-[#087e85]">
                    {displayCopy(a.entityType)}
                  </span>
                  <StatusBadge status={a.status} />
                </div>
                <div className="mt-1 font-bold text-[#173f4a]">{displayCopy(a.title)}</div>
                <div className="text-[11px] text-[#738d90]">
                  {ui('ui.submitted-by')}{' '} {displayCopy(a.submittedBy)} ({displayCopy(a.submittedRole)}) · {displayCopy(a.scopeLabel)} · {displayCopy(a.submittedAt)}
                </div>
              </div>
              {a.status === 'Pending' && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="button-quiet"
                    onClick={() => {
                      actOnApproval(a.id, 'Revision Requested', 'Returned for additional verification.')
                      notify(ui('ui.value1-returned-for-revision', { value1: a.requestCode }))
                    }}
                  >
                    {ui('ui.request-revision')}
                  </button>
                  <button
                    type="button"
                    className="button-primary"
                    onClick={() => {
                      actOnApproval(a.id, 'Approved', 'Approved by authorized officer.')
                      notify(ui('ui.value1-approved-and-logged-in-audit-trail', { value1: a.requestCode }))
                    }}
                  >
                    {ui('ui.approve')}
                  </button>
                </div>
              )}
            </UiCard>
          ))}
        </div>
      )}

      {/* 9. Data Quality Management */}
      {currentTab === 'quality' && (
        <div className="space-y-3 text-xs">
          {dqIssues.map((dq) => (
            <UiCard key={dq.id} className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-[#087ea4]">{displayCopy(dq.ruleCode)}</span>
                  <StatusBadge status={dq.severity} />
                  <StatusBadge status={dq.status} />
                </div>
                <div className="mt-1 font-bold text-[#173f4a]">{displayCopy(dq.entityName)}</div>
                <p className="mt-0.5 text-[#567376]">{displayCopy(dq.description)}</p>
              </div>
              <div className="flex gap-2">
                {dq.entityType === 'School Registry' && (
                  <button
                    type="button"
                    className="button-outline"
                    onClick={() => navigate(`/app/department/school-registry?school=${dq.entityId}`)}
                  >
                    {ui('ui.inspect-school')}
                  </button>
                )}
                {dq.status === 'Open' && (
                  <button
                    type="button"
                    className="button-primary"
                    onClick={() => {
                      resolveDq(dq.id)
                      notify(ui('ui.value1-marked-resolved', { value1: dq.ruleCode }))
                    }}
                  >
                    {ui('ui.mark-resolved')}
                  </button>
                )}
              </div>
            </UiCard>
          ))}
        </div>
      )}

      {/* 10. Bulk Data Import */}
      {currentTab === 'import' && (
        <div className="grid gap-4 lg:grid-cols-2 text-xs">
          <UiCard className="space-y-3">
            <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">
              {ui('ui.bulk-school-csv-import-pipeline')}
            </h3>
            <p className="text-[#698487]">
              {ui('ui.validate-csv-structure-udisecode-name-districtid-blockid-clusterid-principalname')}
            </p>
            <textarea
              value={importCsv}
              onChange={(e) => setImportCsv(e.target.value)}
              rows={5}
              className="w-full rounded-xl border border-[#dce8e4] bg-[#f9fcfb] p-3 font-mono text-[11px]"
            />
            <button
              type="button"
              className="button-primary"
              onClick={async () => {
                const lines = importCsv.trim().split(/\r?\n/).slice(1)
                const parsed = lines
                  .map((line) => line.split(',').map((v) => v.trim()))
                  .filter((cols) => cols[0] && cols[1])
                  .map(([udiseCode, name, districtId, blockId, clusterId, principalName, studentStrength, teacherStrength]) => ({
                    udiseCode,
                    name,
                    category: 'High / Higher Secondary (Grades 6–12)',
                    schoolType: 'State Government School',
                    stateId: 'state-cp',
                    districtId: districtId || 'dist-01',
                    blockId: blockId || 'blk-01',
                    clusterId: clusterId || 'clu-01',
                    mediums: ['English'],
                    supportedGrades: ['Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10'],
                    principalName: principalName || 'Head Teacher',
                    principalPhone: '+91 94400 00000',
                    principalEmail: `school.${udiseCode}@sios.odisha.gov.in`,
                    studentStrength: Number(studentStrength || 300),
                    teacherStrength: Number(teacherStrength || 14),
                    classrooms: 12,
                    hasLibrary: true,
                    hasDrinkingWater: true,
                    hasSeparateToilets: true,
                    electricityAvailable: 'Reliable Grid' as const,
                    internetAvailable: '4G Dongle' as const,
                    devicesTotal: 20,
                    devicesWorking: 18,
                    programmeIds: ['prg-01'],
                    readinessStatus: 'Partially Ready' as const,
                    readinessScore: 78,
                    baselineCoveragePct: 84,
                    foundationalMasteryPct: 68,
                    gradeMasteryPct: 64,
                    studentParticipationPct: 82,
                    teacherEngagementPct: 80,
                    retentionVerificationPct: 72,
                  }))
                try {
                  const res = await fetch('/api/gov/bulk-import', {
                    method: 'POST',
                    credentials: 'include',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      fileName: 'bulk_upload.csv',
                      uploadedBy: 'MIS Officer',
                      rows: parsed,
                    }),
                  })
                  const data = await res.json().catch(() => null)
                  if (!res.ok || !data?.ok) {
                    notify(data?.error ?? 'PostgreSQL bulk import failed')
                    return
                  }
                } catch {
                  notify('Backend offline — committed to local session only')
                }
                commitBulkImport(
                  {
                    entity: 'Schools',
                    fileName: 'bulk_upload.csv',
                    totalRows: parsed.length,
                    validRows: parsed.length,
                    errorRows: 0,
                    status: 'Committed',
                    uploadedBy: 'MIS Officer',
                  },
                  parsed,
                )
                notify(ui('ui.committed-value1-school-s-to-school-registry', { value1: parsed.length }))
              }}
            >
              <UploadCloud size={14} /> {' '}{ui('ui.validate-commit-import')}
            </button>
          </UiCard>

          <UiCard className="space-y-2.5">
            <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">{ui('ui.recent-import-jobs')}</h3>
            {importJobs.map((j) => (
              <div key={j.id} className="rounded-xl border border-[#e7efec] p-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-[#087ea4]">{displayCopy(j.jobCode)}</span>
                  <StatusBadge status={j.status} />
                </div>
                <div className="mt-1 font-bold text-[#173f4a]">
                  {displayCopy(j.entity)} · {displayCopy(j.fileName)}
                </div>
                <div className="text-[11px] text-[#738d90]">
                  {displayCopy(j.validRows)}/{displayCopy(j.totalRows)} {' '}{ui('ui.valid')}{displayCopy(j.errorRows)} {' '}{ui('ui.errors')}{' '} {displayCopy(j.uploadedBy)} · {j.timestamp}
                </div>
              </div>
            ))}
          </UiCard>
        </div>
      )}

      {/* 11. Audit Trails */}
      {currentTab === 'audit' && (
        <div className="space-y-3 text-xs">
          <UiCard className="flex items-center gap-2 p-3">
            <Search size={14} className="text-[#889ea0]" />
            <input
              value={auditSearch}
              onChange={(e) => setAuditSearch(e.target.value)}
              placeholder={ui('ui.filter-audit-trail-by-actor-module-action-or-target')}
              className="flex-1 bg-transparent outline-none"
            />
          </UiCard>
          <UiCard className="overflow-x-auto p-0">
            <table className="w-full min-w-[760px] text-left">
              <thead className="bg-[#f8fbfa] text-[10px] font-bold text-[#7e9698] uppercase">
                <tr>
                  <th className="px-4 py-3">{ui('ui.timestamp')}</th>
                  <th className="px-4 py-3">{ui('ui.actor-role')}</th>
                  <th className="px-4 py-3">{ui('ui.module-action')}</th>
                  <th className="px-4 py-3">{ui('ui.target-summary')}</th>
                  <th className="px-4 py-3">{ui('ui.scope-2')}</th>
                </tr>
              </thead>
              <tbody>
                {auditTrail
                  .filter(
                    (a) =>
                      !auditSearch ||
                      `${a.actor} ${a.module} ${a.action} ${a.targetEntity} ${a.summary}`
                        .toLowerCase()
                        .includes(auditSearch.toLowerCase()),
                  )
                  .map((a) => (
                    <tr key={a.id} className="border-t border-[#f1f5f3]">
                      <td className="px-4 py-3 font-mono text-[11px] text-[#6d8588]">{a.timestamp}</td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-[#173f4a]">{displayCopy(a.actor)}</div>
                        <div className="text-[11px] text-[#7c9496]">{displayCopy(a.roleLabel)}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#087ea4]">{displayCopy(a.module)}</div>
                        <div>{displayCopy(a.action)}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-[#173f4a]">{displayCopy(a.targetEntity)}</div>
                        <div className="text-[11px] text-[#5c787b]">{displayCopy(a.summary)}</div>
                      </td>
                      <td className="px-4 py-3 text-[#6a8386]">{displayCopy(a.scopeLabel)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </UiCard>
        </div>
      )}
    </div>
  )
}

interface SiosTicket {
  id: string
  ticketNo: string
  channel: string
  category: string
  level: string
  school: string
  district: string
  title: string
  status: string
  resolutionMode: string
  repeatCount: number
}

function SiosHelpdeskSlaDashboard() {
  const notify = useAppStore((s) => s.notify)
  const [tickets, setTickets] = useState<SiosTicket[]>([])
  const [sla, setSla] = useState<{
    total: number
    hardware: number
    software: number
    remotePct: number
    repeatComplaints: number
    slaCompliancePct: number
  } | null>(null)

  useEffect(() => {
    void portalFetch<{ tickets: SiosTicket[]; slaSummary: NonNullable<typeof sla> }>('/helpdesk')
      .then((res) => {
        setTickets(res.tickets)
        setSla(res.slaSummary)
      })
      .catch(() => {})
  }, [])

  const escalate = async (id: string) => {
    const res = await portalFetch<{ ticket: SiosTicket }>(`/helpdesk/tickets/${id}/escalate`, { method: 'POST' })
    setTickets((prev) => prev.map((t) => (t.id === id ? res.ticket : t)))
    notify(`Escalated ${res.ticket.ticketNo} to ${res.ticket.level}`)
  }

  if (!sla) return null

  return (
    <UiCard className="space-y-3 border-[#cde8e1] bg-[#f4fbf8]">
      <div>
        <span className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">
          Centralised Helpdesk · Real-Time Grievance SLA Dashboard
        </span>
        <h3 className="font-[Manrope] text-sm font-extrabold text-[#173f4a]">
          Multi-Channel Intake (Web, Email, SMS, Phone) & Tiered Escalation (L1 → L2 → L3)
        </h3>
      </div>
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-5">
        {[
          ['Total Tickets', sla.total],
          ['Hardware / Software', `${sla.hardware} / ${sla.software}`],
          ['Remote Resolved %', `${sla.remotePct}%`],
          ['Repeat Complaints', sla.repeatComplaints],
          ['SLA Compliance', `${sla.slaCompliancePct}%`],
        ].map(([k, v]) => (
          <div key={String(k)} className="rounded-xl border border-[#dce8e5] bg-white p-2.5">
            <div className="text-[10px] font-bold text-[#758d90] uppercase">{k}</div>
            <div className="mt-0.5 font-[Manrope] text-base font-extrabold text-[#087ea4]">{v}</div>
          </div>
        ))}
      </div>
      <div className="space-y-2">
        {tickets.map((t) => (
          <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e3eeeb] bg-white p-3">
            <div>
              <span className="font-mono font-bold text-[#087ea4]">{t.ticketNo}</span> · <b>{t.level}</b> · {t.channel} · {t.category} · {t.school}
              <div className="mt-0.5 font-semibold text-[#173f4a]">{t.title}</div>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[#eaf7f2] px-2.5 py-0.5 text-[10px] font-bold text-[#087ea4]">{t.status}</span>
              {t.level !== 'L3' && t.status !== 'RESOLVED' && (
                <button
                  type="button"
                  onClick={() => void escalate(t.id)}
                  className="rounded-lg border border-[#b9d9d2] px-2.5 py-1 text-[11px] font-bold text-[#087ea4]"
                >
                  Escalate Tier
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </UiCard>
  )
}

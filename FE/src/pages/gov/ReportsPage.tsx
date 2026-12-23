import { useUiCopy } from '../../i18n/useUiCopy'
import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Download, FileSpreadsheet, FileText, Printer } from 'lucide-react'
import { SimulatedBanner, StatusBadge, UiCard } from '../../components/ui/primitives'
import { downloadCsv } from '../../lib/utils'
import { useAppStore } from '../../store/useAppStore'
import { useGovStore } from '../../store/useGovStore'

const REPORT_CATALOG = [
  { id: 'school-profile', title: 'School Profile Report', category: 'Institutional' },
  { id: 'student-enrollment', title: 'Student Enrollment Report', category: 'Institutional' },
  { id: 'teacher-deployment', title: 'Teacher Deployment Report', category: 'Human Resource' },
  { id: 'school-readiness', title: 'School Readiness Report', category: 'Infrastructure' },
  { id: 'device-availability', title: 'Device Availability Report', category: 'Infrastructure' },
  { id: 'baseline-assessment', title: 'Baseline Assessment Report', category: 'Academic' },
  { id: 'competency-mastery', title: 'Competency Mastery Report', category: 'Academic' },
  { id: 'learning-gap', title: 'Learning Gap Report', category: 'Academic' },
  { id: 'intervention', title: 'Intervention Report', category: 'Academic' },
  { id: 'teacher-training', title: 'Teacher Training Report', category: 'Capacity Building' },
  { id: 'programme-impl', title: 'Programme Implementation Report', category: 'Programmes' },
  { id: 'learning-impact', title: 'Learning Impact Report', category: 'Executive' },
] as const

type ReportId = (typeof REPORT_CATALOG)[number]['id']

export function ReportsPage() {
  const { ui, displayCopy } = useUiCopy()
  const schools = useGovStore((s) => s.schools)
  const nodes = useGovStore((s) => s.hierarchyNodes)
  const trainings = useGovStore((s) => s.trainings)
  const programmes = useGovStore((s) => s.programmes)
  const session = useAppStore((s) => s.session)
  const notify = useAppStore((s) => s.notify)

  const [selectedReport, setSelectedReport] = useState<ReportId>('school-profile')
  const [districtFilter, setDistrictFilter] = useState('all')
  const [a4Mode, setA4Mode] = useState(false)

  const districts = nodes.filter((n) => n.level === 'district')
  const nameFor = (id: string) => nodes.find((n) => n.id === id)?.name ?? id

  const scopedSchools = useMemo(
    () => schools.filter((s) => districtFilter === 'all' || s.districtId === districtFilter),
    [schools, districtFilter],
  )

  const reportData = useMemo(() => {
    const getNodeName = (id: string) => nodes.find((n) => n.id === id)?.name ?? id
    switch (selectedReport) {
      case 'student-enrollment':
        return {
          headers: ['UDISE+', 'School Name', 'District', 'Supported Grades', 'Aggregated Learners', 'Participation %'],
          rows: scopedSchools.map((s) => [
            s.udiseCode,
            s.name,
            getNodeName(s.districtId),
            `${s.supportedGrades.length} grades`,
            s.studentStrength,
            `${s.studentParticipationPct}%`,
          ]),
          chart: scopedSchools.map((s) => ({ name: s.udiseCode.slice(-4), val: s.studentStrength })),
        }
      case 'teacher-deployment':
        return {
          headers: ['UDISE+', 'School Name', 'Teachers', 'Students', 'PTR', 'Engagement %'],
          rows: scopedSchools.map((s) => [
            s.udiseCode,
            s.name,
            s.teacherStrength,
            s.studentStrength,
            `${Math.round(s.studentStrength / s.teacherStrength)}:1`,
            `${s.teacherEngagementPct}%`,
          ]),
          chart: scopedSchools.map((s) => ({ name: s.udiseCode.slice(-4), val: s.teacherEngagementPct })),
        }
      case 'school-readiness':
        return {
          headers: ['UDISE+', 'School Name', 'Electricity', 'Internet', 'Score %', 'Status'],
          rows: scopedSchools.map((s) => [
            s.udiseCode,
            s.name,
            s.electricityAvailable,
            s.internetAvailable,
            `${s.readinessScore}%`,
            s.readinessStatus,
          ]),
          chart: scopedSchools.map((s) => ({ name: s.udiseCode.slice(-4), val: s.readinessScore })),
        }
      case 'device-availability':
        return {
          headers: ['UDISE+', 'School Name', 'Total Devices', 'Working', 'Uptime %', 'Internet'],
          rows: scopedSchools.map((s) => [
            s.udiseCode,
            s.name,
            s.devicesTotal,
            s.devicesWorking,
            `${Math.round((s.devicesWorking / Math.max(s.devicesTotal, 1)) * 100)}%`,
            s.internetAvailable,
          ]),
          chart: scopedSchools.map((s) => ({ name: s.udiseCode.slice(-4), val: s.devicesWorking })),
        }
      case 'baseline-assessment':
      case 'competency-mastery':
      case 'learning-gap':
      case 'learning-impact':
        return {
          headers: ['UDISE+', 'School Name', 'Baseline %', 'FLN Mastery %', 'Grade Mastery %', 'Retention %'],
          rows: scopedSchools.map((s) => [
            s.udiseCode,
            s.name,
            `${s.baselineCoveragePct}%`,
            `${s.foundationalMasteryPct}%`,
            `${s.gradeMasteryPct}%`,
            `${s.retentionVerificationPct}%`,
          ]),
          chart: scopedSchools.map((s) => ({ name: s.udiseCode.slice(-4), val: s.foundationalMasteryPct })),
        }
      case 'teacher-training':
        return {
          headers: ['Batch Code', 'Title', 'District', 'Mode', 'Enrolled', 'Completed'],
          rows: trainings.map((t) => [t.code, t.title, t.districtName, t.mode, t.enrolledCount, t.completedCount]),
          chart: trainings.map((t) => ({ name: t.code, val: t.completedCount })),
        }
      case 'programme-impl':
      case 'intervention':
        return {
          headers: ['Code', 'Programme', 'Category', 'Schools', 'Implementation %', 'Status'],
          rows: programmes.map((p) => [
            p.code,
            p.name,
            p.category,
            p.schoolIds.length,
            `${p.implementationPct}%`,
            p.status,
          ]),
          chart: programmes.map((p) => ({ name: p.code, val: p.implementationPct })),
        }
      default:
        return {
          headers: ['UDISE+', 'School Name', 'Category', 'Type', 'Principal', 'Readiness'],
          rows: scopedSchools.map((s) => [
            s.udiseCode,
            s.name,
            s.category,
            s.schoolType,
            s.principalName,
            `${s.readinessScore}% (${s.readinessStatus})`,
          ]),
          chart: scopedSchools.map((s) => ({ name: s.udiseCode.slice(-4), val: s.readinessScore })),
        }
    }
  }, [selectedReport, scopedSchools, trainings, programmes, nodes])

  const currentMeta = REPORT_CATALOG.find((r) => r.id === selectedReport) ?? REPORT_CATALOG[0]

  return (
    <div className="space-y-4">
      <SimulatedBanner label={ui('ui.configurable-government-mis-report-center-12-official-reports-printable')} />

      <div className="grid gap-4 lg:grid-cols-[270px_1fr]">
        {/* 12 Report Selector */}
        <UiCard className="no-print space-y-1 p-3">
          <div className="mb-2 text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">
            {ui('ui.mis-report-catalog-12')}
          </div>
          {REPORT_CATALOG.map((r) => {
            const active = r.id === selectedReport
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedReport(r.id)}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition ${
                  active ? 'bg-[#eaf7f2] font-bold text-[#067e84]' : 'text-[#4e6b6e] hover:bg-[#f4f9f7]'
                }`}
              >
                <span className="truncate">{displayCopy(r.title)}</span>
                <span className="text-[10px] opacity-70">{displayCopy(r.category)}</span>
              </button>
            )
          })}
        </UiCard>

        {/* Report Workspace */}
        <div className="space-y-4">
          <UiCard className="no-print flex flex-wrap items-center justify-between gap-3 p-3.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={districtFilter}
                onChange={(e) => setDistrictFilter(e.target.value)}
                className="h-8 rounded-lg border border-[#dce8e4] bg-white px-2.5 font-semibold text-[#173f4a]"
              >
                <option value="all">{ui('ui.all-districts-statewide')}</option>
                {districts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {displayCopy(d.name)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setA4Mode(!a4Mode)}
                className={`h-8 rounded-lg border px-2.5 font-semibold ${
                  a4Mode ? 'border-[#087ea4] bg-[#eaf7f2] text-[#087ea4]' : 'border-[#dce8e4] text-[#4e6d70]'
                }`}
              >
                {a4Mode ? ui('ui.exit-a4-preview') : ui('ui.a4-print-layout')}
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="button-outline"
                onClick={() => {
                  downloadCsv(`${selectedReport}_${session}.csv`, reportData.headers.map(displayCopy), reportData.rows.map((row) => row.map(displayCopy)))
                  notify(ui('ui.exported-value1-as-csv-excel-compatible', { value1: displayCopy(currentMeta.title) }))
                }}
              >
                <FileSpreadsheet size={14} /> {' '}{ui('ui.excel-csv-export')}
              </button>
              <button
                type="button"
                className="button-outline"
                onClick={() => {
                  setA4Mode(true)
                  notify(ui('ui.simulated-pdf-layout-ready-for-value1', { value1: displayCopy(currentMeta.title) }))
                }}
              >
                <FileText size={14} /> {' '}{ui('ui.simulated-pdf')}
              </button>
              <button
                type="button"
                className="button-primary"
                onClick={() => window.print()}
              >
                <Printer size={14} /> {' '}{ui('ui.print-a4')}
              </button>
            </div>
          </UiCard>

          {/* Report Preview / A4 Sheet */}
          <div
            className={`a4-print-sheet rounded-xl border border-[#e7eeec] bg-white p-6 shadow-xs ${
              a4Mode ? 'mx-auto max-w-[794px] border-[#b7d3cc] shadow-lg' : ''
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#e5efec] pb-4">
              <div>
                <div className="text-[10px] font-bold tracking-widest text-[#087ea4] uppercase">
                  {ui('ui.department-of-school-education-shikshiva-ai-mis')}{' '} {displayCopy(session)}
                </div>
                <h2 className="mt-1 font-[Manrope] text-xl font-extrabold text-[#173f4a]">
                  {displayCopy(currentMeta.title)}
                </h2>
                <p className="mt-0.5 text-xs text-[#6d8588]">
                  {ui('ui.scope')}{' '} {districtFilter === 'all' ? ui('ui.coastal-pradesh-all-districts') : displayCopy(nameFor(districtFilter))} {' '}{ui('ui.records')}{' '} {displayCopy(reportData.rows.length)} {' '}{ui('ui.simulated-data-zero-pii')}
                </p>
              </div>
              <StatusBadge status="Verified Preview" />
            </div>

            <div className="mt-4 h-52 rounded-xl border border-[#edf2ef] p-3">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={reportData.chart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e8efed" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} tickFormatter={displayCopy} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip labelFormatter={displayCopy} />
                  <Bar dataKey="val" fill="#087ea4" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#e7eeec] bg-[#f8fbfa] text-[10px] font-bold text-[#758f91] uppercase">
                    {reportData.headers.map((h) => (
                      <th key={h} className="px-3 py-2.5">
                        {displayCopy(h)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {reportData.rows.map((row, idx) => (
                    <tr key={idx} className="border-b border-[#f1f5f3]">
                      {row.map((cell, ci) => (
                        <td key={ci} className="px-3 py-2.5 text-[#2d5156]">
                          {displayCopy(String(cell))}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-[#edf2ef] pt-3 text-[10px] text-[#7c9496]">
              <span>{ui('ui.generated-by-shikshiva-ai-tutor-mis-report-center-simulated')}</span>
              <button
                type="button"
                className="no-print inline-flex items-center gap-1 font-semibold text-[#087ea4]"
                onClick={() => downloadCsv(`${selectedReport}.csv`, reportData.headers, reportData.rows)}
              >
                <Download size={11} /> {' '}{ui('ui.download-raw-csv')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

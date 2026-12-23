import { useUiCopy } from '../../i18n/useUiCopy'
import { useMemo, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronRight,
  GraduationCap,
  Layers3,
  RotateCcw,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { CustomSelect, ProgressBar, SimulatedBanner, StatusBadge, UiCard } from '../../components/ui/primitives'
import { useScopedMetricsQuery } from '../../services/govService'
import { useAppStore } from '../../store/useAppStore'
import { useGovStore } from '../../store/useGovStore'
import { portalFetch } from '../../services/portalClient'

export function GovDashboardPage() {
  const { ui, displayCopy } = useUiCopy()
  const navigate = useNavigate()
  const scope = useAppStore((s) => s.scope)
  const setScope = useAppStore((s) => s.setScope)
  const resetScope = useAppStore((s) => s.resetScope)
  const roleId = useAppStore((s) => s.roleId)

  const nodes = useGovStore((s) => s.hierarchyNodes)
  const schools = useGovStore((s) => s.schools)
  const programmes = useGovStore((s) => s.programmes)

  const { data: metrics } = useScopedMetricsQuery(scope)

  const districts = nodes.filter((n) => n.level === 'district')
  const blocks = nodes.filter((n) => n.level === 'block' && (!scope.districtId || n.parentId === scope.districtId))
  const clusters = nodes.filter((n) => n.level === 'cluster' && (!scope.blockId || n.parentId === scope.blockId))

  const drillLevel = useMemo(() => {
    if (scope.clusterId || scope.blockId) return 'school'
    if (scope.districtId) return 'block'
    return 'district'
  }, [scope])

  const drillRows = useMemo(() => {
    if (drillLevel === 'district') {
      return districts.map((d) => {
        const list = schools.filter((s) => s.districtId === d.id)
        const count = Math.max(list.length, 1)
        const avg = (fn: (s: (typeof schools)[number]) => number) =>
          Math.round(list.reduce((a, s) => a + fn(s), 0) / count)
        return {
          id: d.id,
          name: d.name,
          sub: `${list.length} schools · ${d.nodalOfficer}`,
          baseline: avg((s) => s.baselineCoveragePct),
          fln: avg((s) => s.foundationalMasteryPct),
          readiness: avg((s) => s.readinessScore),
          retention: avg((s) => s.retentionVerificationPct),
          status: undefined as string | undefined,
        }
      })
    }
    if (drillLevel === 'block') {
      return blocks.map((b) => {
        const list = schools.filter((s) => s.blockId === b.id)
        const count = Math.max(list.length, 1)
        const avg = (fn: (s: (typeof schools)[number]) => number) =>
          Math.round(list.reduce((a, s) => a + fn(s), 0) / count)
        return {
          id: b.id,
          name: b.name,
          sub: `${list.length} schools · ${b.nodalOfficer}`,
          baseline: avg((s) => s.baselineCoveragePct),
          fln: avg((s) => s.foundationalMasteryPct),
          readiness: avg((s) => s.readinessScore),
          retention: avg((s) => s.retentionVerificationPct),
          status: undefined as string | undefined,
        }
      })
    }
    const list = schools.filter(
      (s) =>
        (!scope.clusterId || s.clusterId === scope.clusterId) &&
        (!scope.blockId || s.blockId === scope.blockId) &&
        (!scope.districtId || s.districtId === scope.districtId),
    )
    return list.map((s) => ({
      id: s.id,
      name: s.name,
      sub: `UDISE+ ${s.udiseCode} · ${s.principalName}`,
      baseline: s.baselineCoveragePct,
      fln: s.foundationalMasteryPct,
      readiness: s.readinessScore,
      retention: s.retentionVerificationPct,
      status: s.readinessStatus,
    }))
  }, [drillLevel, districts, blocks, schools, scope])

  const indicators = [
    { label: 'Enrolled Learners (USIDs)', val: (metrics?.totalStudents ?? 4120).toLocaleString(), sub: '344 SIOS Centres · 30 Districts', icon: Users, tone: 'text-[#087ea4] bg-[#eaf7fb]' },
    { label: 'BSE Roll Mapping', val: '94%', sub: 'Mapped to BSE Odisha', icon: CheckCircle2, tone: 'text-[#1c9273] bg-[#eaf7ef]' },
    { label: 'Centres Readiness', val: `${metrics?.schoolReadinessPct ?? 79}%`, sub: ui('gov.devicesWorking', { working: metrics?.workingDevices ?? 235, total: metrics?.totalDevices ?? 270 }), icon: Building2, tone: 'text-[#c38b34] bg-[#fbf3e2]' },
    { label: 'Grade 10 E-Content', val: '300', sub: '12 Subjects · Odia & English', icon: GraduationCap, tone: 'text-[#488ab9] bg-[#edf4fc]' },
    { label: 'Helpdesk SLA', val: '94%', sub: '24h Ack · 2d/7d Resolution', icon: ShieldCheck, tone: 'text-[#7f64b5] bg-[#f3effb]' },
  ]

  const baseRoute = `/app/${roleId === 'student' ? 'department' : roleId}`

  return (
    <div className="space-y-4">
      <SimulatedBanner label={ui('ui.simulated-government-education-mis-interactive-scope-drill-down-state')} />

      {/* Interactive Scope Drill-Down Bar */}
      <UiCard className="p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#eaf7f3] px-2.5 py-1 font-bold text-[#087e85]">
              <Layers3 size={13} /> Odisha (State SIOS)
            </span>
            <ChevronRight size={14} className="text-[#9cb2b0]" />
            <CustomSelect
              ariaLabel={ui('ui.filter-by-district')}
              value={scope.districtId}
              onChange={(val) =>
                setScope({
                  level: val ? 'district' : 'state',
                  districtId: val,
                  blockId: '',
                  clusterId: '',
                  schoolId: '',
                })
              }
              options={[
                { value: '', label: ui('gov.allDistricts', { count: districts.length }) },
                ...districts.map((d) => ({ value: d.id, label: displayCopy(d.name) })),
              ]}
            />

            {scope.districtId && (
              <>
                <ChevronRight size={14} className="text-[#9cb2b0]" />
                <CustomSelect
                  ariaLabel={ui('ui.filter-by-block')}
                  value={scope.blockId}
                  onChange={(val) =>
                    setScope({
                      level: val ? 'block' : 'district',
                      blockId: val,
                      clusterId: '',
                      schoolId: '',
                    })
                  }
                  options={[
                    { value: '', label: ui('gov.allBlocks', { count: blocks.length }) },
                    ...blocks.map((b) => ({ value: b.id, label: displayCopy(b.name) })),
                  ]}
                />
              </>
            )}

            {scope.blockId && (
              <>
                <ChevronRight size={14} className="text-[#9cb2b0]" />
                <CustomSelect
                  ariaLabel={ui('ui.filter-by-cluster')}
                  value={scope.clusterId}
                  onChange={(val) =>
                    setScope({
                      level: val ? 'cluster' : 'block',
                      clusterId: val,
                      schoolId: '',
                    })
                  }
                  options={[
                    { value: '', label: ui('gov.allClusters', { count: clusters.length }) },
                    ...clusters.map((c) => ({ value: c.id, label: displayCopy(c.name) })),
                  ]}
                />
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            {(scope.districtId || scope.blockId || scope.clusterId) && (
              <button type="button" className="button-quiet" onClick={resetScope}>
                <RotateCcw size={13} /> {' '}{ui('ui.reset-to-state')}
              </button>
            )}
            <button
              type="button"
              className="button-primary"
              onClick={() => navigate('/app/department/mis-reports')}
            >
              {ui("nav.MIS Reports")}{' '} <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </UiCard>

      {/* 5 Clean SIOS Executive Indicators */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {indicators.map((ind) => (
          <UiCard key={ind.label} className="flex items-center gap-3 p-3.5">
            <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${ind.tone}`}>
              <ind.icon size={18} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-bold tracking-wider text-[#7d9597] uppercase">{displayCopy(ind.label)}</div>
              <div className="flex items-baseline gap-2">
                <span className="font-[Manrope] text-xl font-extrabold text-[#173f4a]">{displayCopy(ind.val)}</span>
                <span className="truncate text-[11px] text-[#6d8588]">{displayCopy(ind.sub)}</span>
              </div>
            </div>
          </UiCard>
        ))}
      </div>

      {/* Charts + Drill-down Table */}
      <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <UiCard>
          <div className="mb-3 flex items-center justify-between">
            <div>
              <div className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">
                {ui('ui.comparative-intelligence')}
              </div>
              <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">
                {ui('gov.comparativeTitle', { level: ui(`gov.level.${drillLevel}`) })}
              </h3>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={drillRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e8efed" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} tickFormatter={displayCopy} hide={drillRows.length > 5} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip labelFormatter={displayCopy} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="baseline" name={ui('gov.legend.baseline')} fill="#087ea4" radius={[4, 4, 0, 0]} />
                <Bar dataKey="fln" name={ui('gov.legend.mastery')} fill="#00bfa6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="retention" name={ui('gov.legend.retention')} fill="#7fb7d4" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </UiCard>

        <UiCard className="overflow-x-auto p-0">
          <div className="flex items-center justify-between border-b border-[#edf2ef] px-4 py-3">
            <div>
              <div className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">
                {ui('ui.drill-down-navigation')}
              </div>
              <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">
                {ui('ui.click-any')}{' '} {displayCopy(drillLevel)} {' '}{ui('ui.to-drill-down')}
              </h3>
            </div>
            <span className="text-xs font-semibold text-[#6d8588]">{displayCopy(drillRows.length)} {' '}{ui('ui.items')}</span>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-[#f8fbfa] text-[10px] font-bold text-[#7e9698] uppercase">
              <tr>
                <th className="px-4 py-2.5">{ui('ui.unit')}</th>
                <th className="px-3 py-2.5">{ui('ui.baseline')}</th>
                <th className="px-3 py-2.5">{ui('ui.fln')}</th>
                <th className="px-3 py-2.5">{ui('ui.readiness')}</th>
                <th className="px-3 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {drillRows.map((row) => (
                <tr
                  key={row.id}
                  onClick={() => {
                    if (drillLevel === 'district') {
                      setScope({ level: 'district', districtId: row.id, blockId: '', clusterId: '', schoolId: '' })
                    } else if (drillLevel === 'block') {
                      setScope({ level: 'block', blockId: row.id, clusterId: '', schoolId: '' })
                    } else {
                      navigate(`/app/department/school-registry?school=${row.id}`)
                    }
                  }}
                  className="cursor-pointer border-t border-[#f1f5f3] hover:bg-[#f4fbf8]"
                >
                  <td className="px-4 py-2.5">
                    <div className="font-bold text-[#173f4a]">{displayCopy(row.name)}</div>
                    <div className="text-[10px] text-[#7c9496]">{displayCopy(row.sub)}</div>
                  </td>
                  <td className="px-3 py-2.5 font-semibold">{displayCopy(row.baseline)}%</td>
                  <td className="px-3 py-2.5 font-semibold text-[#087ea4]">{displayCopy(row.fln)}%</td>
                  <td className="px-3 py-2.5">
                    {'status' in row && row.status ? (
                      <StatusBadge status={row.status} />
                    ) : (
                      <span className="font-semibold">{displayCopy(row.readiness)}%</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right text-[#087ea4]">
                    <ChevronRight size={15} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </UiCard>
      </div>

      {/* Programme Implementation Strip */}
      <UiCard>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">
              {ui('ui.programme-implementation-overview')}
            </div>
            <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">
              {ui('ui.active-state-district-programmes')}
            </h3>
          </div>
          <button
            type="button"
            className="text-link"
            onClick={() => navigate(`${baseRoute}/programmes`)}
          >
            {ui('ui.manage-all-programmes')}{' '} <ArrowRight size={14} />
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {programmes.map((p) => (
            <div key={p.id} className="rounded-xl border border-[#e7efec] p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold text-[#087ea4]">{p.code}</span>
                <CheckCircle2 size={14} className="text-[#1f8a65]" />
              </div>
              <div className="mt-1.5 font-bold text-[#173f4a]">{displayCopy(p.name)}</div>
              <div className="mt-2 flex justify-between text-[11px] text-[#6d8588]">
                <span>{displayCopy(p.schoolIds.length)} {' '}{ui('ui.schools')}</span>
                <b>{displayCopy(p.implementationPct)}%</b>
              </div>
              <div className="mt-1.5">
                <ProgressBar value={p.implementationPct} />
              </div>
            </div>
          ))}
        </div>
      </UiCard>

      <SiosVskIntegrationPanel />
    </div>
  )
}

function SiosVskIntegrationPanel() {
  const notify = useAppStore((s) => s.notify)
  const [vsk, setVsk] = useState<{
    platform: string
    connected: boolean
    centresCovered: number
    districtsCovered: number
    activeLearnersCapacity: number
    lastSyncAt: string
  } | null>(null)

  useEffect(() => {
    void portalFetch<NonNullable<typeof vsk>>('/vsk/status')
      .then((res) => setVsk(res))
      .catch(() => {})
  }, [])

  const syncNow = async () => {
    const res = await portalFetch<{ syncedAt: string; recordsPushed: number }>('/vsk/sync', { method: 'POST' })
    setVsk((prev) => (prev ? { ...prev, lastSyncAt: res.syncedAt } : prev))
    notify(`Synced ${res.recordsPushed} SIOS centres to Vidya Samiksha Kendra (VSK)`)
  }

  if (!vsk) return null

  return (
    <UiCard className="flex flex-wrap items-center justify-between gap-4 border-[#cde8e1] bg-[#f4fbf8]">
      <div>
        <span className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">
          State Integration · {vsk.platform}
        </span>
        <h3 className="font-[Manrope] text-sm font-extrabold text-[#173f4a]">
          Real-Time VSK Sync Active ({vsk.centresCovered ?? 344} SIOS Centres · {vsk.districtsCovered ?? 30} Districts · {(vsk.activeLearnersCapacity ?? 150000).toLocaleString()} User Capacity)
        </h3>
        <p className="text-[11px] text-[#5c787b]">
          Last VSK Telemetry Push: {new Date(vsk.lastSyncAt).toLocaleString()}
        </p>
      </div>
      <button
        type="button"
        onClick={() => void syncNow()}
        className="rounded-xl bg-[#087ea4] px-4 py-2 text-xs font-bold text-white hover:bg-[#066b8c]"
      >
        Sync to VSK Now
      </button>
    </UiCard>
  )
}

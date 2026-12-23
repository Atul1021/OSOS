import { useUiCopy } from '../../i18n/useUiCopy'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Database, Layers3, ShieldCheck } from 'lucide-react'
import { SimulatedBanner, StatusBadge, UiCard } from '../../components/ui/primitives'
import { PHASE2_CHECKLIST, ROUTE_INVENTORY, STEP1_AUDIT_FINDINGS } from '../../config/routes'

export function ChecklistPage() {
  const { ui, displayCopy } = useUiCopy()
  const navigate = useNavigate()

  return (
    <div className="space-y-4">
      <SimulatedBanner label={ui('ui.phase-2-engineering-readiness-step-1-audit-fixes-implementation')} />

      {/* Step 1 Audit Findings */}
      <UiCard>
        <div className="mb-3 flex items-center gap-2">
          <ShieldCheck size={17} className="text-[#087ea4]" />
          <div>
            <div className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">{ui('ui.step-1-audit')}</div>
            <h2 className="font-[Manrope] text-base font-bold text-[#173f4a]">
              {ui('ui.existing-implementation-audit-fixes-applied')}
            </h2>
          </div>
        </div>
        <div className="space-y-2 text-xs">
          {STEP1_AUDIT_FINDINGS.map((f) => (
            <div key={f.id} className="rounded-xl border border-[#e7efec] bg-[#f9fcfb] p-3">
              <div className="flex items-center justify-between">
                <b className="text-[#173f4a]">{displayCopy(f.area)}</b>
                <StatusBadge status={f.status} />
              </div>
              <div className="mt-1 text-[#738d90]">
                <b>{ui('ui.issue')}</b> {displayCopy(f.issue)}
              </div>
              <div className="mt-0.5 text-[#1f6e50]">
                <b>{ui('ui.resolution')}</b> {displayCopy(f.resolution)}
              </div>
            </div>
          ))}
        </div>
      </UiCard>

      {/* Phase 2 Checklist */}
      <UiCard>
        <div className="mb-3 flex items-center gap-2">
          <CheckCircle2 size={17} className="text-[#1f8a65]" />
          <div>
            <div className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">{ui('ui.steps-1-10')}</div>
            <h2 className="font-[Manrope] text-base font-bold text-[#173f4a]">{ui('ui.phase-2-implementation-checklist')}</h2>
          </div>
        </div>
        <div className="grid gap-2.5 md:grid-cols-2 text-xs">
          {PHASE2_CHECKLIST.map((item) => (
            <button
              key={item.step}
              type="button"
              onClick={() => navigate(item.route)}
              className="flex items-start justify-between gap-3 rounded-xl border border-[#e7efec] bg-white p-3 text-left hover:border-[#8ad2be]"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] font-bold text-[#087ea4]">{displayCopy(item.step)}</span>
                  <StatusBadge status={item.status} />
                </div>
                <div className="mt-1 font-bold text-[#173f4a]">{displayCopy(item.title)}</div>
                <p className="mt-0.5 text-[11px] text-[#6d8588]">{displayCopy(item.details)}</p>
              </div>
              <ArrowRight size={14} className="mt-1 shrink-0 text-[#087ea4]" />
            </button>
          ))}
        </div>
      </UiCard>

      {/* Route Inventory */}
      <UiCard className="overflow-x-auto p-0">
        <div className="flex items-center justify-between border-b border-[#edf2ef] px-4 py-3">
          <div className="flex items-center gap-2">
            <Layers3 size={16} className="text-[#087ea4]" />
            <h2 className="font-[Manrope] text-sm font-bold text-[#173f4a]">
              {ui('ui.complete-application-route-inventory')}{displayCopy(ROUTE_INVENTORY.length)} {' '}{ui('ui.routes')}
            </h2>
          </div>
        </div>
        <table className="w-full min-w-[680px] text-left text-xs">
          <thead className="bg-[#f8fbfa] text-[10px] font-bold text-[#7e9698] uppercase">
            <tr>
              <th className="px-4 py-2.5">{ui('ui.route-path')}</th>
              <th className="px-4 py-2.5">{ui('ui.area')}</th>
              <th className="px-4 py-2.5">{ui('masters.description')}</th>
              <th className="px-4 py-2.5">{ui('ui.scope-access')}</th>
              <th className="px-4 py-2.5 text-right">{ui('pilot.open')}</th>
            </tr>
          </thead>
          <tbody>
            {ROUTE_INVENTORY.map((r) => (
              <tr key={r.path} className="border-t border-[#f1f5f3] hover:bg-[#f8fcfb]">
                <td className="px-4 py-2.5 font-mono text-[11px] font-semibold text-[#087ea4]">{displayCopy(r.path)}</td>
                <td className="px-4 py-2.5 font-semibold">{displayCopy(r.area)}</td>
                <td className="px-4 py-2.5 text-[#4e6d70]">{displayCopy(r.description)}</td>
                <td className="px-4 py-2.5 text-[#6d8588]">{displayCopy(r.access)}</td>
                <td className="px-4 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => navigate(r.path)}
                    className="rounded border border-[#dce8e4] px-2 py-0.5 text-[11px] font-semibold text-[#087ea4] hover:bg-[#eef7f4]"
                  >
                    {ui('ui.visit')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </UiCard>

      {/* Future Backend Integration Readiness */}
      <UiCard className="text-xs">
        <div className="flex items-center gap-2">
          <Database size={16} className="text-[#087ea4]" />
          <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">
            {ui('ui.node-js-express-js-prisma-orm-postgresql-readiness')}
          </h3>
        </div>
        <p className="mt-1.5 text-[#5c787b]">
          {ui('ui.all-phase-2-data-queries-are-abstracted-via')}{' '} <code>{ui('ui.prismareadygovservice')}</code> {' '}{ui('ui.in')}{' '}
          <code>{ui('ui.src-services-govservice-ts')}</code> {' '}{ui('auth.and')}{' '} <code>{ui('ui.src-types-gov-ts')}</code>{ui('ui.wrapped-with')}{' '}
          <code>{ui('ui.tanstack-query')}</code> {' '}{ui('auth.and')}{' '} <code>{ui('ui.zustand')}</code>{ui('ui.switching-from-mock-adapters-to-rest-postgresql-endpoints-requires')}
        </p>
      </UiCard>
    </div>
  )
}

import { Check } from 'lucide-react'

export interface WizardStepItem {
  id: number
  title: string
}

interface WizardStepRailProps {
  steps: readonly WizardStepItem[]
  currentStep: number
  onStepSelect?: (stepId: number) => void
}

/**
 * Modern, responsive vertical step timeline (desktop) / compact horizontal stepper (mobile)
 * for embedded registration modals.
 */
export function WizardStepRail({ steps, currentStep, onStepSelect }: WizardStepRailProps) {
  const progressPct = Math.round((currentStep / Math.max(1, steps.length)) * 100)

  return (
    <aside className="flex w-full shrink-0 flex-col justify-between border-b border-[#dce8e4] bg-gradient-to-b from-[#f6fbf9] to-[#eff7f4] p-3.5 md:w-56 md:border-r md:border-b-0 md:p-4">
      <div>
        {/* Mobile compact header + progress */}
        <div className="mb-2.5 flex items-center justify-between md:hidden">
          <span className="text-[11px] font-semibold tracking-wider text-[#0B7A75] uppercase">
            Step {currentStep} of {steps.length}
          </span>
          <span className="text-[11px] font-medium text-[#5c7376]">{progressPct}%</span>
        </div>

        {/* Desktop timeline header */}
        <div className="mb-3 hidden items-center justify-between px-1 md:flex">
          <span className="text-[10px] font-bold tracking-wider text-[#5c7376] uppercase">Progress</span>
          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#0B7A75] ring-1 ring-[#dce8e4]">
            {currentStep}/{steps.length}
          </span>
        </div>

        <nav aria-label="Registration steps" className="relative flex gap-2 overflow-x-auto pb-1 md:flex-col md:gap-1.5 md:overflow-visible md:pb-0">
          {steps.map((s, idx) => {
            const active = currentStep === s.id
            const completed = currentStep > s.id
            const clickable = completed && Boolean(onStepSelect)
            const isLast = idx === steps.length - 1

            return (
              <div key={s.id} className="relative flex shrink-0 items-stretch md:w-full">
                {/* Vertical connector line (desktop) */}
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute top-8 left-[21px] hidden h-[calc(100%-14px)] w-[1.5px] md:block ${
                      completed ? 'bg-[#0B7A75]/45' : 'bg-[#d5e3df]'
                    }`}
                  />
                )}

                <button
                  type="button"
                  disabled={!clickable}
                  onClick={() => {
                    if (clickable) onStepSelect?.(s.id)
                  }}
                  className={`group relative flex items-center gap-3 rounded-xl px-2.5 py-2 text-left transition outline-none focus-visible:ring-2 focus-visible:ring-[#0B7A75]/30 md:w-full ${
                    active
                      ? 'bg-white text-[#173f4a] shadow-xs ring-1 ring-[#0B7A75]/25'
                      : completed
                        ? 'cursor-pointer text-[#173f4a] hover:bg-white/70'
                        : 'cursor-default text-[#7b9497]'
                  }`}
                >
                  <span
                    className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold transition ${
                      active
                        ? 'bg-[#0B7A75] text-white shadow-2xs ring-4 ring-[#e7f6f1]'
                        : completed
                          ? 'bg-[#0B7A75] text-white'
                          : 'border border-[#cddcd8] bg-white text-[#6e8a8d]'
                    }`}
                  >
                    {completed ? <Check size={12} strokeWidth={2.75} /> : s.id}
                  </span>

                  <div className="min-w-0">
                    <div
                      className={`whitespace-nowrap text-xs font-medium md:whitespace-normal ${
                        active ? 'font-semibold text-[#0B7A75]' : completed ? 'text-[#173f4a]' : 'text-[#6e8a8d]'
                      }`}
                    >
                      {s.title}
                    </div>
                  </div>
                </button>
              </div>
            )
          })}
        </nav>
      </div>

      {/* Desktop bottom progress bar */}
      <div className="mt-4 hidden border-t border-[#dce8e4] pt-3 md:block">
        <div className="flex items-center justify-between text-[11px] font-medium text-[#5c7376]">
          <span>Completion</span>
          <span className="font-semibold text-[#0B7A75]">{progressPct}%</span>
        </div>
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#dce8e4]">
          <div
            className="h-full rounded-full bg-[#0B7A75] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>
    </aside>
  )
}

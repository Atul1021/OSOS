import { useState, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

export interface WorkspaceTabItem {
  key: string
  label: string
  icon?: LucideIcon
  content: ReactNode
}

interface TabbedWorkspaceProps {
  title?: string
  subtitle?: string
  tabs: WorkspaceTabItem[]
  initialTab?: string
}

export function TabbedWorkspace({ title, subtitle, tabs, initialTab }: TabbedWorkspaceProps) {
  const [activeKey, setActiveKey] = useState(initialTab ?? tabs[0]?.key ?? '')
  const current = tabs.find((t) => t.key === activeKey) ?? tabs[0]

  return (
    <div className="space-y-4">
      {(title || subtitle) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            {title && <h1 className="text-lg font-bold text-[#173f4a]">{title}</h1>}
            {subtitle && <p className="text-xs text-[#5c7376]">{subtitle}</p>}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#f1f5f4] p-1.5">
        {tabs.map((tab) => {
          const active = tab.key === current?.key
          const Icon = tab.icon
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveKey(tab.key)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs transition cursor-pointer ${
                active
                  ? 'bg-white font-semibold text-[#173f4a] shadow-xs'
                  : 'font-medium text-[#5c7376] hover:text-[#173f4a]'
              }`}
            >
              {Icon && <Icon size={14} className={active ? 'text-[#0c7a72]' : ''} />}
              {tab.label}
            </button>
          )
        })}
      </div>

      <div>{current?.content}</div>
    </div>
  )
}

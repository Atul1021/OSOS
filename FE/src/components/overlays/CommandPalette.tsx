import { useUiCopy } from '../../i18n/useUiCopy'
import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight, Building2, FileText, Home, Search, Sparkles } from 'lucide-react'
import { routeForLink } from '../../config/roles'
import { useGovStore } from '../../store/useGovStore'
import type { RoleDefinition } from '../../types/gov'

export function CommandPalette({
  close,
  role,
  go,
  openAssistant,
}: {
  close: () => void
  role: RoleDefinition
  go: (path: string) => void
  openAssistant: () => void
}) {
  const { ui, displayCopy } = useUiCopy()
  const [query, setQuery] = useState('')
  const [activeIdx, setActiveIdx] = useState(0)
  const schools = useGovStore((s) => s.schools)
  const programmes = useGovStore((s) => s.programmes)

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    const baseEntries = [
      {
        id: 'overview',
        name: 'Overview / Dashboard',
        sub: `${role.label} workspace`,
        kind: 'action' as const,
        path: `${role.base}/dashboard`,
      },
      {
        id: 'ai',
        name: 'Ask your AI companion',
        sub: 'Simulated contextual learning & MIS helper',
        kind: 'ai' as const,
        path: '',
      },
    ]

    const pageEntries = role.groups.flatMap((g) =>
      g.links.map((link) => ({
        id: `pg-${link}`,
        name: link,
        sub: `${role.label} · ${g.label}`,
        kind: 'page' as const,
        path: routeForLink(role, link),
      })),
    )

    const schoolEntries = schools.map((s) => ({
      id: `sch-${s.id}`,
      name: s.name,
      sub: `UDISE+ ${s.udiseCode} · ${s.readinessStatus}`,
      kind: 'school' as const,
      path: `${role.category === 'government' || role.id === 'school' ? role.base : '/app/department'}/school-registry?school=${s.id}`,
    }))

    const progEntries = programmes.map((p) => ({
      id: `prg-${p.id}`,
      name: p.name,
      sub: `${p.code} · ${p.implementationPct}% implemented`,
      kind: 'page' as const,
      path: `${role.category === 'government' ? role.base : '/app/department'}/programmes`,
    }))

    const all = [...baseEntries, ...pageEntries, ...schoolEntries, ...progEntries]
    if (!q) return all.slice(0, 8)
    return all
      .filter((item) => item.name.toLowerCase().includes(q) || item.sub.toLowerCase().includes(q))
      .slice(0, 10)
  }, [query, role, schools, programmes])

  const triggerItem = (item: (typeof results)[number]) => {
    if (item.kind === 'ai') {
      close()
      openAssistant()
      return
    }
    go(item.path)
    close()
  }

  return (
    <motion.div
      className="command-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={close}
    >
      <motion.div
        className="command-modal"
        initial={{ opacity: 0, y: -12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -8 }}
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setActiveIdx((i) => (results.length ? (i + 1) % results.length : 0))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActiveIdx((i) => (results.length ? (i - 1 + results.length) % results.length : 0))
          } else if (e.key === 'Enter' && results[activeIdx]) {
            e.preventDefault()
            triggerItem(results[activeIdx])
          }
        }}
      >
        <div className="command-search">
          <Search size={18} />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActiveIdx(0)
            }}
            placeholder={ui('ui.search-pages-udise-codes-schools-programmes')}
          />
          <kbd>{ui('ui.esc')}</kbd>
        </div>
        <div className="command-results max-h-[380px] overflow-y-auto">
          <span className="command-section">
            {ui('ui.results')}{' '} <span>{displayCopy(role.label)}</span>
          </span>
          {results.map((e, idx) => (
            <button
              key={e.id}
              className="command-result"
              style={idx === activeIdx ? { background: '#eef8f4' } : undefined}
              onMouseEnter={() => setActiveIdx(idx)}
              onClick={() => triggerItem(e)}
            >
              <span className={`command-result-icon ${e.kind === 'ai' ? 'ai-result' : ''}`}>
                {e.kind === 'ai' ? (
                  <Sparkles size={15} />
                ) : e.kind === 'school' ? (
                  <Building2 size={15} />
                ) : e.id === 'overview' ? (
                  <Home size={15} />
                ) : (
                  <FileText size={15} />
                )}
              </span>
              <span>
                <b>{displayCopy(e.name)}</b>
                <small>{displayCopy(e.sub)}</small>
              </span>
              <ArrowRight size={14} />
            </button>
          ))}
          {!results.length && <div className="empty-command">{ui('ui.no-matches-found-try-another-search')}</div>}
        </div>
        <div className="command-foot">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> {' '}{ui('ui.to-navigate')}
          </span>
          <span>
            <kbd>↵</kbd> {' '}{ui('ui.to-open')}
          </span>
          <span>{ui('ui.shikshiva-ai-tutor-command-menu')}</span>
        </div>
      </motion.div>
    </motion.div>
  )
}

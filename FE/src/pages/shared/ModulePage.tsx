import { useUiCopy } from '../../i18n/useUiCopy'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  BookOpen,
  BrainCircuit,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Layers3,
  MoreHorizontal,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { getRoleById } from '../../config/roles'
import { downloadCsv } from '../../lib/utils'
import { useAppStore } from '../../store/useAppStore'

export function ModulePage({ page }: { page: string }) {
  const { ui, displayCopy } = useUiCopy()
  const navigate = useNavigate()
  const roleId = useAppStore((s) => s.roleId)
  const notify = useAppStore((s) => s.notify)
  const setModal = useAppStore((s) => s.setModal)
  const role = getRoleById(roleId)

  const overview = page === 'Overview' || page === 'Academic Overview'
  const [filter, setFilter] = useState('')
  const [filterMode, setFilterMode] = useState('All')

  const rows = useMemo(() => getRows(page, role.id), [page, role.id])
  const filtered = rows.filter((r) => {
    const matchesSearch = Object.values(r).join(' ').toLowerCase().includes(filter.toLowerCase())
    const matchesMode =
      filterMode === 'All' ||
      (filterMode === 'Needs attention' && r.status.toLowerCase().includes('need')) ||
      (filterMode === 'Recent' && (r.updated === 'Today' || r.updated === 'Yesterday'))
    return matchesSearch && matchesMode
  })

  const heading = overview
    ? role.id === 'teacher'
      ? 'Your classroom, at a glance.'
      : role.id === 'parent'
        ? 'A clearer view of their learning.'
        : `Welcome to your ${role.label.toLowerCase()} workspace.`
    : page

  return (
    <div className="module-content">
      {overview ? (
        <section className="overview-banner">
          <div>
            <span className="hero-label">
              <i className="live-pulse" /> {' '}{ui('ui.ocean-intelligence')}
            </span>
            <h2>{displayCopy(heading)}</h2>
            <p>{ui('ui.thoughtful-insights-and-practical-next-steps-connected-to-the')}</p>
            <button
              className="button-white"
              onClick={() => navigate('/app/department/school-registry')}
            >
              {ui('ui.open-school-registry')}{' '} <ArrowRight size={15} />
            </button>
          </div>
          <div className="overview-banner-art">
            <div className="overview-orb">
              <Sparkles size={33} />
            </div>
            <span className="overview-bubble bubble-a">
              <Users size={17} />
              <b>28</b>
              <small>{ui('ui.learners-2')}</small>
            </span>
            <span className="overview-bubble bubble-b">
              <TrendingUp size={17} />
              <b>+8%</b>
              <small>{ui('ui.this-month')}</small>
            </span>
          </div>
        </section>
      ) : (
        <div className="module-intro">
          <div>
            <span className="section-kicker">{role.label.toUpperCase()} {' '}{ui('ui.shikshiva-ai')}</span>
            <p>{ui('ui.explore-manage-and-take-action-on')}{' '} {page.toLowerCase()} {' '}{ui('ui.across-your-learning-workspace')}</p>
          </div>
          <button
            className="button-primary"
            onClick={() => setModal(`Create ${page.replace(/s$/, '')}`)}
          >
            <Plus size={16} /> {' '}{ui('ui.create-new')}
          </button>
        </div>
      )}

      <div className="metric-grid">
        {(overview ? overviewMetrics(role.id) : contextualMetrics(page)).map((m, i) => (
          <div className="metric-card" key={m.label}>
            <span className={`metric-icon metric-${i % 4}`}>
              <m.icon size={17} />
            </span>
            <small>{displayCopy(m.label)}</small>
            <b>{displayCopy(m.value)}</b>
            <span className="metric-trend">{displayCopy(m.trend)}</span>
          </div>
        ))}
      </div>

      <div className="module-columns">
        <section className="panel table-panel">
          <div className="panel-heading table-heading">
            <div>
              <span className="section-kicker">{overview ? ui('ui.a-useful-place-to-start') : ui('ui.workspace')}</span>
              <h3>{overview ? displayCopy(role.id === 'teacher' ? 'Classroom activity' : 'Recent activity') : ui('ui.value1-overview-2', { value1: page })}</h3>
            </div>
            <button
              className="select-small"
              onClick={() => setFilterMode(filterMode === 'All' ? 'Recent' : 'All')}
            >
              {displayCopy(filterMode)} <ChevronDown size={13} />
            </button>
          </div>

          <div className="table-tools">
            <label className="table-search">
              <Search size={15} />
              <input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder={ui('ui.search-value1', { value1: page.toLowerCase() })}
              />
            </label>
            <button
              className="filter-button"
              onClick={() => setFilterMode(filterMode === 'All' ? 'Needs attention' : 'All')}
            >
              <Settings2 size={15} /> {filterMode === 'Needs attention' ? ui('ui.show-all') : ui('ui.needs-attention')}
            </button>
            <button
              className="filter-button"
              onClick={() => {
                downloadCsv(
                  `${page.toLowerCase().replace(/\s+/g, '_')}.csv`,
                  ['Name', 'Details', 'Type', 'Status', 'Updated'],
                  filtered.map((r) => [r.name, r.sub, r.type, r.status, r.updated]),
                )
                notify(ui('ui.csv-export-downloaded'))
              }}
            >
              <Download size={15} />
              <span>{ui('ui.export')}</span>
            </button>
          </div>

          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{ui('ui.name-2')}</th>
                  <th>{ui('ui.type-2')}</th>
                  <th>{ui('ui.status')}</th>
                  <th>{ui('ui.updated-2')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.length ? (
                  filtered.map((r, i) => (
                    <tr key={`${r.name}-${i}`} onClick={() => setModal(`${r.name} details`)}>
                      <td>
                        <span className={`table-avatar ta-${i % 4}`}>{r.name.slice(0, 1)}</span>
                        <span className="table-name">
                          <b>{displayCopy(r.name)}</b>
                          <small>{displayCopy(r.sub)}</small>
                        </span>
                      </td>
                      <td>{displayCopy(r.type)}</td>
                      <td>
                        <span className={`status-pill ${r.status.toLowerCase().replace(/\s/g, '-')}`}>
                          <i />
                          {displayCopy(r.status)}
                        </span>
                      </td>
                      <td>{displayCopy(r.updated)}</td>
                      <td>
                        <button
                          className="row-more"
                          aria-label={ui('ui.open-row-actions')}
                          onClick={(e) => {
                            e.stopPropagation()
                            setModal(`${r.name} actions`)
                          }}
                        >
                          <MoreHorizontal size={17} />
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5}>
                      <div className="empty-search">
                        <Search size={19} />
                        <b>{ui('ui.no-matches-yet')}</b>
                        <span>{ui('ui.try-a-different-search-or-filter-mode')}</span>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="table-pagination">
            <span>
              {ui('ui.showing')}{' '} {filtered.length ? 1 : 0}–{displayCopy(filtered.length)} {' '}{ui('ui.of')}{' '} {displayCopy(rows.length)} {' '}{ui('ui.items')}
            </span>
            <div>
              <button onClick={() => notify(ui('ui.you-are-on-the-first-page'))}>
                <ChevronLeft size={15} />
              </button>
              <b>1</b>
              <button onClick={() => notify(ui('ui.all-demo-records-displayed'))}>
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        </section>

        <aside className="module-aside">
          <section className="panel insight-panel">
            <div className="panel-heading">
              <div>
                <span className="section-kicker">{ui('ui.a-thoughtful-nudge')}</span>
                <h3>{ui('ui.worth-a-closer-look')}</h3>
              </div>
              <span className="ai-chip">
                <Sparkles size={12} /> {' '}{ui('ui.simulated-insight')}
              </span>
            </div>
            <div className="insight-content">
              <span className="insight-illustration">
                <BrainCircuit size={22} />
              </span>
              <b>{displayCopy(insightFor(role.id, page).title)}</b>
              <p>{displayCopy(insightFor(role.id, page).text)}</p>
              <button
                className="text-link"
                onClick={() => notify(ui('ui.simulated-insight-preview-review-evidence-before-acting'))}
              >
                {ui('ui.explore-insight')}{' '} <ArrowRight size={14} />
              </button>
            </div>
            <div className="simulated-note">
              <Sparkles size={12} /> {' '}{ui('ui.simulated-insight-review-before-acting')}
            </div>
          </section>

          <section className="panel quick-panel">
            <div className="panel-heading">
              <div>
                <span className="section-kicker">{ui('ui.keep-things-moving')}</span>
                <h3>{ui('ui.quick-actions')}</h3>
              </div>
            </div>
            <div className="quick-actions">
              {quickActions(role.id).map((q, i) => (
                <button key={q.label} onClick={() => setModal(q.label)}>
                  <span className={`quick-icon qi-${i % 4}`}>
                    <q.icon size={16} />
                  </span>
                  <span>
                    <b>{displayCopy(q.label)}</b>
                    <small>{displayCopy(q.sub)}</small>
                  </span>
                  <ChevronRight size={15} />
                </button>
              ))}
            </div>
          </section>
        </aside>
      </div>

      <section className="panel workflow-panel">
        <div className="panel-heading">
          <div>
            <span className="section-kicker">{ui('ui.connected-workflow')}</span>
            <h3>{displayCopy(workflowFor(role.id).title)}</h3>
          </div>
          <button className="text-link" onClick={() => setModal(workflowFor(role.id).title)}>
            {ui('ui.open-workflow')}{' '} <ArrowRight size={14} />
          </button>
        </div>
        <div className="workflow-steps">
          {workflowFor(role.id).steps.map((s, i) => (
            <div className={`workflow-step ${i === 0 ? 'step-done' : ''}`} key={s}>
              <span>{i === 0 ? <Check size={14} /> : i + 1}</span>
              <b>{displayCopy(s)}</b>
              {i < workflowFor(role.id).steps.length - 1 && <i />}
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

function getRows(page: string, role: string) {
  if (page.toLowerCase().includes('student'))
    return [
      { name: 'Cohort Group A (Anonymized)', sub: 'Grade 6 · Section A', type: 'Cohort', status: 'On track', updated: 'Today' },
      { name: 'Cohort Group B (Anonymized)', sub: 'Grade 6 · Section A', type: 'Cohort', status: 'Needs support', updated: 'Today' },
      { name: 'Cohort Group C (Anonymized)', sub: 'Grade 6 · Section B', type: 'Cohort', status: 'On track', updated: 'Yesterday' },
      { name: 'Bridge Numeracy Batch', sub: 'Grade 5 · Remedial', type: 'Cohort', status: 'In progress', updated: 'Oct 12' },
    ]
  if (role === 'student')
    return [
      { name: 'Fractions & decimals', sub: 'Mathematics · Chapter 4', type: 'Learning path', status: 'In progress', updated: 'Today' },
      { name: 'Living systems', sub: 'Science · Chapter 2', type: 'Lesson', status: 'Available', updated: 'Yesterday' },
      { name: 'Story elements', sub: 'English · Chapter 6', type: 'Practice', status: 'Mastered', updated: 'Oct 12' },
      { name: 'Equivalent fractions', sub: 'Mathematics · Competency', type: 'Skill', status: 'Needs practice', updated: 'Oct 11' },
    ]
  if (role === 'parent')
    return [
      { name: 'Learner A (Demo Family View)', sub: 'Grade 6 · Govt Model School', type: 'Learner', status: 'On track', updated: 'Today' },
      { name: 'Weekly learning summary', sub: 'A look at this week', type: 'Progress', status: 'Ready', updated: 'Today' },
      { name: 'Science check-in', sub: 'Tomorrow · 10 questions', type: 'Assessment', status: 'Upcoming', updated: 'Yesterday' },
      { name: 'Fraction practice', sub: 'Suggested 8-minute activity', type: 'Recommendation', status: 'Available', updated: 'Oct 12' },
    ]
  if (role === 'academic')
    return [
      { name: 'Grade 6 Mathematics', sub: 'Curriculum · Version 2.1', type: 'Curriculum', status: 'In review', updated: 'Today' },
      { name: 'Living systems', sub: 'Science · 8 competencies', type: 'Course', status: 'Published', updated: 'Yesterday' },
      { name: 'Fractions question set', sub: 'Mathematics · 24 questions', type: 'Question bank', status: 'Draft', updated: 'Oct 12' },
      { name: 'Grade 7 Science', sub: 'Curriculum compiler · Draft', type: 'AI draft', status: 'Needs review', updated: 'Oct 11' },
    ]
  return [
    {
      name: role === 'teacher' ? 'Grade 6 · Section A' : 'PM SHRI Govt Model High School',
      sub: role === 'teacher' ? 'Mathematics · 28 learners' : 'UDISE+ 33150100101 · 2024–25',
      type: role === 'teacher' ? 'Class' : 'School',
      status: 'On track',
      updated: 'Today',
    },
    {
      name: role === 'teacher' ? 'Fractions intervention' : 'FLN Mission Outcomes Review',
      sub: 'Evidence-based learning support',
      type: 'Intervention',
      status: 'In progress',
      updated: 'Today',
    },
    {
      name: role === 'teacher' ? 'Science assessment' : 'Academic session 2024–25',
      sub: 'Scheduled learning activity',
      type: 'Assessment',
      status: 'Upcoming',
      updated: 'Yesterday',
    },
    {
      name: role === 'teacher' ? 'Bridge Group B' : 'Weekly learning report',
      sub: 'Recent progress and recommended action',
      type: 'Progress',
      status: 'Needs review',
      updated: 'Oct 12',
    },
  ]
}

function overviewMetrics(role: string) {
  const sets: Record<string, { label: string; value: string; trend: string; icon: LucideIcon }[]> = {
    teacher: [
      { label: 'MY LEARNERS', value: '84', trend: 'Across 3 classes', icon: Users },
      { label: 'MASTERY ON TRACK', value: '76%', trend: '↑ 8% this month', icon: Target },
      { label: 'TO REVIEW', value: '12', trend: '3 need attention', icon: FileText },
      { label: 'UPCOMING', value: '4', trend: 'Next 7 days', icon: CalendarDays },
    ],
    parent: [
      { label: 'LEARNING THIS WEEK', value: '6.4h', trend: '↑ 45 min vs last week', icon: BookOpen },
      { label: 'SKILLS GROWING', value: '18', trend: '3 new this month', icon: Target },
      { label: 'ATTENDANCE', value: '96%', trend: 'Looking good', icon: CalendarDays },
      { label: 'UP NEXT', value: '1', trend: 'Science · Tomorrow', icon: FileText },
    ],
    academic: [
      { label: 'CURRICULA', value: '12', trend: '3 in review', icon: BookOpen },
      { label: 'COMPETENCIES', value: '248', trend: 'Across 6 subjects', icon: Target },
      { label: 'CONTENT TO REVIEW', value: '18', trend: '5 recently submitted', icon: FileText },
      { label: 'PUBLISHED COURSES', value: '34', trend: '↑ 4 this term', icon: Layers3 },
    ],
  }
  return (
    sets[role] ?? [
      { label: 'LEARNERS', value: '4,120', trend: 'Across 10 govt schools', icon: Users },
      { label: 'MASTERY ON TRACK', value: '74%', trend: '↑ 6% this month', icon: Target },
      { label: 'NEEDS ATTENTION', value: '2', trend: 'Readiness checks', icon: Activity },
      { label: 'ACTIVE THIS WEEK', value: '88%', trend: '↑ 3% this month', icon: TrendingUp },
    ]
  )
}

function contextualMetrics(page: string) {
  const l = page.toLowerCase()
  if (l.includes('gap') || l.includes('intervention'))
    return [
      { label: 'ACTIVE CASES', value: '24', trend: '8 new this week', icon: Activity },
      { label: 'IN PROGRESS', value: '16', trend: 'Across 4 competencies', icon: TrendingUp },
      { label: 'READY TO REVIEW', value: '5', trend: 'Reassessment evidence', icon: FileText },
      { label: 'RESOLVED THIS TERM', value: '38', trend: '↑ 12% from last term', icon: Check },
    ]
  if (l.includes('assessment') || l.includes('assignment'))
    return [
      { label: 'UPCOMING', value: '8', trend: 'Next 14 days', icon: CalendarDays },
      { label: 'IN PROGRESS', value: '12', trend: 'Across classes', icon: Activity },
      { label: 'TO REVIEW', value: '18', trend: '5 need attention', icon: FileText },
      { label: 'COMPLETED', value: '64', trend: 'This academic session', icon: Check },
    ]
  return [
    { label: 'TOTAL RECORDS', value: '128', trend: 'Across workspace', icon: Layers3 },
    { label: 'ACTIVE', value: '96', trend: '↑ 8 this month', icon: Activity },
    { label: 'NEEDS REVIEW', value: '12', trend: 'Requires attention', icon: FileText },
    { label: 'COMPLETED', value: '84%', trend: '↑ 6% this term', icon: Check },
  ]
}

function insightFor(role: string, page: string) {
  if (role === 'teacher')
    return {
      title: 'A few learners may benefit from a different angle.',
      text: 'Recent fraction practice suggests a small group could use a visual model before moving ahead. Review the evidence and decide what works for your class.',
    }
  if (role === 'parent')
    return {
      title: 'A little practice could make tomorrow easier.',
      text: 'A short, low-pressure review of equivalent fractions may help your learner feel ready for the upcoming science check-in.',
    }
  if (page.toLowerCase().includes('curriculum'))
    return {
      title: 'A draft is ready for academic review.',
      text: 'The competency map has suggested prerequisite links to verify before publishing.',
    }
  return {
    title: 'Small, focused steps make a difference.',
    text: 'A closer look at recent activity can help identify the next useful action. Simulated data only.',
  }
}

function quickActions(role: string) {
  if (role === 'teacher')
    return [
      { label: 'Plan a lesson', sub: 'Start with a competency', icon: Plus },
      { label: 'Review student progress', sub: 'See recent learning evidence', icon: Users },
      { label: 'Create an intervention', sub: 'Set up focused support', icon: Target },
    ]
  if (role === 'academic')
    return [
      { label: 'Add curriculum', sub: 'Create or upload a draft', icon: Plus },
      { label: 'Review content', sub: 'Check submitted materials', icon: FileText },
      { label: 'Open knowledge graph', sub: 'Explore competency links', icon: BrainCircuit },
    ]
  return [
    { label: 'View learning report', sub: 'Explore recent outcomes', icon: TrendingUp },
    { label: 'Manage workspace', sub: 'Settings and permissions', icon: Settings2 },
  ]
}

function workflowFor(role: string) {
  if (role === 'teacher')
    return {
      title: 'From evidence to meaningful support',
      steps: ['Notice a learning need', 'Explore evidence', 'Plan an intervention', 'Check progress', 'Review mastery'],
    }
  if (role === 'academic')
    return {
      title: 'From curriculum draft to classroom-ready',
      steps: ['Upload source', 'Review competencies', 'Create learning content', 'Academic approval', 'Publish to learners'],
    }
  if (role === 'parent')
    return {
      title: 'Stay connected to learning',
      steps: ['See weekly progress', 'Explore strengths', 'Review recommendations', 'Connect with teacher'],
    }
  return {
    title: 'A complete learning journey',
    steps: ['Discover learning needs', 'Build a learning path', 'Practice together', 'Verify mastery', 'Celebrate progress'],
  }
}

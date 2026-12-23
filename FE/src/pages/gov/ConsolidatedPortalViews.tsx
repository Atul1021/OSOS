import { useUiCopy } from '../../i18n/useUiCopy'
import { useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { BookOpenCheck, BrainCircuit, CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react'
import { HierarchyPage } from './HierarchyPage'
import { MasterManagementPage } from './MasterManagementPage'
import { OperationsPage } from './OperationsPage'
import { RoleManagementPage } from './RoleManagementPage'
import { SchoolRegistryPage } from './SchoolRegistryPage'
import { useAppStore } from '../../store/useAppStore'
import { portalFetch } from '../../services/portalClient'

const FLN_DISTRICT_DATA = [
  { district: 'Bhopal', wcpm: 62, accuracy: 86, numeracy: 78 },
  { district: 'Indore', wcpm: 66, accuracy: 89, numeracy: 82 },
  { district: 'Satpura', wcpm: 48, accuracy: 74, numeracy: 65 },
  { district: 'Ujjain', wcpm: 58, accuracy: 81, numeracy: 73 },
]

export function FlnMonitoringPage() {
  const { ui, displayCopy } = useUiCopy()
  const [grade, setGrade] = useState('All Grades (1–5)')
  const [lang, setLang] = useState('All Languages')

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
        <div>
          <span className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">
            {ui('ui.fln-monitoring-zero-pii-aggregated')}
          </span>
          <h2 className="font-[Manrope] text-lg font-extrabold text-[#173f4a]">
            {ui('ui.foundational-literacy-orf-numeracy')}
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
            className="rounded-xl border border-[#dce8e5] bg-[#f8fbfa] px-3 py-1.5 text-xs font-bold text-[#173f4a]"
          >
            <option>{ui('ui.all-grades-1-5')}</option>
            <option>{ui('ui.grade-3')}</option>
            <option>{ui('ui.grade-4')}</option>
            <option>{ui('ui.grade-5')}</option>
          </select>
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value)}
            className="rounded-xl border border-[#dce8e5] bg-[#f8fbfa] px-3 py-1.5 text-xs font-bold text-[#173f4a]"
          >
            <option>{ui('ui.all-languages')}</option>
            <option>{ui("languageName")}</option>
            <option>{ui('ui.hindi')}</option>
            <option>{ui('ui.odia')}</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Average WCPM', val: '58.5', sub: 'Target: 65 WCPM' },
          { label: 'Reading Accuracy', val: '82.5%', sub: 'Teacher-reviewed: 74%' },
          { label: 'Numeracy Competency', val: '74.5%', sub: 'Arithmetic & Place Value' },
          { label: 'ASR WCPM Agreement', val: '91%', sub: 'Within ±5 WCPM of human' },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
            <div className="text-[11px] font-semibold text-[#758d90]">{displayCopy(k.label)}</div>
            <div className="mt-1 font-[Manrope] text-2xl font-extrabold text-[#087ea4]">{displayCopy(k.val)}</div>
            <div className="mt-0.5 text-[11px] text-[#5c787b]">{displayCopy(k.sub)}</div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="font-[Manrope] text-sm font-bold text-[#173f4a]">
            {ui('ui.district-wise-reading-wcpm-accuracy-vs-numeracy')}{displayCopy(grade)} · {displayCopy(lang)})
          </h3>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#eaf7f2] px-2.5 py-0.5 text-[10px] font-bold text-[#087ea4]">
            <BookOpenCheck size={12} /> {' '}{ui('ui.small-groups-suppressed')}
          </span>
        </div>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={FLN_DISTRICT_DATA}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e8efed" />
              <XAxis dataKey="district" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="wcpm" name="Avg WCPM" fill="#087ea4" radius={[4, 4, 0, 0]} />
              <Bar dataKey="accuracy" name="Reading Accuracy %" fill="#00bfa6" radius={[4, 4, 0, 0]} />
              <Bar dataKey="numeracy" name="Numeracy %" fill="#6366f1" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  )
}

export function SchoolsConsolidatedView() {
  const { ui } = useUiCopy()
  const [tab, setTab] = useState<'registry' | 'hierarchy'>('registry')
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#e5eeec] bg-white px-4 py-3 shadow-xs">
        <span className="text-xs font-bold text-[#173f4a]">{ui('ui.schools-geographic-hierarchy')}</span>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setTab('registry')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold ${tab === 'registry' ? 'bg-[#087ea4] text-white' : 'bg-[#f6faf9] text-[#5b7477]'}`}
          >
            {ui('ui.school-registry-dossier')}
          </button>
          <button
            type="button"
            onClick={() => setTab('hierarchy')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold ${tab === 'hierarchy' ? 'bg-[#087ea4] text-white' : 'bg-[#f6faf9] text-[#5b7477]'}`}
          >
            {ui('ui.7-level-hierarchy')}
          </button>
        </div>
      </div>
      {tab === 'registry' ? <SchoolRegistryPage /> : <HierarchyPage />}
    </div>
  )
}

export function AdministrationConsolidatedView() {
  const { ui, displayCopy } = useUiCopy()
  const [tab, setTab] = useState<'readiness' | 'training' | 'devices' | 'approvals' | 'quality' | 'roles'>('readiness')
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#e5eeec] bg-white px-4 py-3 shadow-xs">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#173f4a]">
          <ShieldCheck size={15} className="text-[#087ea4]" /> {' '}{ui('ui.administration-operational-modules')}
        </span>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['readiness', 'Readiness'],
              ['training', 'Training'],
              ['devices', 'Devices'],
              ['approvals', 'Approvals'],
              ['quality', 'Data Quality'],
              ['roles', 'Roles & Scope'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
                tab === id ? 'bg-[#087ea4] text-white' : 'bg-[#f6faf9] text-[#5b7477]'
              }`}
            >
              {displayCopy(label)}
            </button>
          ))}
        </div>
      </div>
      {tab === 'roles' ? <RoleManagementPage /> : <OperationsPage key={tab} initialSection={tab} />}
    </div>
  )
}

export function CurriculumAndContentPage() {
  const { ui, displayCopy } = useUiCopy()
  const [tab, setTab] = useState('Subjects & Chapters')
  const tabs = ['Education Boards', 'Grades & Subjects', 'Chapters & Topics', 'Competencies', 'Question Bank', 'Reading Passages']
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
        <span className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">{ui('ui.platform-admin-curriculum')}</span>
        <h2 className="font-[Manrope] text-lg font-extrabold text-[#173f4a]">{ui('ui.curriculum-approved-content-library')}</h2>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {tabs.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
                tab === t ? 'bg-[#087ea4] text-white' : 'bg-[#f6faf9] text-[#5b7477]'
              }`}
            >
              {displayCopy(t)}
            </button>
          ))}
        </div>
      </div>
      <SiosContentApprovalWorkflow />
      <MasterManagementPage />
    </div>
  )
}

interface ContentWorkflowItem {
  id: string
  subject: string
  lessonCount: number
  sampleTitle: string
  durationMins: number
  reviewStage: 'STORYBOARD' | 'SCRIPTING' | 'CONTENT_DRAFT' | 'FINAL_APPROVED'
  slaDays: number
}

function SiosContentApprovalWorkflow() {
  const notify = useAppStore((s) => s.notify)
  const [items, setItems] = useState<ContentWorkflowItem[]>([])

  useEffect(() => {
    void portalFetch<{ items: ContentWorkflowItem[] }>('/curriculum')
      .then((res) => setItems(res.items))
      .catch(() => {})
  }, [])

  const advance = async (id: string) => {
    const res = await portalFetch<{ item: ContentWorkflowItem }>(`/curriculum/${id}/advance-stage`, { method: 'POST' })
    setItems((prev) => prev.map((it) => (it.id === id ? res.item : it)))
    notify(`Advanced ${res.item.subject} to ${res.item.reviewStage}`)
  }

  return (
    <div className="space-y-3 rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
      <div>
        <span className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">
          SIOS 4-Stage E-Content Creation & BSE/SIOS Approval Workflow
        </span>
        <h2 className="font-[Manrope] text-sm font-extrabold text-[#173f4a]">
          Storyboarding (3-Day SLA) → Scripting → Content Draft (4-Day SLA) → Final Content Approval
        </h2>
      </div>
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <div key={item.id} className="flex flex-col justify-between rounded-xl border border-[#e3eeeb] bg-[#f8fbfa] p-3">
            <div>
              <div className="flex items-center justify-between text-xs font-bold text-[#173f4a]">
                <span>{item.subject} ({item.lessonCount} lessons)</span>
                <span className="rounded-full bg-[#eaf7f2] px-2 py-0.5 text-[10px] text-[#087ea4]">{item.reviewStage}</span>
              </div>
              <p className="mt-1 text-[11px] text-[#5c787b]">{item.sampleTitle} · {item.durationMins} min · {item.slaDays}d SLA</p>
            </div>
            {item.reviewStage !== 'FINAL_APPROVED' ? (
              <button
                type="button"
                onClick={() => void advance(item.id)}
                className="mt-2.5 w-fit rounded-lg bg-[#087ea4] px-2.5 py-1 text-[11px] font-bold text-white"
              >
                Approve & Advance Stage
              </button>
            ) : (
              <span className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#0f7b55]">
                <CheckCircle2 size={12} /> BSE/SIOS Approved
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

export function AiManagementPage() {
  const { ui } = useUiCopy()
  const notify = useAppStore((s) => s.notify)
  const [aiProvider, setAiProvider] = useState('Gemini 2.5 Flash (Adapter)')
  const [asrProvider, setAsrProvider] = useState('IndicWhisper Verbatim CTC')

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
        <span className="inline-flex items-center gap-1 text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">
          <BrainCircuit size={12} /> {' '}{ui('ui.platform-admin-ai-asr-governance')}
        </span>
        <h2 className="font-[Manrope] text-lg font-extrabold text-[#173f4a]">
          {ui('ui.ai-models-verbatim-asr-providers-academic-review')}
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
          <div className="text-xs font-bold text-[#173f4a]">{ui('ui.provider-independent-adapters')}</div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#5d787b]">{ui('ui.ai-tutor-provider')}</label>
            <select
              value={aiProvider}
              onChange={(e) => setAiProvider(e.target.value)}
              className="w-full rounded-xl border border-[#dce8e5] bg-[#f8fbfa] px-3 py-2 text-xs font-bold text-[#173f4a]"
            >
              <option>{ui('ui.gemini-2-5-flash-adapter')}</option>
              <option>{ui('ui.openai-gpt-4o-mini-adapter')}</option>
              <option>{ui('ui.local-on-premise-llm')}</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#5d787b]">{ui('ui.verbatim-asr-provider')}</label>
            <select
              value={asrProvider}
              onChange={(e) => setAsrProvider(e.target.value)}
              className="w-full rounded-xl border border-[#dce8e5] bg-[#f8fbfa] px-3 py-2 text-xs font-bold text-[#173f4a]"
            >
              <option>{ui('ui.indicwhisper-verbatim-ctc')}</option>
              <option>{ui('ui.whisper-large-v3-verbatim')}</option>
              <option>{ui('ui.conformer-ctc-child-speech')}</option>
            </select>
          </div>
          <button
            type="button"
            onClick={() => notify(ui('ui.saved-adapter-config-value1-value2', { value1: aiProvider, value2: asrProvider }))}
            className="rounded-xl bg-[#087ea4] px-4 py-2 text-xs font-bold text-white"
          >
            {ui('ui.save-provider-configuration')}
          </button>
        </div>

        <div className="space-y-2.5 rounded-2xl border border-[#e5eeec] bg-white p-4 shadow-xs">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#173f4a]">
            <Sparkles size={14} className="text-[#087ea4]" /> {' '}{ui('ui.asr-benchmarking-summary')}
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-[#e7eeec] bg-[#f8fbfa] p-3">
              <div className="text-[10px] font-bold text-[#758d90] uppercase">{ui('ui.verbatim-wer')}</div>
              <div className="mt-1 font-[Manrope] text-xl font-extrabold text-[#087ea4]">8.4%</div>
            </div>
            <div className="rounded-xl border border-[#e7eeec] bg-[#f8fbfa] p-3">
              <div className="text-[10px] font-bold text-[#758d90] uppercase">{ui('ui.wcpm-mae')}</div>
              <div className="mt-1 font-[Manrope] text-xl font-extrabold text-[#1f8a65]">±3.2</div>
            </div>
          </div>
          <p className="text-xs text-[#6f8689]">
            {ui('ui.low-confidence-asr-spans-are-routed-to-teacher-review')}
          </p>
        </div>
      </div>
    </div>
  )
}

import { useUiCopy } from '../../i18n/useUiCopy'
import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AnimatePresence } from 'framer-motion'
import {
  ChevronDown,
  ChevronRight,
  Edit3,
  Eye,
  FolderTree,
  Layers3,
  Plus,
  Search,
  Settings2,
  Table2,
  UploadCloud,
} from 'lucide-react'
import { DrawerPanel, SimulatedBanner, StatusBadge, UiCard } from '../../components/ui/primitives'
import { useAppStore } from '../../store/useAppStore'
import { useGovStore } from '../../store/useGovStore'
import type { HierarchyLevelId, HierarchyNode } from '../../types/gov'

const unitSchema = z.object({
  code: z.string().min(3, 'Code must be at least 3 characters'),
  name: z.string().min(3, 'Name is required'),
  level: z.enum(['state', 'district', 'block', 'cluster', 'school', 'grade', 'section']),
  parentId: z.string().nullable(),
  nodalOfficer: z.string().min(2, 'Nodal officer / head name is required'),
  schoolsCount: z.coerce.number().min(0),
  studentsCount: z.coerce.number().min(0),
  teachersCount: z.coerce.number().min(0),
  readinessPct: z.coerce.number().min(0).max(100),
  notes: z.string().optional(),
})

type UnitFormValues = z.infer<typeof unitSchema>

const SAMPLE_BULK_CSV = `code,name,level,parentId,nodalOfficer,schoolsCount,studentsCount,teachersCount,readinessPct
BK-EC-03,Marina Central Block,block,dist-03,R. Anandan (BNO),2,610,28,81
CL-MC-01,Marina West CRC,cluster,blk-05,T. Jayashree (CRC),1,320,15,85`

export function HierarchyPage() {
  const { ui, displayCopy } = useUiCopy()
  const levels = useGovStore((s) => s.hierarchyLevels)
  const nodes = useGovStore((s) => s.hierarchyNodes)
  const toggleLevel = useGovStore((s) => s.toggleHierarchyLevelEnabled)
  const updateAlias = useGovStore((s) => s.updateHierarchyLevelAlias)
  const upsertNode = useGovStore((s) => s.upsertHierarchyNode)
  const toggleNodeStatus = useGovStore((s) => s.toggleHierarchyNodeStatus)
  const bulkAddNodes = useGovStore((s) => s.bulkAddHierarchyNodes)
  const notify = useAppStore((s) => s.notify)

  const [viewMode, setViewMode] = useState<'tree' | 'table'>('tree')
  const [search, setSearch] = useState('')
  const [levelFilter, setLevelFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    'state-cp': true,
    'dist-01': true,
    'blk-01': true,
    'clu-01': true,
    'sch-01': true,
  })
  const [selectedNode, setSelectedNode] = useState<HierarchyNode | null>(null)
  const [editingNode, setEditingNode] = useState<HierarchyNode | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [configOpen, setConfigOpen] = useState(false)
  const [bulkOpen, setBulkOpen] = useState(false)
  const [csvText, setCsvText] = useState(SAMPLE_BULK_CSV)

  const enabledLevels = useMemo(() => levels.filter((l) => l.enabled), [levels])
  const enabledLevelSet = useMemo(() => new Set(enabledLevels.map((l) => l.id)), [enabledLevels])

  const filteredNodes = useMemo(
    () =>
      nodes.filter((n) => {
        if (!enabledLevelSet.has(n.level)) return false
        const matchesSearch =
          !search ||
          n.name.toLowerCase().includes(search.toLowerCase()) ||
          n.code.toLowerCase().includes(search.toLowerCase()) ||
          n.nodalOfficer.toLowerCase().includes(search.toLowerCase())
        const matchesLevel = levelFilter === 'all' || n.level === levelFilter
        const matchesStatus = statusFilter === 'all' || n.status === statusFilter
        return matchesSearch && matchesLevel && matchesStatus
      }),
    [nodes, enabledLevelSet, search, levelFilter, statusFilter],
  )

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UnitFormValues>({
    resolver: zodResolver(unitSchema) as never,
    defaultValues: {
      code: '',
      name: '',
      level: 'block',
      parentId: 'dist-01',
      nodalOfficer: '',
      schoolsCount: 1,
      studentsCount: 300,
      teachersCount: 14,
      readinessPct: 80,
      notes: '',
    },
  })

  const openCreate = (presetParent?: HierarchyNode) => {
    const levelOrder = enabledLevels.map((l) => l.id)
    const nextLevel = presetParent
      ? (levelOrder[Math.min(levelOrder.indexOf(presetParent.level) + 1, levelOrder.length - 1)] ?? 'block')
      : 'block'
    setEditingNode(null)
    reset({
      code: '',
      name: '',
      level: nextLevel,
      parentId: presetParent?.id ?? 'dist-01',
      nodalOfficer: '',
      schoolsCount: 1,
      studentsCount: 320,
      teachersCount: 15,
      readinessPct: 80,
      notes: '',
    })
    setCreateOpen(true)
  }

  const openEdit = (node: HierarchyNode) => {
    setEditingNode(node)
    reset({
      code: node.code,
      name: node.name,
      level: node.level,
      parentId: node.parentId,
      nodalOfficer: node.nodalOfficer,
      schoolsCount: node.schoolsCount,
      studentsCount: node.studentsCount,
      teachersCount: node.teachersCount,
      readinessPct: node.readinessPct,
      notes: node.notes ?? '',
    })
    setCreateOpen(true)
  }

  const onSubmit = (values: UnitFormValues) => {
    upsertNode({
      id: editingNode?.id,
      ...values,
      status: editingNode?.status ?? 'Active',
    })
    notify(editingNode ? ui('ui.updated-value1', { value1: values.name }) : ui('ui.created-value1-in-hierarchy', { value1: values.name }))
    setCreateOpen(false)
    setSelectedNode(null)
  }

  const parsedCsvPreview = useMemo(() => {
    const lines = csvText.trim().split(/\r?\n/).filter(Boolean)
    if (lines.length < 2) return []
    return lines.slice(1).map((line, i) => {
      const [code, name, level, parentId, nodalOfficer, schoolsCount, studentsCount, teachersCount, readinessPct] =
        line.split(',').map((c) => c.trim())
      const valid = Boolean(code && name && level && ['state', 'district', 'block', 'cluster', 'school', 'grade', 'section'].includes(level))
      return {
        row: i + 1,
        valid,
        code: code ?? '',
        name: name ?? '',
        level: (level || 'block') as HierarchyLevelId,
        parentId: parentId || 'state-cp',
        nodalOfficer: nodalOfficer || 'Assigned Nodal Officer',
        schoolsCount: Number(schoolsCount || 1),
        studentsCount: Number(studentsCount || 250),
        teachersCount: Number(teachersCount || 12),
        readinessPct: Number(readinessPct || 75),
      }
    })
  }, [csvText])

  const getAncestors = (node: HierarchyNode) => {
    const chain: HierarchyNode[] = []
    let curr: HierarchyNode | undefined = node
    while (curr?.parentId) {
      const parent = nodes.find((n) => n.id === curr?.parentId)
      if (!parent) break
      chain.unshift(parent)
      curr = parent
    }
    return chain
  }

  const renderTreeNodes = (parentId: string | null, depth = 0) => {
    const children = nodes.filter((n) => n.parentId === parentId && enabledLevelSet.has(n.level))
    if (!children.length) return null
    return (
      <div className={depth > 0 ? 'ml-5 border-l border-[#dcebe6] pl-3' : 'space-y-2'}>
        {children.map((node) => {
          const grandChildren = nodes.filter((n) => n.parentId === node.id && enabledLevelSet.has(n.level))
          const isOpen = !!expanded[node.id]
          return (
            <div key={node.id} className="py-1">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e7efec] bg-white px-3 py-2.5 hover:border-[#8ad2be]">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setExpanded((e) => ({ ...e, [node.id]: !e[node.id] }))}
                    className="grid h-6 w-6 place-items-center rounded-md text-[#5e7c7f] hover:bg-[#eef7f4]"
                    aria-label={ui('ui.toggle-children')}
                  >
                    {grandChildren.length > 0 ? (
                      isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />
                    ) : (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#9bb6b3]" />
                    )}
                  </button>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[#eaf7f3] px-1.5 py-0.5 text-[10px] font-bold text-[#087e85] uppercase">
                        {displayCopy(levels.find((l) => l.id === node.level)?.localAlias ?? node.level)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedNode(node)}
                        className="font-[Manrope] text-xs font-bold text-[#173f4a] hover:text-[#087ea4]"
                      >
                        {displayCopy(node.name)}
                      </button>
                      <span className="text-[11px] text-[#7c9496]">({node.code})</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#748e91]">
                      {ui('ui.officer')}{' '} {displayCopy(node.nodalOfficer)} · {displayCopy(node.schoolsCount)} {' '}{ui('ui.schools-2')}{' '} {displayCopy(node.studentsCount)} {' '}{ui('ui.learners')}{' '}
                      {displayCopy(node.readinessPct)}{ui('ui.ready')}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={node.status} />
                  <button
                    type="button"
                    onClick={() => setSelectedNode(node)}
                    className="rounded-lg border border-[#e3eeea] px-2 py-1 text-[11px] font-semibold text-[#47686b] hover:bg-[#f2faf7]"
                  >
                    {ui('masters.details')}
                  </button>
                  <button
                    type="button"
                    onClick={() => openCreate(node)}
                    className="rounded-lg border border-[#d6ece5] bg-[#f3fbf8] px-2 py-1 text-[11px] font-semibold text-[#087ea4]"
                  >
                    {ui('ui.child')}
                  </button>
                </div>
              </div>
              {isOpen && renderTreeNodes(node.id, depth + 1)}
            </div>
          )
        })}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <SimulatedBanner label={ui('ui.configurable-7-level-government-administrative-hierarchy-state-district-block')} />

      {/* Hierarchy Level Strip */}
      <UiCard>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-bold tracking-wider text-[#087ea4] uppercase">
              {ui('ui.configurable-hierarchy-chain')}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {levels.map((lvl, idx) => (
                <div key={lvl.id} className="flex items-center gap-1.5">
                  <span
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                      lvl.enabled
                        ? 'border-[#bde3d7] bg-[#eefaf6] text-[#116f75]'
                        : 'border-dashed border-[#d9e4e1] bg-[#f8fbfa] text-[#96a9aa] line-through'
                    }`}
                  >
                    {displayCopy(lvl.localAlias)}
                    {!lvl.required && (
                      <span className="ml-1 text-[10px] font-normal text-[#6f898c]">{ui('ui.optional')}</span>
                    )}
                  </span>
                  {idx < levels.length - 1 && <ChevronRight size={13} className="text-[#9cb2b0]" />}
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="button-outline" onClick={() => setConfigOpen(true)}>
              <Settings2 size={14} /> {' '}{ui('ui.configure-levels')}
            </button>
            <button type="button" className="button-outline" onClick={() => setBulkOpen(true)}>
              <UploadCloud size={14} /> {' '}{ui('ui.bulk-import')}
            </button>
            <button type="button" className="button-primary" onClick={() => openCreate()}>
              <Plus size={14} /> {' '}{ui('ui.add-unit')}
            </button>
          </div>
        </div>
      </UiCard>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e7eeec] bg-white p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-[#e3ece9] bg-[#f7faf9] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('tree')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold ${
                viewMode === 'tree' ? 'bg-white text-[#087ea4] shadow-xs' : 'text-[#6c8386]'
              }`}
            >
              <FolderTree size={14} /> {' '}{ui('ui.tree-view')}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold ${
                viewMode === 'table' ? 'bg-white text-[#087ea4] shadow-xs' : 'text-[#6c8386]'
              }`}
            >
              <Table2 size={14} /> {' '}{ui('ui.table-view')}{displayCopy(filteredNodes.length)})
            </button>
          </div>

          <label className="flex h-8 items-center gap-1.5 rounded-lg border border-[#e3ece9] px-2.5 text-xs">
            <Search size={14} className="text-[#889ea0]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={ui('ui.search-unit-name-code-officer')}
              className="w-48 bg-transparent outline-none"
            />
          </label>

          <select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            className="h-8 rounded-lg border border-[#e3ece9] bg-white px-2.5 text-xs text-[#3f5f63]"
          >
            <option value="all">{ui('ui.all-levels')}</option>
            {enabledLevels.map((l) => (
              <option key={l.id} value={l.id}>
                {displayCopy(l.label)}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 rounded-lg border border-[#e3ece9] bg-white px-2.5 text-xs text-[#3f5f63]"
          >
            <option value="all">{ui('ui.all-statuses')}</option>
            <option value="Active">{ui("masters.Active")}</option>
            <option value="Inactive">{ui("masters.Inactive")}</option>
          </select>
        </div>

        <div className="text-xs text-[#6f878a]">
          {ui('ui.total-units')}{' '} <strong className="text-[#173f4a]">{displayCopy(nodes.length)}</strong>
        </div>
      </div>

      {/* Main Content */}
      {viewMode === 'tree' && !search && levelFilter === 'all' ? (
        <UiCard>{renderTreeNodes(null)}</UiCard>
      ) : (
        <UiCard className="overflow-x-auto p-0">
          <table className="w-full min-w-[740px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#edf2ef] bg-[#f8fbfa] text-[10px] font-bold tracking-wider text-[#7e9698] uppercase">
                <th className="px-4 py-3">{ui('ui.unit-code')}</th>
                <th className="px-4 py-3">{ui('ui.level')}</th>
                <th className="px-4 py-3">{ui('ui.nodal-officer')}</th>
                <th className="px-4 py-3">{ui('ui.schools-learners')}</th>
                <th className="px-4 py-3">{ui('ui.readiness')}</th>
                <th className="px-4 py-3">{ui('pilot.status')}</th>
                <th className="px-4 py-3 text-right">{ui('masters.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {filteredNodes.map((n) => (
                <tr key={n.id} className="border-b border-[#f1f5f3] hover:bg-[#f8fcfb]">
                  <td className="px-4 py-3">
                    <div className="font-bold text-[#173f4a]">{displayCopy(n.name)}</div>
                    <div className="text-[11px] text-[#7c9496]">{n.code}</div>
                  </td>
                  <td className="px-4 py-3 capitalize">{displayCopy(n.level)}</td>
                  <td className="px-4 py-3">{displayCopy(n.nodalOfficer)}</td>
                  <td className="px-4 py-3">
                    {displayCopy(n.schoolsCount)} {' '}{ui('ui.schools-2')}{' '} {displayCopy(n.studentsCount)} {' '}{ui('ui.learners-2')}
                  </td>
                  <td className="px-4 py-3 font-semibold text-[#087ea4]">{displayCopy(n.readinessPct)}%</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={n.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedNode(n)}
                        className="rounded-md border border-[#e3ece9] px-2 py-1 text-[11px] hover:bg-[#eef7f4]"
                      >
                        <Eye size={12} className="inline" /> {' '}{ui('ui.view-2')}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(n)}
                        className="rounded-md border border-[#e3ece9] px-2 py-1 text-[11px] hover:bg-[#eef7f4]"
                      >
                        <Edit3 size={12} className="inline" /> {' '}{ui('masters.edit')}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </UiCard>
      )}

      {/* Detail Drawer */}
      <AnimatePresence>
        {selectedNode && (
          <DrawerPanel
            title={displayCopy(selectedNode.name)}
            subtitle={`${selectedNode.level.toUpperCase()} · ${selectedNode.code}`}
            onClose={() => setSelectedNode(null)}
          >
            <div className="space-y-4 text-xs">
              <div className="flex items-center justify-between rounded-xl border border-[#e5efec] bg-[#f7fbf9] p-3">
                <div>
                  <div className="text-[10px] font-bold text-[#759193] uppercase">{ui('ui.current-status')}</div>
                  <div className="mt-1">
                    <StatusBadge status={selectedNode.status} />
                  </div>
                </div>
                <div className="flex gap-2">
                  <button type="button" className="button-quiet" onClick={() => openEdit(selectedNode)}>
                    {ui('ui.edit-unit')}
                  </button>
                  <button
                    type="button"
                    className="button-primary"
                    onClick={() => {
                      const res = toggleNodeStatus(selectedNode.id)
                      notify(res.message)
                      if (res.ok) setSelectedNode(null)
                    }}
                  >
                    {selectedNode.status === 'Active' ? ui('masters.deactivate') : ui('masters.activate')}
                  </button>
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-[10px] font-bold tracking-wider text-[#6e8a8d] uppercase">
                  {ui('ui.parent-hierarchy-chain')}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#e7efec] p-2.5">
                  {getAncestors(selectedNode).length ? (
                    getAncestors(selectedNode).map((a) => (
                      <span key={a.id} className="inline-flex items-center gap-1 text-xs">
                        <span className="rounded bg-[#eef7f4] px-2 py-0.5 font-semibold text-[#087e85]">
                          {displayCopy(a.name)}
                        </span>
                        <ChevronRight size={12} className="text-[#9cb2b0]" />
                      </span>
                    ))
                  ) : (
                    <span className="text-[#7c9496]">{ui('ui.top-level-state-node')}</span>
                  )}
                  <span className="font-bold text-[#173f4a]">{displayCopy(selectedNode.name)}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[
                  ['Nodal Officer', selectedNode.nodalOfficer],
                  ['Last Updated', selectedNode.updatedAt],
                  ['Schools Covered', String(selectedNode.schoolsCount)],
                  ['Learners (Anonymized)', String(selectedNode.studentsCount)],
                  ['Teachers Deployed', String(selectedNode.teachersCount)],
                  ['Readiness Score', `${selectedNode.readinessPct}%`],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-lg border border-[#ebf1ef] p-2.5">
                    <div className="text-[10px] font-bold text-[#829a9c] uppercase">{displayCopy(k)}</div>
                    <div className="mt-1 font-semibold text-[#173f4a]">{displayCopy(v)}</div>
                  </div>
                ))}
              </div>

              <div>
                <div className="mb-1.5 text-[10px] font-bold tracking-wider text-[#6e8a8d] uppercase">
                  {ui('ui.direct-child-units')}{displayCopy(nodes.filter((n) => n.parentId === selectedNode.id).length)})
                </div>
                <div className="space-y-1.5">
                  {nodes
                    .filter((n) => n.parentId === selectedNode.id)
                    .map((child) => (
                      <button
                        key={child.id}
                        type="button"
                        onClick={() => setSelectedNode(child)}
                        className="flex w-full items-center justify-between rounded-lg border border-[#e9f1ee] px-3 py-2 text-left hover:bg-[#f4fbf8]"
                      >
                        <span>
                          <b className="text-[#173f4a]">{displayCopy(child.name)}</b>{' '}
                          <span className="text-[#7f9799]">({child.code})</span>
                        </span>
                        <StatusBadge status={child.status} />
                      </button>
                    ))}
                </div>
              </div>
            </div>
          </DrawerPanel>
        )}
      </AnimatePresence>

      {/* Create / Edit Modal */}
      <AnimatePresence>
        {createOpen && (
          <DrawerPanel
            title={editingNode ? ui('ui.edit-value1', { value1: editingNode.name }) : ui('ui.create-hierarchy-unit')}
            subtitle={ui('ui.administrative-hierarchy')}
            onClose={() => setCreateOpen(false)}
          >
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-1 font-semibold text-[#3f5f63]">
                  {ui('ui.hierarchy-level')}
                  <select {...register('level')} className="h-9 rounded-lg border border-[#dce8e4] px-2.5">
                    {enabledLevels.map((l) => (
                      <option key={l.id} value={l.id}>
                        {displayCopy(l.label)} ({displayCopy(l.localAlias)})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1 font-semibold text-[#3f5f63]">
                  {ui('ui.unit-code-2')}
                  <input
                    {...register('code')}
                    placeholder={ui('ui.e-g-bk-kv-03')}
                    className="h-9 rounded-lg border border-[#dce8e4] px-2.5"
                  />
                  {errors.code && <span className="text-[11px] text-[#c75b39]">{errors.code.message}</span>}
                </label>
              </div>

              <label className="grid gap-1 font-semibold text-[#3f5f63]">
                {ui('ui.unit-name')}
                <input
                  {...register('name')}
                  placeholder={ui('ui.enter-unit-name')}
                  className="h-9 rounded-lg border border-[#dce8e4] px-2.5"
                />
                {errors.name && <span className="text-[11px] text-[#c75b39]">{errors.name.message}</span>}
              </label>

              <label className="grid gap-1 font-semibold text-[#3f5f63]">
                {ui('ui.parent-unit')}
                <select {...register('parentId')} className="h-9 rounded-lg border border-[#dce8e4] px-2.5">
                  <option value="">{ui('ui.none-top-level-state-node')}</option>
                  {nodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      [{n.level.toUpperCase()}] {displayCopy(n.name)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="grid gap-1 font-semibold text-[#3f5f63]">
                {ui('ui.nodal-officer-head')}
                <input
                  {...register('nodalOfficer')}
                  placeholder={ui('ui.name-designation')}
                  className="h-9 rounded-lg border border-[#dce8e4] px-2.5"
                />
                {errors.nodalOfficer && (
                  <span className="text-[11px] text-[#c75b39]">{errors.nodalOfficer.message}</span>
                )}
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-1 font-semibold text-[#3f5f63]">
                  {ui('ui.schools-count')}
                  <input
                    type="number"
                    {...register('schoolsCount')}
                    className="h-9 rounded-lg border border-[#dce8e4] px-2.5"
                  />
                </label>
                <label className="grid gap-1 font-semibold text-[#3f5f63]">
                  {ui('ui.students-aggregated')}
                  <input
                    type="number"
                    {...register('studentsCount')}
                    className="h-9 rounded-lg border border-[#dce8e4] px-2.5"
                  />
                </label>
                <label className="grid gap-1 font-semibold text-[#3f5f63]">
                  {ui('ui.teachers-count')}
                  <input
                    type="number"
                    {...register('teachersCount')}
                    className="h-9 rounded-lg border border-[#dce8e4] px-2.5"
                  />
                </label>
                <label className="grid gap-1 font-semibold text-[#3f5f63]">
                  {ui('ui.readiness-2')}
                  <input
                    type="number"
                    {...register('readinessPct')}
                    className="h-9 rounded-lg border border-[#dce8e4] px-2.5"
                  />
                </label>
              </div>

              <label className="grid gap-1 font-semibold text-[#3f5f63]">
                {ui('ui.notes')}
                <textarea
                  {...register('notes')}
                  rows={2}
                  className="rounded-lg border border-[#dce8e4] p-2.5"
                />
              </label>

              <div className="flex justify-end gap-2 border-t border-[#ebf1ef] pt-3">
                <button type="button" className="button-quiet" onClick={() => setCreateOpen(false)}>
                  {ui('masters.cancel')}
                </button>
                <button type="submit" className="button-primary">
                  {editingNode ? ui('ui.save-changes') : ui('ui.create-unit')}
                </button>
              </div>
            </form>
          </DrawerPanel>
        )}
      </AnimatePresence>

      {/* Configure Optional Hierarchy Levels */}
      <AnimatePresence>
        {configOpen && (
          <DrawerPanel
            title={ui('ui.configure-hierarchy-levels')}
            subtitle={ui('ui.optional-level-terminology-settings')}
            onClose={() => setConfigOpen(false)}
          >
            <p className="mb-4 text-xs text-[#698487]">
              {ui('ui.authorized-administrators-can-toggle-optional-levels-such-as-cluster')}
            </p>
            <div className="space-y-3">
              {levels.map((lvl) => (
                <div
                  key={lvl.id}
                  className="flex flex-col gap-2 rounded-xl border border-[#e6efec] p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Layers3 size={15} className="text-[#087ea4]" />
                      <strong className="text-[#173f4a]">{displayCopy(lvl.label)}</strong>
                      <span className="rounded bg-[#f1f7f5] px-1.5 py-0.5 text-[10px] text-[#5e7a7d]">
                        {lvl.required ? ui('ui.mandatory') : ui('ui.optional-2')}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={lvl.required}
                      onClick={() => {
                        toggleLevel(lvl.id)
                        notify(ui('ui.value1-level-value2', { value1: lvl.label, value2: lvl.enabled ? 'disabled' : 'enabled' }))
                      }}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                        lvl.required
                          ? 'cursor-not-allowed bg-[#f2f6f5] text-[#9cb0b1]'
                          : lvl.enabled
                            ? 'bg-[#eaf7ef] text-[#1f8a65]'
                            : 'bg-[#fff1ec] text-[#c75b39]'
                      }`}
                    >
                      {lvl.enabled ? ui('ui.enabled') : ui('ui.disabled')}
                    </button>
                  </div>
                  <label className="grid gap-1 text-[11px] text-[#6d8588]">
                    {ui('ui.local-department-terminology-alias')}
                    <input
                      value={lvl.localAlias}
                      onChange={(e) => updateAlias(lvl.id, e.target.value)}
                      className="h-8 rounded-lg border border-[#dce8e4] px-2.5 text-xs text-[#173f4a]"
                    />
                  </label>
                </div>
              ))}
            </div>
          </DrawerPanel>
        )}
      </AnimatePresence>

      {/* Bulk Import Drawer */}
      <AnimatePresence>
        {bulkOpen && (
          <DrawerPanel
            title={ui('ui.bulk-import-hierarchy-units')}
            subtitle={ui('ui.csv-validation-commit-preview')}
            wide
            onClose={() => setBulkOpen(false)}
          >
            <div className="space-y-4 text-xs">
              <p className="text-[#698487]">
                {ui('ui.paste-or-edit-csv-rows-below-code-name-level')}
              </p>
              <textarea
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                rows={5}
                className="w-full rounded-xl border border-[#dce8e4] bg-[#f9fcfb] p-3 font-mono text-[11px] text-[#173f4a]"
              />
              <div className="overflow-x-auto rounded-xl border border-[#e7eeec]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#f6faf9] text-[10px] font-bold text-[#779092] uppercase">
                    <tr>
                      <th className="px-3 py-2">{ui('ui.row')}</th>
                      <th className="px-3 py-2">{ui('ui.code')}</th>
                      <th className="px-3 py-2">{ui('ui.name')}</th>
                      <th className="px-3 py-2">{ui('ui.level')}</th>
                      <th className="px-3 py-2">{ui('ui.validation')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parsedCsvPreview.map((r) => (
                      <tr key={r.row} className="border-t border-[#eff4f2]">
                        <td className="px-3 py-2">{displayCopy(r.row)}</td>
                        <td className="px-3 py-2 font-mono">{r.code}</td>
                        <td className="px-3 py-2">{displayCopy(r.name)}</td>
                        <td className="px-3 py-2 capitalize">{displayCopy(r.level)}</td>
                        <td className="px-3 py-2">
                          <StatusBadge status={r.valid ? 'Valid' : 'Error'} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" className="button-quiet" onClick={() => setBulkOpen(false)}>
                  {ui('masters.cancel')}
                </button>
                <button
                  type="button"
                  className="button-primary"
                  onClick={() => {
                    const validRows = parsedCsvPreview.filter((r) => r.valid)
                    bulkAddNodes(
                      validRows.map((r) => ({
                        code: r.code,
                        name: r.name,
                        level: r.level,
                        parentId: r.parentId,
                        status: 'Active',
                        nodalOfficer: r.nodalOfficer,
                        schoolsCount: r.schoolsCount,
                        studentsCount: r.studentsCount,
                        teachersCount: r.teachersCount,
                        readinessPct: r.readinessPct,
                      })),
                    )
                    notify(ui('ui.imported-value1-hierarchy-unit-s', { value1: validRows.length }))
                    setBulkOpen(false)
                  }}
                >
                  {ui('ui.commit')}{' '} {displayCopy(parsedCsvPreview.filter((r) => r.valid).length)} {' '}{ui('ui.valid-units')}
                </button>
              </div>
            </div>
          </DrawerPanel>
        )}
      </AnimatePresence>
    </div>
  )
}

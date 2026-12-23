import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Building2,
  ChevronDown,
  ChevronRight,
  FolderTree,
  Layers3,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  UserCheck,
} from 'lucide-react'
import { Pagination } from '../../components/ui/Pagination'
import { UiCard } from '../../components/ui/primitives'
import { DEMO_ORG_HIERARCHY, DEMO_USERS } from '../../data/siosDemoFallback'
import {
  assignUserToOrgApi,
  createBlockApi,
  createCentreApi,
  createDistrictApi,
  fetchOrgHierarchyApi,
  updateBlockApi,
  updateCentreApi,
  updateDistrictApi,
  type OrgBlockItem,
  type OrgCentreItem,
  type OrgDistrictItem,
  type OrgStateItem,
} from '../../services/orgClient'
import { fetchUsersApi, type ManagedUserItem } from '../../services/userClient'
import { useAppStore } from '../../store/useAppStore'

type TabId = 'tree' | 'districts' | 'blocks' | 'centres' | 'assign'

export function OrgHierarchyPage() {
  const notify = useAppStore((s) => s.notify)
  const authUser = useAppStore((s) => s.authUser)

  const [tab, setTab] = useState<TabId>('tree')
  const [states, setStates] = useState<OrgStateItem[]>([])
  const [districts, setDistricts] = useState<OrgDistrictItem[]>([])
  const [blocks, setBlocks] = useState<OrgBlockItem[]>([])
  const [centres, setCentres] = useState<OrgCentreItem[]>([])
  const [users, setUsers] = useState<ManagedUserItem[]>([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL')
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [page, setPage] = useState(1)
  const pageSize = 10

  // Create District state
  const [distCode, setDistCode] = useState('')
  const [distName, setDistName] = useState('')
  // Create Block state
  const [blkDistrictId, setBlkDistrictId] = useState('')
  const [blkCode, setBlkCode] = useState('')
  const [blkName, setBlkName] = useState('')
  // Create Centre state
  const [ctrBlockId, setCtrBlockId] = useState('')
  const [ctrCode, setCtrCode] = useState('')
  const [ctrName, setCtrName] = useState('')
  const [ctrPrincipal, setCtrPrincipal] = useState('')
  const [ctrEmail, setCtrEmail] = useState('')
  // Assign User state
  const [assignUserId, setAssignUserId] = useState('')
  const [assignLevel, setAssignLevel] = useState<'STATE' | 'DISTRICT' | 'BLOCK' | 'SCHOOL'>('DISTRICT')
  const [assignDistrictId, setAssignDistrictId] = useState('')
  const [assignBlockId, setAssignBlockId] = useState('')
  const [assignCentreId, setAssignCentreId] = useState('')

  const loadHierarchy = useCallback(async () => {
    if (!authUser) {
      setStates(DEMO_ORG_HIERARCHY.states)
      setDistricts(DEMO_ORG_HIERARCHY.districts)
      setBlocks(DEMO_ORG_HIERARCHY.blocks)
      setCentres(DEMO_ORG_HIERARCHY.centres)
      setUsers(DEMO_USERS)
      setLoading(false)
      setError(null)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const data = await fetchOrgHierarchyApi()
      setStates(data.states)
      setDistricts(data.districts)
      setBlocks(data.blocks)
      setCentres(data.centres)
      if (!blkDistrictId && data.districts[0]) setBlkDistrictId(data.districts[0].id)
      if (!ctrBlockId && data.blocks[0]) setCtrBlockId(data.blocks[0].id)
      if (!assignDistrictId && data.districts[0]) setAssignDistrictId(data.districts[0].id)
      if (!assignBlockId && data.blocks[0]) setAssignBlockId(data.blocks[0].id)
      if (!assignCentreId && data.centres[0]) setAssignCentreId(data.centres[0].id)

      const userList = await fetchUsersApi().catch(() => [] as ManagedUserItem[])
      setUsers(userList)
      if (!assignUserId && userList[0]) setAssignUserId(userList[0].id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load organisation hierarchy.')
    } finally {
      setLoading(false)
    }
  }, [authUser, blkDistrictId, ctrBlockId, assignDistrictId, assignBlockId, assignCentreId, assignUserId])

  useEffect(() => {
    void loadHierarchy()
  }, [loadHierarchy])

  const filteredDistricts = useMemo(() => {
    const q = search.trim().toLowerCase()
    return districts.filter(
      (d) =>
        (statusFilter === 'ALL' || d.status === statusFilter) &&
        (!q || d.name.toLowerCase().includes(q) || d.code.toLowerCase().includes(q)),
    )
  }, [districts, search, statusFilter])

  const filteredBlocks = useMemo(() => {
    const q = search.trim().toLowerCase()
    return blocks.filter(
      (b) =>
        (statusFilter === 'ALL' || b.status === statusFilter) &&
        (!q || b.name.toLowerCase().includes(q) || b.code.toLowerCase().includes(q)),
    )
  }, [blocks, search, statusFilter])

  const filteredCentres = useMemo(() => {
    const q = search.trim().toLowerCase()
    return centres.filter(
      (c) =>
        (statusFilter === 'ALL' || c.status === statusFilter) &&
        (!q ||
          c.name.toLowerCase().includes(q) ||
          c.udiseCode.toLowerCase().includes(q) ||
          c.principalName.toLowerCase().includes(q)),
    )
  }, [centres, search, statusFilter])

  const pagedCentres = useMemo(
    () => filteredCentres.slice((page - 1) * pageSize, page * pageSize),
    [filteredCentres, page],
  )

  const pagedStates = useMemo(
    () => states.slice((page - 1) * pageSize, page * pageSize),
    [states, page],
  )

  const pagedDistricts = useMemo(
    () => filteredDistricts.slice((page - 1) * pageSize, page * pageSize),
    [filteredDistricts, page],
  )

  const pagedBlocks = useMemo(
    () => filteredBlocks.slice((page - 1) * pageSize, page * pageSize),
    [filteredBlocks, page],
  )

  const districtNameMap = useMemo(() => new Map(districts.map((d) => [d.id, d.name])), [districts])

  const districtsByState = useMemo(() => {
    const map = new Map<string, OrgDistrictItem[]>()
    for (const d of filteredDistricts) {
      const list = map.get(d.stateId) ?? []
      list.push(d)
      map.set(d.stateId, list)
    }
    return map
  }, [filteredDistricts])

  const blocksByDistrict = useMemo(() => {
    const map = new Map<string, OrgBlockItem[]>()
    for (const b of filteredBlocks) {
      const list = map.get(b.districtId) ?? []
      list.push(b)
      map.set(b.districtId, list)
    }
    return map
  }, [filteredBlocks])

  const centresByBlock = useMemo(() => {
    const map = new Map<string, OrgCentreItem[]>()
    for (const c of filteredCentres) {
      const list = map.get(c.blockId) ?? []
      list.push(c)
      map.set(c.blockId, list)
    }
    return map
  }, [filteredCentres])

  const handleCreateDistrict = async (e: FormEvent) => {
    e.preventDefault()
    try {
      const created = await createDistrictApi({ code: distCode, name: distName })
      setDistCode('')
      setDistName('')
      notify(`Created District ${created.name} (${created.code})`)
      await loadHierarchy()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create district')
    }
  }

  const handleToggleDistrictStatus = async (d: OrgDistrictItem) => {
    const next = d.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    try {
      await updateDistrictApi(d.id, { status: next })
      notify(`District ${d.name} marked ${next}`)
      await loadHierarchy()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Cannot update district status')
    }
  }

  const handleCreateBlock = async (e: FormEvent) => {
    e.preventDefault()
    try {
      const created = await createBlockApi({ districtId: blkDistrictId, code: blkCode, name: blkName })
      setBlkCode('')
      setBlkName('')
      notify(`Created Block ${created.name} (${created.code})`)
      await loadHierarchy()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create block')
    }
  }

  const handleToggleBlockStatus = async (b: OrgBlockItem) => {
    const next = b.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    try {
      await updateBlockApi(b.id, { status: next })
      notify(`Block ${b.name} marked ${next}`)
      await loadHierarchy()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Cannot update block status')
    }
  }

  const handleCreateCentre = async (e: FormEvent) => {
    e.preventDefault()
    try {
      const created = await createCentreApi({
        blockId: ctrBlockId,
        udiseCode: ctrCode,
        name: ctrName,
        principalName: ctrPrincipal || 'Centre Coordinator',
        principalEmail: ctrEmail || undefined,
      })
      setCtrCode('')
      setCtrName('')
      setCtrPrincipal('')
      setCtrEmail('')
      notify(`Created SIOS Centre ${created.name} (${created.udiseCode})`)
      await loadHierarchy()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create SIOS centre')
    }
  }

  const handleToggleCentreStatus = async (c: OrgCentreItem) => {
    const next = c.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    try {
      await updateCentreApi(c.id, { status: next })
      notify(`Centre ${c.name} marked ${next}`)
      await loadHierarchy()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Cannot update centre status')
    }
  }

  const handleAssignUser = async (e: FormEvent) => {
    e.preventDefault()
    try {
      await assignUserToOrgApi({
        userId: assignUserId,
        geographicLevel: assignLevel,
        stateId: states[0]?.id,
        districtId: assignLevel === 'DISTRICT' ? assignDistrictId : undefined,
        blockId: assignLevel === 'BLOCK' ? assignBlockId : undefined,
        schoolId: assignLevel === 'SCHOOL' ? assignCentreId : undefined,
      })
      notify(`Assigned user to ${assignLevel} scope`)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to assign user to organisation')
    }
  }

  const toggleExpand = (id: string) => setExpanded((prev) => ({ ...prev, [id]: !prev[id] }))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-medium text-slate-600">
          State → District → Block → SIOS Centre Hierarchy
        </p>
        <button
          type="button"
          onClick={() => void loadHierarchy()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>
      )}

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'tree', label: `Hierarchy Tree (${districts.length}D · ${blocks.length}B · ${centres.length}C)`, icon: FolderTree },
          { id: 'districts', label: `District Management (${districts.length})`, icon: MapPin },
          { id: 'blocks', label: `Block Management (${blocks.length})`, icon: Layers3 },
          { id: 'centres', label: `SIOS Centres (${centres.length})`, icon: Building2 },
          { id: 'assign', label: 'Assign Administrators', icon: UserCheck },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id as TabId)
              setPage(1)
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
              tab === t.id ? 'bg-[#006d71] text-white' : 'border border-slate-300 bg-white text-slate-700'
            }`}
          >
            <t.icon className="h-4 w-4" />
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder="Search by code, name, or centre coordinator..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE')
            setPage(1)
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </select>
      </div>

      {loading ? (
        <UiCard>
          <div className="py-10 text-center text-sm text-slate-500">Loading organisation hierarchy...</div>
        </UiCard>
      ) : tab === 'tree' ? (
        <UiCard>
          <div className="mb-3 text-sm font-bold text-slate-900">
            Structured Tree View (State → District → Block → SIOS Centre)
          </div>
          <div className="space-y-2">
            {pagedStates.map((st) => {
              const stOpen = expanded[st.id] ?? false
              const stDistricts = districtsByState.get(st.id) ?? []
              return (
                <div key={st.id} className="rounded-xl border border-slate-200 p-3">
                  <button
                    type="button"
                    onClick={() => toggleExpand(st.id)}
                    className="flex w-full items-center justify-between text-left font-bold text-slate-900"
                  >
                    <span className="flex items-center gap-1.5">
                      {stOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                      {st.name} ({st.code}) — {stDistricts.length} district(s)
                    </span>
                    <span className="rounded bg-emerald-100 px-2 py-0.5 text-[11px] text-emerald-800">{st.status}</span>
                  </button>
                  {stOpen && (
                    <div className="mt-2 space-y-2 border-l-2 border-[#cce3df] pl-4">
                      {stDistricts.map((d) => {
                        const distOpen = expanded[d.id] ?? false
                        const dBlocks = blocksByDistrict.get(d.id) ?? []
                        return (
                          <div key={d.id} className="rounded-lg bg-slate-50 p-2.5">
                            <button
                              type="button"
                              onClick={() => toggleExpand(d.id)}
                              className="flex w-full items-center justify-between text-left text-sm font-semibold text-slate-800"
                            >
                              <span className="flex items-center gap-1.5">
                                {distOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                                {d.name} ({d.code})
                              </span>
                              <span className="text-xs font-normal text-slate-500">
                                {dBlocks.length} block(s) · {d.status}
                              </span>
                            </button>
                            {distOpen && dBlocks.length > 0 && (
                              <div className="mt-2 space-y-1.5 border-l border-slate-300 pl-5">
                                {dBlocks.map((b) => {
                                  const blkOpen = expanded[b.id] ?? false
                                  const bCentres = centresByBlock.get(b.id) ?? []
                                  return (
                                    <div key={b.id} className="rounded border border-slate-200 bg-white p-2">
                                      <button
                                        type="button"
                                        onClick={() => toggleExpand(b.id)}
                                        className="flex w-full items-center justify-between text-left text-xs font-semibold text-slate-700"
                                      >
                                        <span className="flex items-center gap-1">
                                          {blkOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                                          Block: {b.name} ({b.code})
                                        </span>
                                        <span className="text-slate-500">{bCentres.length} centre(s) · {b.status}</span>
                                      </button>
                                      {blkOpen && bCentres.length > 0 && (
                                        <div className="mt-1.5 space-y-1 pl-4">
                                          {bCentres.map((c) => (
                                            <div key={c.id} className="flex items-center justify-between rounded bg-[#f4faf9] px-2.5 py-1.5 text-xs">
                                              <div>
                                                <span className="font-semibold text-[#00575a]">{c.name}</span>{' '}
                                                <span className="text-slate-500">({c.udiseCode})</span>
                                              </div>
                                              <span className="text-[11px] text-slate-600">{c.principalName} · {c.status}</span>
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  )
                                })}
                              </div>
                            )}
                          </div>
                        )
                      })}
                      {stDistricts.length === 0 && (
                        <div className="py-2 text-xs text-slate-500">No districts match your current scope or filter.</div>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          <div className="mt-3">
            <Pagination page={page} pageSize={pageSize} total={states.length} onPageChange={setPage} />
          </div>
        </UiCard>
      ) : tab === 'districts' ? (
        <div className="space-y-4">
          <UiCard>
            <h3 className="mb-3 text-sm font-bold text-slate-900">Create New District</h3>
            <form onSubmit={handleCreateDistrict} className="grid gap-3 md:grid-cols-3">
              <input
                required
                value={distCode}
                onChange={(e) => setDistCode(e.target.value)}
                placeholder="Unique Code (e.g. OD-KHO)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                value={distName}
                onChange={(e) => setDistName(e.target.value)}
                placeholder="District Name (e.g. Khordha)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#006d71] px-4 py-2 text-sm font-semibold text-white"
              >
                <Plus className="h-4 w-4" />
                Add District
              </button>
            </form>
          </UiCard>
          <UiCard>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                    <th className="py-2 pr-3">Code</th>
                    <th className="py-2 pr-3">District Name</th>
                    <th className="py-2 pr-3">Blocks</th>
                    <th className="py-2 pr-3">Centres</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedDistricts.map((d) => (
                    <tr key={d.id}>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-slate-800">{d.code}</td>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">{d.name}</td>
                      <td className="py-2.5 pr-3">{d.blocksCount}</td>
                      <td className="py-2.5 pr-3">{d.centresCount}</td>
                      <td className="py-2.5 pr-3">{d.status}</td>
                      <td className="py-2.5">
                        <button
                          type="button"
                          onClick={() => void handleToggleDistrictStatus(d)}
                          className="rounded border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          {d.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3">
              <Pagination page={page} pageSize={pageSize} total={filteredDistricts.length} onPageChange={setPage} />
            </div>
          </UiCard>
        </div>
      ) : tab === 'blocks' ? (
        <div className="space-y-4">
          <UiCard>
            <h3 className="mb-3 text-sm font-bold text-slate-900">Create New Block under District</h3>
            <form onSubmit={handleCreateBlock} className="grid gap-3 md:grid-cols-4">
              <select
                required
                value={blkDistrictId}
                onChange={(e) => setBlkDistrictId(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Select Parent District</option>
                {districts.filter((d) => d.status === 'ACTIVE').map((d) => (
                  <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
                ))}
              </select>
              <input
                required
                value={blkCode}
                onChange={(e) => setBlkCode(e.target.value)}
                placeholder="Unique Block Code"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                value={blkName}
                onChange={(e) => setBlkName(e.target.value)}
                placeholder="Block Name"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#006d71] px-4 py-2 text-sm font-semibold text-white"
              >
                <Plus className="h-4 w-4" />
                Add Block
              </button>
            </form>
          </UiCard>
          <UiCard>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                    <th className="py-2 pr-3">Code</th>
                    <th className="py-2 pr-3">Block Name</th>
                    <th className="py-2 pr-3">District</th>
                    <th className="py-2 pr-3">Centres</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedBlocks.map((b) => (
                    <tr key={b.id}>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-slate-800">{b.code}</td>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">{b.name}</td>
                      <td className="py-2.5 pr-3">{districtNameMap.get(b.districtId) ?? b.districtId}</td>
                      <td className="py-2.5 pr-3">{b.centresCount}</td>
                      <td className="py-2.5 pr-3">{b.status}</td>
                      <td className="py-2.5">
                        <button
                          type="button"
                          onClick={() => void handleToggleBlockStatus(b)}
                          className="rounded border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          {b.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3">
              <Pagination page={page} pageSize={pageSize} total={filteredBlocks.length} onPageChange={setPage} />
            </div>
          </UiCard>
        </div>
      ) : tab === 'centres' ? (
        <div className="space-y-4">
          <UiCard>
            <h3 className="mb-3 text-sm font-bold text-slate-900">Create New SIOS Centre under Block</h3>
            <form onSubmit={handleCreateCentre} className="grid gap-3 md:grid-cols-3">
              <select
                required
                value={ctrBlockId}
                onChange={(e) => setCtrBlockId(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Select Parent Block</option>
                {blocks.filter((b) => b.status === 'ACTIVE').slice(0, 200).map((b) => (
                  <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
                ))}
              </select>
              <input
                required
                value={ctrCode}
                onChange={(e) => setCtrCode(e.target.value)}
                placeholder="Centre / UDISE Code (e.g. SIOS-KHO-002)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                value={ctrName}
                onChange={(e) => setCtrName(e.target.value)}
                placeholder="SIOS Centre Name"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                value={ctrPrincipal}
                onChange={(e) => setCtrPrincipal(e.target.value)}
                placeholder="Centre Head / Operator Name"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="email"
                value={ctrEmail}
                onChange={(e) => setCtrEmail(e.target.value)}
                placeholder="Official Email (optional)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#006d71] px-4 py-2 text-sm font-semibold text-white"
              >
                <Plus className="h-4 w-4" />
                Add SIOS Centre
              </button>
            </form>
          </UiCard>
          <UiCard>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                    <th className="py-2 pr-3">Centre / UDISE</th>
                    <th className="py-2 pr-3">Centre Name</th>
                    <th className="py-2 pr-3">Head / Operator</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedCentres.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-slate-800">{c.udiseCode}</td>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">{c.name}</td>
                      <td className="py-2.5 pr-3">{c.principalName}</td>
                      <td className="py-2.5 pr-3">{c.status}</td>
                      <td className="py-2.5">
                        <button
                          type="button"
                          onClick={() => void handleToggleCentreStatus(c)}
                          className="rounded border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          {c.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {filteredCentres.length > pageSize && (
              <div className="mt-3 flex items-center justify-between text-xs text-slate-600">
                <span>Showing {pagedCentres.length} of {filteredCentres.length} centres</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={page === 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="rounded border border-slate-300 px-2.5 py-1 disabled:opacity-40"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={page * pageSize >= filteredCentres.length}
                    onClick={() => setPage((p) => p + 1)}
                    className="rounded border border-slate-300 px-2.5 py-1 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </UiCard>
        </div>
      ) : (
        <UiCard>
          <h3 className="mb-3 text-sm font-bold text-slate-900">Assign Administrator to Organisation Scope</h3>
          <form onSubmit={handleAssignUser} className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Select User</label>
              <select
                required
                value={assignUserId}
                onChange={(e) => setAssignUserId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>{u.displayName} ({u.email})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Organisation Level</label>
              <select
                value={assignLevel}
                onChange={(e) => setAssignLevel(e.target.value as 'STATE' | 'DISTRICT' | 'BLOCK' | 'SCHOOL')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="STATE">State (All Districts, Blocks, Centres)</option>
                <option value="DISTRICT">District (Assigned District Only)</option>
                <option value="BLOCK">Block (Assigned Block Only)</option>
                <option value="SCHOOL">SIOS Centre (Assigned Centre Only)</option>
              </select>
            </div>
            {assignLevel === 'DISTRICT' && (
              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">Assigned District</label>
                <select
                  value={assignDistrictId}
                  onChange={(e) => setAssignDistrictId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {districts.map((d) => (
                    <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
                  ))}
                </select>
              </div>
            )}
            {assignLevel === 'BLOCK' && (
              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">Assigned Block</label>
                <select
                  value={assignBlockId}
                  onChange={(e) => setAssignBlockId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {(blocksByDistrict.get(assignDistrictId) ?? blocks.slice(0, 100)).map((b) => (
                    <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
                  ))}
                </select>
              </div>
            )}
            {assignLevel === 'SCHOOL' && (
              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">Assigned SIOS Centre</label>
                <select
                  value={assignCentreId}
                  onChange={(e) => setAssignCentreId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {centres.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} ({c.udiseCode})</option>
                  ))}
                </select>
              </div>
            )}
            <div className="md:col-span-2 flex justify-end">
              <button
                type="submit"
                className="rounded-lg bg-[#006d71] px-4 py-2 text-sm font-semibold text-white"
              >
                Save Organisation Assignment
              </button>
            </div>
          </form>
        </UiCard>
      )}
    </div>
  )
}

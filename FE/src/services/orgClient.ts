export interface OrgStateItem {
  id: string
  code: string
  name: string
  status: string
}

export interface OrgDistrictItem {
  id: string
  code: string
  name: string
  stateId: string
  stateName?: string
  status: string
  blocksCount: number
  centresCount: number
  createdAt: string
  updatedAt: string
}

export interface OrgBlockItem {
  id: string
  code: string
  name: string
  districtId: string
  districtName?: string
  status: string
  centresCount: number
  createdAt: string
  updatedAt: string
}

export interface OrgCentreItem {
  id: string
  udiseCode: string
  name: string
  stateId: string
  stateName?: string
  districtId: string
  districtName?: string
  blockId: string
  blockName?: string
  principalName: string
  principalPhone?: string | null
  principalEmail?: string | null
  readinessStatus: string
  status: string
  createdAt: string
  updatedAt: string
}

export interface OrgHierarchyResponse {
  ok: true
  states: OrgStateItem[]
  districts: OrgDistrictItem[]
  blocks: OrgBlockItem[]
  centres: OrgCentreItem[]
}

async function orgFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`/api/org${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options?.headers ?? {}) },
    ...options,
  })
  const data = await res.json().catch(() => null)
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error ?? `Organisation API failed (${res.status})`)
  }
  return data as T
}

export async function fetchOrgHierarchyApi(): Promise<OrgHierarchyResponse> {
  return orgFetch<OrgHierarchyResponse>('/hierarchy')
}

export async function createDistrictApi(payload: { code: string; name: string }): Promise<OrgDistrictItem> {
  const res = await orgFetch<{ ok: true; district: OrgDistrictItem }>('/districts', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  return res.district
}

export async function updateDistrictApi(
  id: string,
  payload: { code?: string; name?: string; status?: 'ACTIVE' | 'INACTIVE' },
): Promise<OrgDistrictItem> {
  const res = await orgFetch<{ ok: true; district: OrgDistrictItem }>(`/districts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
  return res.district
}

export async function createBlockApi(payload: {
  districtId: string
  code: string
  name: string
}): Promise<OrgBlockItem> {
  const res = await orgFetch<{ ok: true; block: OrgBlockItem }>('/blocks', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  return res.block
}

export async function updateBlockApi(
  id: string,
  payload: { districtId?: string; code?: string; name?: string; status?: 'ACTIVE' | 'INACTIVE' },
): Promise<OrgBlockItem> {
  const res = await orgFetch<{ ok: true; block: OrgBlockItem }>(`/blocks/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
  return res.block
}

export async function createCentreApi(payload: {
  blockId: string
  udiseCode: string
  name: string
  principalName: string
  principalPhone?: string
  principalEmail?: string
}): Promise<OrgCentreItem> {
  const res = await orgFetch<{ ok: true; centre: OrgCentreItem }>('/centres', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  return res.centre
}

export async function updateCentreApi(
  id: string,
  payload: {
    blockId?: string
    udiseCode?: string
    name?: string
    principalName?: string
    principalPhone?: string | null
    principalEmail?: string | null
    status?: 'ACTIVE' | 'INACTIVE'
  },
): Promise<OrgCentreItem> {
  const res = await orgFetch<{ ok: true; centre: OrgCentreItem }>(`/centres/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
  return res.centre
}

export async function assignUserToOrgApi(payload: {
  userId: string
  geographicLevel: 'STATE' | 'DISTRICT' | 'BLOCK' | 'SCHOOL'
  stateId?: string
  districtId?: string
  blockId?: string
  schoolId?: string
}): Promise<void> {
  await orgFetch<{ ok: true }>('/assign-user', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

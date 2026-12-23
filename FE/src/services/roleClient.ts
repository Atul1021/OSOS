export interface RbacRoleItem {
  id: string
  code: string
  name: string
  category: string
  description: string | null
  isSystem: boolean
  createdAt?: string
  assignedUsers: number
  permissions: string[]
}

export interface RbacPermissionItem {
  id: string
  module: string
  screen: string
  action: string
  code: string
  description: string | null
}

export interface RbacAuditItem {
  id: string
  module: string
  action: string
  recordId: string | null
  activeRole: string
  actorEmail: string
  actorName: string
  previousValue: unknown
  updatedValue: unknown
  createdAt: string
}

async function roleFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`/api/roles${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options?.headers ?? {}) },
    ...options,
  })
  const data = await res.json().catch(() => null)
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error ?? `RBAC request failed (${res.status})`)
  }
  return data as T
}

export async function fetchRolesApi(): Promise<RbacRoleItem[]> {
  const res = await roleFetch<{ ok: true; items: RbacRoleItem[] }>('/')
  return res.items
}

export async function fetchPermissionsApi(): Promise<RbacPermissionItem[]> {
  const res = await roleFetch<{ ok: true; items: RbacPermissionItem[] }>('/permissions')
  return res.items
}

export async function createRoleApi(payload: {
  code: string
  name: string
  category: string
  description?: string
  permissionCodes?: string[]
}): Promise<RbacRoleItem> {
  const res = await roleFetch<{ ok: true; role: RbacRoleItem }>('/', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  return res.role
}

export async function updateRolePermissionsApi(roleId: string, permissionCodes: string[]): Promise<string[]> {
  const res = await roleFetch<{ ok: true; permissions: string[] }>(`/${encodeURIComponent(roleId)}/permissions`, {
    method: 'PUT',
    body: JSON.stringify({ permissionCodes }),
  })
  return res.permissions
}

export async function createPermissionApi(payload: {
  module: string
  action: string
  code: string
  description?: string
}): Promise<RbacPermissionItem> {
  const res = await roleFetch<{ ok: true; permission: RbacPermissionItem }>('/permissions', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  return res.permission
}

export async function fetchRbacAuditApi(): Promise<RbacAuditItem[]> {
  const res = await roleFetch<{ ok: true; items: RbacAuditItem[] }>('/audit')
  return res.items
}

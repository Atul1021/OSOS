export interface UserRoleBadge {
  assignmentId?: string
  roleId: string
  code: string
  name: string
  category?: string
}

export interface ManagedUserItem {
  id: string
  email: string
  status: 'ACTIVE' | 'SUSPENDED' | 'LOCKED' | 'PENDING_VERIFICATION'
  failedLoginAttempts?: number
  lockedUntil?: string | null
  mustChangePassword: boolean
  lastLoginAt: string | null
  createdAt: string
  displayName: string
  firstName: string
  lastName: string
  designation: string
  roles: UserRoleBadge[]
}

async function userFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`/api/users${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options?.headers ?? {}) },
    ...options,
  })
  const data = await res.json().catch(() => null)
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error ?? `User API request failed (${res.status})`)
  }
  return data as T
}

export async function fetchUsersApi(q?: string, status?: string): Promise<ManagedUserItem[]> {
  const params = new URLSearchParams()
  if (q) params.set('q', q)
  if (status && status !== 'ALL') params.set('status', status)
  const qs = params.toString() ? `?${params.toString()}` : ''
  const res = await userFetch<{ ok: true; items: ManagedUserItem[] }>(qs)
  return res.items
}

export async function createUserApi(payload: {
  email: string
  password: string
  firstName: string
  lastName: string
  designation?: string
  roleCodes: string[]
}): Promise<ManagedUserItem> {
  const res = await userFetch<{ ok: true; user: ManagedUserItem }>('/', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  return res.user
}

export async function updateUserApi(
  userId: string,
  payload: {
    firstName?: string
    lastName?: string
    designation?: string | null
    status?: 'ACTIVE' | 'SUSPENDED' | 'LOCKED'
    mustChangePassword?: boolean
    unlockAccount?: boolean
  },
): Promise<void> {
  await userFetch<{ ok: true }>(`/${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export async function syncUserRolesApi(userId: string, roleCodes: string[]): Promise<UserRoleBadge[]> {
  const res = await userFetch<{ ok: true; roles: UserRoleBadge[] }>(`/${encodeURIComponent(userId)}/roles`, {
    method: 'PUT',
    body: JSON.stringify({ roleCodes }),
  })
  return res.roles
}

export interface UserPermissionOverrides {
  web: Record<string, boolean>
  mobile: Record<string, boolean>
}

export async function fetchUserOverridesApi(userId: string): Promise<UserPermissionOverrides> {
  const res = await userFetch<{ ok: true; overrides: UserPermissionOverrides }>(
    `/${encodeURIComponent(userId)}/overrides`,
  )
  return res.overrides
}

export async function saveUserOverridesApi(
  userId: string,
  overrides: UserPermissionOverrides,
): Promise<UserPermissionOverrides> {
  const res = await userFetch<{ ok: true; overrides: UserPermissionOverrides }>(
    `/${encodeURIComponent(userId)}/overrides`,
    {
      method: 'PUT',
      body: JSON.stringify(overrides),
    },
  )
  return res.overrides
}

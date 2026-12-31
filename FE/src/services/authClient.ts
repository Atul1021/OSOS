import { apiGet, apiPost, apiPostFormData, clearAccessToken, setAccessToken } from './apiClient'

export interface AuthUserScope {
  geographicLevel: string | null
  stateId: string | null
  districtId: string | null
  blockId: string | null
  clusterId: string | null
  schoolId: string | null
  studentAccessMode: string
  aiToolsAllowed: boolean
}

export interface AuthUser {
  id: string
  email: string
  status: string
  roleId: string
  displayName: string
  language: string
  phoneMasked: string | null
  mustChangePassword: boolean
  passwordExpired: boolean
  roleCodes?: string[]
  permissions?: string[]
  scopes?: AuthUserScope[]
}

export interface GeoStateItem {
  id: string
  code: string
  lgdCode: string | null
  name: string
  nameOdia: string | null
}

export interface GeoDistrictItem {
  id: string
  stateId: string
  code: string
  lgdCode: string | null
  name: string
  nameOdia: string | null
}

export interface GeoBlockItem {
  id: string
  districtId: string
  code: string
  lgdCode: string | null
  name: string
  nameOdia: string | null
}

export interface UploadedDocumentMeta {
  fileKey: string
  fileName: string
  mimeType: string
  fileSize: number
  localPreviewUrl?: string
}

export interface StudentIdentityDocumentPayload {
  docCategory: 'GOVT_ID' | 'EDU_REGISTRY_ID' | 'ELIGIBILITY_PROOF' | 'PARENT_GOVT_ID'
  docType:
    | 'AADHAAR'
    | 'PAN'
    | 'VOTER_ID'
    | 'DRIVING_LICENSE'
    | 'APAAR'
    | 'UDISE_PEN'
    | 'STATE_REGISTRY'
    | 'LAST_SCHOOL_TC'
    | 'MLC_UNDERTAKING'
    | 'PARENT_REQUEST'
    | 'CASTE_CERTIFICATE'
    | 'STUDENT_SIGNATURE'
  idNumber?: string
  fileKey?: string
  fileName?: string
  mimeType?: string
  fileSize?: number
}

export interface StudentRegisterPayload {
  email: string
  password?: string
  firstName: string
  middleName?: string
  lastName: string
  phone: string
  roleId: 'student'
  dateOfBirth: string
  gender: string
  socialCategory: string
  isPwd: boolean
  pwdCategory?: string
  fatherName: string
  motherName: string
  guardianName?: string
  addressLine: string
  stateId: string
  districtId: string
  blockId: string
  pinCode: string
  courseLevel: 'SECONDARY_X' | 'PREPARATORY'
  gradeId?: string
  subjectIds?: string[]
  lastQualification: string
  preferredMedium: 'or' | 'en' | 'hi'
  preferredSchoolId?: string
  photoFileKey?: string
  dpdpConsent: boolean
  identityDocuments?: StudentIdentityDocumentPayload[]
  customFields?: Record<string, unknown>
}

export interface RegisterStudentResult {
  pendingApproval: boolean
  user?: AuthUser
  student: { id: string; studentCode: string; usid: string | null } | null
}

export type LoginResult =
  | { requiresOtp: false; user: AuthUser }
  | { requiresOtp: true; challengeId: string; maskedPhone: string }

export async function loginAuthWithOtp(email: string, password: string): Promise<LoginResult> {
  const res = await apiPost<{
    ok: true
    requiresOtp?: boolean
    challengeId?: string
    maskedPhone?: string
    user?: AuthUser
  }>('/api/auth/login', { email, password })
  if (res.requiresOtp && res.challengeId) {
    return {
      requiresOtp: true,
      challengeId: res.challengeId,
      maskedPhone: res.maskedPhone ?? '******',
    }
  }
  return { requiresOtp: false, user: res.user! }
}

export async function verifyLoginOtpAuth(challengeId: string, otp: string): Promise<AuthUser> {
  const res = await apiPost<{ ok: true; user: AuthUser }>('/api/auth/verify-login-otp', {
    challengeId,
    otp,
  })
  return res.user
}

export async function loginAuth(email: string, password: string): Promise<AuthUser> {
  const res = await apiPost<{ ok: true; user: AuthUser }>('/api/auth/login', { email, password })
  return res.user!
}

export async function registerAuth(payload: {
  email: string
  password: string
  firstName: string
  lastName: string
  phone?: string
  roleId?: string
}): Promise<AuthUser> {
  const res = await apiPost<{ ok: true; user: AuthUser }>('/api/auth/register', payload)
  return res.user
}

export async function registerStudentAuth(payload: StudentRegisterPayload): Promise<RegisterStudentResult> {
  const res = await apiPost<{
    ok: true
    pendingApproval?: boolean
    user?: AuthUser
    student: { id: string; studentCode: string; usid: string | null } | null
  }>('/api/auth/register', payload)
  return {
    pendingApproval: Boolean(res.pendingApproval),
    user: res.user,
    student: res.student,
  }
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  try {
    const res = await apiGet<{ ok: true; user: AuthUser }>('/api/auth/me')
    return res.user
  } catch {
    return null
  }
}

export async function changePasswordAuth(currentPassword: string, newPassword: string): Promise<AuthUser> {
  const res = await apiPost<{ ok: true; accessToken?: string; user: AuthUser }>('/api/auth/change-password', {
    currentPassword,
    newPassword,
  })
  if (res.accessToken) setAccessToken(res.accessToken)
  return res.user
}

export async function logoutAuth(): Promise<void> {
  clearAccessToken()
  await apiPost<{ ok: true }>('/api/auth/logout').catch(() => null)
}

export async function uploadStudentDocument(file: File, mode: 'document' | 'image' = 'document'): Promise<UploadedDocumentMeta> {
  const formData = new FormData()
  formData.append('mode', mode)
  formData.append('file', file)
  const res = await apiPostFormData<{ ok: true } & UploadedDocumentMeta>(
    `/api/auth/upload-document?mode=${mode}`,
    formData,
  )
  return {
    fileKey: res.fileKey,
    fileName: res.fileName,
    mimeType: res.mimeType,
    fileSize: res.fileSize,
  }
}

export async function fetchGeoStates(): Promise<GeoStateItem[]> {
  const res = await apiGet<{ ok: true; items: GeoStateItem[] }>('/api/org/geo/states')
  return res.items
}

export async function fetchGeoDistricts(stateId: string): Promise<GeoDistrictItem[]> {
  const res = await apiGet<{ ok: true; items: GeoDistrictItem[] }>(
    `/api/org/geo/districts?stateId=${encodeURIComponent(stateId)}`,
  )
  return res.items
}

export async function fetchGeoBlocks(districtId: string): Promise<GeoBlockItem[]> {
  const res = await apiGet<{ ok: true; items: GeoBlockItem[] }>(
    `/api/org/geo/blocks?districtId=${encodeURIComponent(districtId)}`,
  )
  return res.items
}

export interface PublicStudyCentreItem {
  id: string
  name: string
  centreCode: string | null
  udiseCode: string
  stateId: string
  districtId: string
  blockId: string
  offeredGradeIds?: string[]
  offeredSubjectIds?: string[]
}

export async function fetchPublicStudyCentres(districtId?: string): Promise<PublicStudyCentreItem[]> {
  const q = districtId ? `?districtId=${encodeURIComponent(districtId)}` : ''
  const res = await apiGet<{ ok: true; items: PublicStudyCentreItem[] }>(`/api/org/study-centres${q}`)
  return res.items ?? []
}

export interface RegistrationOptionConfig {
  value: string
  label: string
  requiresCertificate?: boolean
}

export interface RegistrationSubFieldConfig {
  key: string
  label: string
  visible: boolean
  required?: boolean
  uniqueCheck: boolean
  minLength: number
  maxLength: number
  digitsOnly: boolean
  errorMessage: string
}

export interface RegistrationFieldConfig {
  key: string
  step: 1 | 2 | 3 | 4 | 5
  label: string
  kind: 'text' | 'digits' | 'date' | 'select' | 'upload' | 'consent'
  isCustom?: boolean
  visible: boolean
  required: boolean
  lockedVisible?: boolean
  lockedRequired?: boolean
  conditionalNote?: string
  minLength?: number
  maxLength?: number
  digitsOnly?: boolean
  lettersOnly?: boolean
  uniqueCheck?: boolean
  minAge?: number | null
  noFutureDate?: boolean
  uploadMode?: 'image' | 'document'
  maxSizeMb?: number
  blockDoubleExt?: boolean
  options?: RegistrationOptionConfig[]
  subFields?: RegistrationSubFieldConfig[]
  errorMessage: string
}

export type RegistrationFormType = 'STUDENT' | 'CENTRE' | 'USER' | 'CONTENT' | 'SYLLABUS' | 'QUIZ' | 'QUESTION_BANK' | 'ASSIGNMENT'

export async function fetchRegistrationConfig(formType: RegistrationFormType = 'STUDENT'): Promise<{
  fields: RegistrationFieldConfig[]
  updatedAt: string | null
}> {
  const res = await apiGet<{ ok: true; fields: RegistrationFieldConfig[]; updatedAt: string | null }>(
    `/api/org/registration-config?formType=${formType}`,
  )
  return { fields: res.fields, updatedAt: res.updatedAt }
}

export async function saveRegistrationConfig(payload: {
  formType: RegistrationFormType
  reset?: boolean
  fields?: RegistrationFieldConfig[]
}): Promise<{ fields: RegistrationFieldConfig[]; updatedAt: string | null }> {
  const res = await apiPost<{ ok: true; fields: RegistrationFieldConfig[]; updatedAt: string | null }>(
    '/api/org/registration-config',
    payload,
  )
  return { fields: res.fields, updatedAt: res.updatedAt }
}

export interface ActiveSessionItem {
  id: string
  userAgent: string
  ipAddress: string
  deviceType?: string
  osName?: string
  browserName?: string
  lastActivityAt?: string
  createdAt: string
  expiresAt: string
  isCurrent: boolean
}

export interface LoginHistoryItem {
  id: string
  roleCode: string | null
  loginStatus: string
  failureReason: string | null
  authMethod: string
  ipAddress: string | null
  deviceType: string | null
  osName: string | null
  osVersion: string | null
  browserName: string | null
  browserVersion: string | null
  isActive: boolean
  loggedInAt: string
  lastActivityAt: string
  loggedOutAt: string | null
  logoutReason: string | null
}

export async function fetchSessionsApi(): Promise<ActiveSessionItem[]> {
  const res = await apiGet<{ ok: true; items: ActiveSessionItem[] }>('/api/auth/sessions')
  return res.items
}

export async function fetchLoginHistoryApi(page = 1, pageSize = 10): Promise<{ total: number; items: LoginHistoryItem[] }> {
  const res = await apiGet<{ ok: true; total: number; items: LoginHistoryItem[] }>(
    `/api/auth/login-history?page=${page}&pageSize=${pageSize}`,
  )
  return { total: res.total, items: res.items }
}

export async function revokeSessionApi(sessionId: string): Promise<void> {
  const res = await fetch(`/api/auth/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE',
    credentials: 'include',
  })
  const data = await res.json().catch(() => null)
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error ?? 'Failed to revoke session')
  }
}

export async function updateProfileApi(payload: {
  firstName?: string
  lastName?: string
  language?: 'en' | 'or' | 'hi'
}): Promise<AuthUser> {
  const res = await fetch('/api/auth/profile', {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  const data = await res.json().catch(() => null)
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error ?? 'Failed to update profile')
  }
  return data.user as AuthUser
}

export async function forgotPasswordApi(email: string): Promise<{ message: string; devOtp?: string }> {
  const res = await apiPost<{ ok: true; message: string; devOtp?: string }>('/api/auth/forgot-password', { email })
  return { message: res.message, devOtp: res.devOtp }
}

export async function resetPasswordApi(payload: {
  email: string
  otp: string
  newPassword: string
}): Promise<string> {
  const res = await apiPost<{ ok: true; message: string }>('/api/auth/reset-password', payload)
  return res.message
}

export async function checkCentreAvailabilityApi(payload: {
  udiseCode?: string
  email?: string
  phone?: string
}): Promise<{ ok: boolean; conflicts: Record<string, string> }> {
  return apiPost<{ ok: boolean; conflicts: Record<string, string> }>('/api/auth/check-centre-availability', payload)
}

export interface RegisterCentrePayload {
  name: string
  udiseCode: string
  bseCode?: string
  categoryId: string
  managementType: 'STATE_GOVT' | 'SSD_TRIBAL' | 'GOVT_AIDED' | 'PRIVATE_UNAIDED'
  mediums: string[]
  affiliationDocKey: string
  affiliationDocName?: string
  addressLine: string
  stateId: string
  districtId: string
  blockId: string
  pinCode: string
  principalName: string
  principalPhone: string
  principalEmail: string
  coordinatorName?: string
  coordinatorPhone?: string
  headGovtIdType?: '' | 'AADHAAR' | 'PAN' | 'VOTER_ID'
  headGovtIdNumber?: string
  authLetterKey?: string
  classroomsCount: number
  seatingCapacity: number
  hasComputerLab: boolean
  computersCount: number
  internetType: 'BROADBAND_FIBER' | 'MOBILE_4G_5G' | 'INTERMITTENT' | 'NONE'
  powerBackup: 'SOLAR_INVERTER' | 'GENERATOR_INVERTER' | 'GRID_ONLY'
  buildingPhotoKey: string
  offeredGradeIds?: string[]
  offeredSubjectIds?: string[]
  dpdpConsent: true
  language?: 'en' | 'hi' | 'or'
  customFields?: Record<string, unknown>
}

export interface AcademicCatalogGrade {
  id: string
  code: string
  name: string
  displayOrder: number
}

export interface AcademicCatalogSubject {
  id: string
  code: string
  name: string
  categoryName: string | null
  subjectTypeName: string | null
  subjectTypeCode: string | null
  gradeIds: string[]
}

export async function fetchAcademicCatalog(): Promise<{
  ok: boolean
  grades: AcademicCatalogGrade[]
  subjects: AcademicCatalogSubject[]
}> {
  return apiGet('/api/auth/academic-catalog')
}

export async function registerCentreApi(
  payload: RegisterCentrePayload,
): Promise<{ ok: boolean; centreCode: string; schoolId: string; status: string; message: string }> {
  return apiPost<{ ok: boolean; centreCode: string; schoolId: string; status: string; message: string }>(
    '/api/auth/register-centre',
    payload,
  )
}

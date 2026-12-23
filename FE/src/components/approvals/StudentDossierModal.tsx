import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  CheckCircle2,
  Clock,
  FileText,
  KeyRound,
  Loader2,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react'
import { apiGet, apiPost } from '../../services/apiClient'
import { useAppStore } from '../../store/useAppStore'
import {
  formatCourseLevel,
  formatDocType,
  formatMedium,
  formatSocialCategory,
} from '../../utils/formatters'
import { RemarkTextarea } from '../ui/RemarkTextarea'
import { SelectDropdown } from '../ui/SelectDropdown'
import type { ApprovalCredentialsData } from './ApprovalCredentialsModal'
import {
  DocumentCardList,
  type DossierDocumentItem,
  SecureDocumentModal,
} from './SecureDocumentModal'

interface IdentityDocDetail {
  id: string
  docCategory: string
  docType: string
  idNumberMasked: string | null
  hasEncryptedNumber: boolean
  fileKey: string | null
  fileName: string | null
  mimeType: string | null
  fileSize: number | null
  verified: boolean
}

interface StudentDetail {
  id: string
  usid: string
  studentCode: string
  fullName: string
  firstName: string
  middleName: string
  lastName: string
  email: string
  phone: string
  avatarUrl: string | null
  gender: string | null
  dateOfBirth: string | null
  socialCategory: string | null
  isPwd: boolean
  pwdCategory: string | null
  fatherName: string | null
  motherName: string | null
  guardianName: string | null
  addressLine: string | null
  state: { id: string; name: string } | null
  district: { id: string; name: string } | null
  block: { id: string; name: string } | null
  pinCode: string | null
  courseLevel: string | null
  lastQualification: string | null
  preferredMedium: string | null
  customFields?: Record<string, unknown>
  approvalMeta?: { status?: string; remark?: string; reviewedAt?: string } | null
  approvalStatus: 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED'
  assignedSchool: { id: string; name: string; udiseCode: string } | null
  grade?: { id: string; code: string; name: string } | null
  subjects?: Array<{
    id: string
    code: string
    name: string
    categoryName: string | null
    subjectTypeName: string | null
    isCompulsory: boolean
  }>
  createdAt: string
  identityDocuments: IdentityDocDetail[]
}

interface StudyCentreOption {
  id: string
  name: string
  udiseCode: string
}

function StatusPill({ status }: { status: StudentDetail['approvalStatus'] }) {
  if (status === 'APPROVED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
        <CheckCircle2 className="h-3 w-3" /> Approved
      </span>
    )
  }
  if (status === 'REJECTED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200">
        <XCircle className="h-3 w-3" /> Rejected
      </span>
    )
  }
  if (status === 'DRAFT') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-300">
        <FileText className="h-3 w-3" /> Draft
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-200">
      <Clock className="h-3 w-3" /> Pending Approval
    </span>
  )
}

export function StudentDossierModal({
  studentId,
  mode = 'view',
  onClose,
  onDecisionSuccess,
  onApproved,
}: {
  studentId: string | null
  mode?: 'view' | 'approval'
  onClose: () => void
  onDecisionSuccess?: () => void
  onApproved?: (creds: ApprovalCredentialsData) => void
}) {
  const notify = useAppStore((s) => s.notify)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [detail, setDetail] = useState<StudentDetail | null>(null)
  const [studyCentres, setStudyCentres] = useState<StudyCentreOption[]>([])
  const [decryptedIds, setDecryptedIds] = useState<Record<string, string>>({})
  const [previewDoc, setPreviewDoc] = useState<DossierDocumentItem | null>(null)

  // Approval decision state
  const [selectedSchoolId, setSelectedSchoolId] = useState('')
  const [remark, setRemark] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [decisionError, setDecisionError] = useState('')
  const [issuedCredentials, setIssuedCredentials] = useState<{
    usid: string
    temporaryPassword: string
    schoolName?: string | null
  } | null>(null)

  useEffect(() => {
    if (!studentId) {
      setDetail(null)
      return
    }
    let cancelled = false
    setLoading(true)
    setError('')
    setDecryptedIds({})
    setDecisionError('')
    setIssuedCredentials(null)
    setRemark('')

    apiGet<{ ok: boolean; student: StudentDetail; studyCentres: StudyCentreOption[] }>(
      `/api/approvals/students/${encodeURIComponent(studentId)}`,
    )
      .then((res) => {
        if (cancelled) return
        setDetail(res.student)
        setStudyCentres(res.studyCentres ?? [])
        setSelectedSchoolId(res.student.assignedSchool?.id ?? '')
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load student dossier.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [studentId])

  if (!studentId) return null

  const handleDecrypt = async (docId: string) => {
    try {
      const res = await apiPost<{ ok: boolean; idNumber: string }>('/api/auth/student-identity/decrypt', {
        documentId: docId,
      })
      setDecryptedIds((prev) => ({ ...prev, [docId]: res.idNumber }))
    } catch (err) {
      setDecisionError(err instanceof Error ? err.message : 'Unable to decrypt ID number.')
    }
  }

  const handleDecision = async (decision: 'APPROVE' | 'REJECT') => {
    if (!detail) return
    setDecisionError('')
    if (decision === 'REJECT' && remark.trim().length < 3) {
      setDecisionError('Please enter a rejection reason (at least 3 characters).')
      return
    }
    setSubmitting(true)
    try {
      const res = await apiPost<{
        ok: boolean
        usid: string
        loginEmail?: string
        temporaryPassword?: string
        assignedSchoolName?: string | null
        smsResult?: ApprovalCredentialsData['smsResult']
      }>(`/api/approvals/students/${encodeURIComponent(detail.id)}/decision`, {
        decision,
        schoolId: selectedSchoolId || undefined,
        remark: remark.trim() || undefined,
      })
      onDecisionSuccess?.()
      if (decision === 'APPROVE') {
        notify(`${detail.fullName} approved · USID: ${res.usid}`)
        onApproved?.({
          kind: 'student',
          name: detail.fullName,
          codeLabel: 'Activated USID',
          codeValue: res.usid,
          loginEmail: res.loginEmail || detail.email,
          temporaryPassword: res.temporaryPassword || 'Generated',
          assignedSchoolName: res.assignedSchoolName,
          smsResult: res.smsResult ?? null,
        })
      } else {
        notify(`${detail.fullName} application rejected.`)
      }
      onClose()
    } catch (err) {
      setDecisionError(err instanceof Error ? err.message : 'Unable to submit decision.')
    } finally {
      setSubmitting(false)
    }
  }

  const docsList: DossierDocumentItem[] = []
  if (detail?.avatarUrl) {
    docsList.push({
      id: 'student-photo',
      label: 'Student Photograph',
      fileKey: detail.avatarUrl,
      fileName: 'Student Photograph',
      mimeType: 'image/jpeg',
      subLabel: 'Passport-size photograph',
    })
  }
  for (const d of detail?.identityDocuments ?? []) {
    if (d.fileKey) {
      const hasRealMask = Boolean(d.idNumberMasked && /[^*]/.test(d.idNumberMasked))
      docsList.push({
        id: d.id,
        label: formatDocType(d.docType),
        fileKey: d.fileKey,
        fileName: d.fileName,
        mimeType: d.mimeType,
        subLabel: hasRealMask ? `ID: ${d.idNumberMasked}` : formatDocType(d.docCategory),
      })
    }
  }

  const customEntries = Object.entries(detail?.customFields ?? {}).filter(
    ([k]) => !k.startsWith('_') && k !== 'dpdpConsent',
  )
  const dpdpAccepted = detail?.customFields?.dpdpConsent === true || detail?.approvalStatus === 'APPROVED' || detail?.approvalStatus === 'PENDING'

  return (
    <>
      {createPortal(
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-900/50 p-6 backdrop-blur-md"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose()
          }}
        >
          <div
            style={{ width: '80%', maxWidth: '980px', height: '84%', maxHeight: '84%' }}
            className="flex min-w-[320px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">
                    {detail?.fullName || 'Student Application Dossier'}
                  </h3>
                  {detail && <StatusPill status={detail.approvalStatus} />}
                </div>
                {detail && (
                  <p className="mt-0.5 text-xs text-slate-500">
                    USID / Code: <span className="font-mono font-semibold text-[#0B7A75]">{detail.usid}</span>
                    {' · '}Submitted {new Date(detail.createdAt).toLocaleDateString('en-IN')}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close student dossier"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 sm:p-6 text-xs">
              {loading ? (
                <div className="flex items-center justify-center gap-2 py-12 text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-[#0B7A75]" />
                  Loading full student dossier…
                </div>
              ) : error || !detail ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-700">
                  {error || 'Student record not found.'}
                </div>
              ) : (
                <>
                  {issuedCredentials && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
                      <div className="font-bold">Student Approved &amp; USID Activated</div>
                      <div className="mt-1 space-y-0.5">
                        <div>USID: <strong className="font-mono">{issuedCredentials.usid}</strong></div>
                        <div>Temporary Password: <strong className="font-mono">{issuedCredentials.temporaryPassword}</strong></div>
                        {issuedCredentials.schoolName && (
                          <div>Study Centre: <strong>{issuedCredentials.schoolName}</strong></div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* 1. Personal & Family */}
                  <section className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                    <h4 className="mb-2.5 text-[11px] font-bold tracking-wider text-[#0B7A75] uppercase">
                      1. Personal &amp; Family Details
                    </h4>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <div><span className="text-slate-500">First Name:</span> <strong className="text-slate-900">{detail.firstName || '—'}</strong></div>
                      <div><span className="text-slate-500">Middle Name:</span> <strong className="text-slate-900">{detail.middleName || '—'}</strong></div>
                      <div><span className="text-slate-500">Last Name:</span> <strong className="text-slate-900">{detail.lastName || '—'}</strong></div>
                      <div><span className="text-slate-500">Date of Birth:</span> <strong className="text-slate-900">{detail.dateOfBirth ? new Date(detail.dateOfBirth).toLocaleDateString('en-IN') : '—'}</strong></div>
                      <div><span className="text-slate-500">Gender:</span> <strong className="text-slate-900">{detail.gender || '—'}</strong></div>
                      <div><span className="text-slate-500">Social Category:</span> <strong className="text-slate-900">{formatSocialCategory(detail.socialCategory)}</strong></div>
                      <div><span className="text-slate-500">Father&apos;s Name:</span> <strong className="text-slate-900">{detail.fatherName || '—'}</strong></div>
                      <div><span className="text-slate-500">Mother&apos;s Name:</span> <strong className="text-slate-900">{detail.motherName || '—'}</strong></div>
                      <div><span className="text-slate-500">Guardian:</span> <strong className="text-slate-900">{detail.guardianName || '—'}</strong></div>
                      <div className="sm:col-span-3">
                        <span className="text-slate-500">Person with Disability (PwD):</span>{' '}
                        <strong className="text-slate-900">
                          {detail.isPwd ? `Yes (${detail.pwdCategory || 'Declared'})` : 'No'}
                        </strong>
                      </div>
                    </div>
                  </section>

                  {/* 2. Address */}
                  <section className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                    <h4 className="mb-2.5 text-[11px] font-bold tracking-wider text-[#0B7A75] uppercase">
                      2. Residential Address
                    </h4>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div className="sm:col-span-2"><span className="text-slate-500">Address Line:</span> <strong className="text-slate-900">{detail.addressLine || '—'}</strong></div>
                      <div><span className="text-slate-500">State / UT:</span> <strong className="text-slate-900">{detail.state?.name || '—'}</strong></div>
                      <div><span className="text-slate-500">District:</span> <strong className="text-slate-900">{detail.district?.name || '—'}</strong></div>
                      <div><span className="text-slate-500">Block / ULB:</span> <strong className="text-slate-900">{detail.block?.name || '—'}</strong></div>
                      <div><span className="text-slate-500">PIN Code:</span> <strong className="font-mono text-slate-900">{detail.pinCode || '—'}</strong></div>
                    </div>
                  </section>

                  {/* 3. Academics & Identity Numbers */}
                  <section className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                    <h4 className="mb-2.5 text-[11px] font-bold tracking-wider text-[#0B7A75] uppercase">
                      3. Academics &amp; Identity Numbers
                    </h4>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div><span className="text-slate-500">Course / Grade:</span> <strong className="text-slate-900">{detail.grade ? `${detail.grade.name} (${detail.grade.code})` : formatCourseLevel(detail.courseLevel)}</strong></div>
                      <div><span className="text-slate-500">Last Qualification:</span> <strong className="text-slate-900">{detail.lastQualification || '—'}</strong></div>
                      <div><span className="text-slate-500">Preferred Medium:</span> <strong className="text-slate-900">{formatMedium(detail.preferredMedium)}</strong></div>
                      <div><span className="text-slate-500">Assigned Study Centre:</span> <strong className="text-slate-900">{detail.assignedSchool?.name || 'Unassigned'}</strong></div>
                    </div>

                    {(detail.subjects?.length ?? 0) > 0 && (
                      <div className="mt-3 border-t border-slate-200 pt-3">
                        <div className="mb-1.5 font-semibold text-slate-700">
                          Enrolled Subjects ({detail.subjects!.length})
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {detail.subjects!.map((s) => (
                            <span
                              key={s.id}
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold ${
                                s.isCompulsory
                                  ? 'bg-[#e7f6f1] text-[#0B7A75] ring-1 ring-[#0B7A75]/20'
                                  : 'bg-slate-100 text-slate-700 ring-1 ring-slate-200'
                              }`}
                            >
                              <span>{s.name}</span>
                              <span className="font-mono text-[10px] opacity-80">({s.code})</span>
                              {s.subjectTypeName && (
                                <span className="text-[10px] opacity-75">· {s.subjectTypeName}</span>
                              )}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {detail.identityDocuments.length > 0 && (
                      <div className="mt-3 space-y-2 border-t border-slate-200 pt-3">
                        <div className="font-semibold text-slate-700">Declared Identity / Eligibility Records</div>
                        {detail.identityDocuments.map((doc) => (
                          <div key={doc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
                            <div>
                              <span className="font-semibold text-slate-900">{formatDocType(doc.docType)}</span>
                              <span className="ml-2 font-mono text-slate-600">
                                {decryptedIds[doc.id] || doc.idNumberMasked || 'No number'}
                              </span>
                            </div>
                            {doc.docType === 'AADHAAR' && doc.hasEncryptedNumber && !decryptedIds[doc.id] && (
                              <button
                                type="button"
                                onClick={() => void handleDecrypt(doc.id)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-[#0B7A75] hover:bg-white"
                              >
                                <KeyRound className="h-3 w-3" /> Unmask
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* 4. Contact & Custom Fields */}
                  <section className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                    <h4 className="mb-2.5 text-[11px] font-bold tracking-wider text-[#0B7A75] uppercase">
                      4. Contact &amp; Additional Information
                    </h4>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div><span className="text-slate-500">Mobile Number:</span> <strong className="text-slate-900">{detail.phone || '—'}</strong></div>
                      <div><span className="text-slate-500">Email Address:</span> <strong className="text-slate-900">{detail.email || '—'}</strong></div>
                      <div>
                        <span className="text-slate-500">DPDP Act, 2023 Consent:</span>{' '}
                        <strong className="text-emerald-700">{dpdpAccepted ? 'Accepted & Declared' : 'Pending'}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Application Code:</span>{' '}
                        <strong className="font-mono text-slate-900">{detail.studentCode || detail.usid}</strong>
                      </div>
                      {detail.approvalMeta?.remark && (
                        <div className="sm:col-span-2">
                          <span className="text-slate-500">Review Remark:</span>{' '}
                          <strong className="text-slate-900">{detail.approvalMeta.remark}</strong>
                        </div>
                      )}
                      {customEntries.map(([k, v]) => (
                        <div key={k}>
                          <span className="text-slate-500">{formatDocType(k)}:</span>{' '}
                          <strong className="text-slate-900">
                            {v && typeof v === 'object' ? (v as { fileName?: string }).fileName || 'Uploaded' : String(v || '—')}
                          </strong>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* 5. Uploaded Documents (click to open in modal) */}
                  <section className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h4 className="text-[11px] font-bold tracking-wider text-[#0B7A75] uppercase">
                        5. Uploaded Documents ({docsList.length})
                      </h4>
                      <span className="text-[11px] text-slate-500">Click any document to preview</span>
                    </div>
                    <DocumentCardList documents={docsList} onPreview={setPreviewDoc} />
                  </section>
                </>
              )}
            </div>

            {/* Approval Decision Footer (only in Approval mode for PENDING records) */}
            {mode === 'approval' && detail && detail.approvalStatus === 'PENDING' && !issuedCredentials && (
              <div className="shrink-0 space-y-3 border-t border-slate-200 bg-slate-50 px-6 py-4 text-xs">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Assign Study Centre</label>
                    <SelectDropdown
                      value={selectedSchoolId}
                      onChange={setSelectedSchoolId}
                      options={[
                        { value: '', label: 'Select Study Centre (optional)' },
                        ...studyCentres.map((c) => ({ value: c.id, label: `${c.name} (${c.udiseCode})` })),
                      ]}
                      placeholder="Select Study Centre"
                    />
                  </div>
                  <div>
                    <RemarkTextarea
                      label="Verification Remark"
                      value={remark}
                      onChange={setRemark}
                      maxWords={150}
                      rows={2}
                      disabled={submitting}
                    />
                  </div>
                </div>
                {decisionError && <div className="font-medium text-rose-600">{decisionError}</div>}
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleDecision('REJECT')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleDecision('APPROVE')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B7A75] px-4 py-2 text-xs font-semibold text-white hover:bg-[#09635f] disabled:opacity-50"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" /> {submitting ? 'Processing…' : 'Approve & Issue USID'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>,
        document.body,
      )}

      <SecureDocumentModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />
    </>
  )
}

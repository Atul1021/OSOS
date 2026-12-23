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
  formatDocType,
  formatInfraValue,
  formatManagementType,
} from '../../utils/formatters'
import { RemarkTextarea } from '../ui/RemarkTextarea'
import type { ApprovalCredentialsData } from './ApprovalCredentialsModal'
import {
  DocumentCardList,
  type DossierDocumentItem,
  SecureDocumentModal,
} from './SecureDocumentModal'

interface CentreDetail {
  id: string
  centreCode: string
  udiseCode: string
  bseCode: string | null
  name: string
  category: { id: string; name: string } | null
  schoolType: { id: string; name: string } | null
  managementType: string | null
  mediums: string[]
  addressLine: string | null
  state: { id: string; name: string } | null
  district: { id: string; name: string } | null
  block: { id: string; name: string } | null
  pinCode: string | null
  principalName: string
  principalPhone: string | null
  principalEmail: string | null
  coordinatorName: string | null
  coordinatorPhone: string | null
  headGovtIdType: string | null
  headGovtIdMasked: string | null
  hasEncryptedHeadId: boolean
  readinessDetails?: Record<string, unknown> | null
  offeredGrades?: Array<{ id: string; code: string; name: string }>
  offeredSubjects?: Array<{
    id: string
    code: string
    name: string
    categoryName?: string | null
    subjectTypeCode?: string | null
    subjectTypeName?: string | null
    gradeNames?: string[]
  }>
  documents?: Record<string, unknown> | null
  approvalMeta?: { status?: string; remark?: string; reviewedAt?: string } | null
  approvalStatus: 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED'
  createdAt: string
}

function StatusPill({ status }: { status: CentreDetail['approvalStatus'] }) {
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

export function CentreDossierModal({
  centreId,
  mode = 'view',
  onClose,
  onDecisionSuccess,
  onApproved,
}: {
  centreId: string | null
  mode?: 'view' | 'approval'
  onClose: () => void
  onDecisionSuccess?: () => void
  onApproved?: (creds: ApprovalCredentialsData) => void
}) {
  const notify = useAppStore((s) => s.notify)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [detail, setDetail] = useState<CentreDetail | null>(null)
  const [decryptedHeadId, setDecryptedHeadId] = useState('')
  const [previewDoc, setPreviewDoc] = useState<DossierDocumentItem | null>(null)

  const [remark, setRemark] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [decisionError, setDecisionError] = useState('')

  useEffect(() => {
    if (!centreId) {
      setDetail(null)
      return
    }
    let cancelled = false
    setLoading(true)
    setError('')
    setDecryptedHeadId('')
    setDecisionError('')
    setRemark('')

    apiGet<{ ok: boolean; centre: CentreDetail }>(
      `/api/approvals/centres/${encodeURIComponent(centreId)}`,
    )
      .then((res) => {
        if (!cancelled) setDetail(res.centre)
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load Study Centre dossier.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [centreId])

  if (!centreId) return null

  const handleDecrypt = async () => {
    if (!detail) return
    try {
      const res = await apiPost<{ ok: boolean; idNumber: string }>(
        `/api/approvals/centres/${encodeURIComponent(detail.id)}/decrypt`,
      )
      setDecryptedHeadId(res.idNumber)
    } catch (err) {
      setDecisionError(err instanceof Error ? err.message : 'Unable to decrypt Head Govt ID.')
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
        centreCode: string
        loginEmail?: string
        temporaryPassword?: string
        smsResult?: ApprovalCredentialsData['smsResult']
      }>(`/api/approvals/centres/${encodeURIComponent(detail.id)}/decision`, {
        decision,
        remark: remark.trim() || undefined,
      })
      onDecisionSuccess?.()
      notify(
        decision === 'APPROVE'
          ? `Study Centre "${detail.name}" approved and activated.`
          : `Study Centre "${detail.name}" rejected.`,
      )
      if (decision === 'APPROVE') {
        onApproved?.({
          kind: 'centre',
          name: detail.name,
          codeLabel: 'Centre Code',
          codeValue: res.centreCode,
          loginEmail: res.loginEmail || detail.principalEmail || '',
          temporaryPassword: res.temporaryPassword || 'Generated',
          smsResult: res.smsResult ?? null,
        })
      }
      onClose()
    } catch (err) {
      setDecisionError(err instanceof Error ? err.message : 'Unable to submit decision.')
    } finally {
      setSubmitting(false)
    }
  }

  const rd = (detail?.readinessDetails ?? {}) as Record<string, unknown>
  const docObj = (detail?.documents ?? {}) as Record<string, unknown>
  const docsList: DossierDocumentItem[] = []
  if (typeof docObj.affiliationDocKey === 'string' && docObj.affiliationDocKey) {
    docsList.push({
      id: 'affiliation-doc',
      label: 'Affiliation / Recognition Certificate',
      fileKey: docObj.affiliationDocKey,
      fileName: typeof docObj.affiliationDocName === 'string' ? docObj.affiliationDocName : 'Affiliation Certificate',
      subLabel: 'Mandatory institution recognition',
    })
  }
  if (typeof docObj.authLetterKey === 'string' && docObj.authLetterKey) {
    docsList.push({
      id: 'auth-letter',
      label: 'Head Authorization Letter',
      fileKey: docObj.authLetterKey,
      fileName: 'Authorization Letter',
      subLabel: 'Centre coordinator authorization',
    })
  }
  if (typeof docObj.buildingPhotoKey === 'string' && docObj.buildingPhotoKey) {
    docsList.push({
      id: 'building-photo',
      label: 'School Building Photograph',
      fileKey: docObj.buildingPhotoKey,
      fileName: 'Building Photo',
      mimeType: 'image/jpeg',
      subLabel: 'Campus & infrastructure photo',
    })
  }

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
                    {detail?.name || 'Study Centre Dossier'}
                  </h3>
                  {detail && <StatusPill status={detail.approvalStatus} />}
                </div>
                {detail && (
                  <p className="mt-0.5 text-xs text-slate-500">
                    Centre Code: <span className="font-mono font-semibold text-[#0B7A75]">{detail.centreCode}</span>
                    {' · '}UDISE+: <span className="font-mono font-semibold text-slate-700">{detail.udiseCode}</span>
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close centre dossier"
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
                  Loading full Study Centre dossier…
                </div>
              ) : error || !detail ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-700">
                  {error || 'Study Centre record not found.'}
                </div>
              ) : (
                <>
                  {/* 1. Centre Identity */}
                  <section className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                    <h4 className="mb-2.5 text-[11px] font-bold tracking-wider text-[#0B7A75] uppercase">
                      1. Centre Identity
                    </h4>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div><span className="text-slate-500">Centre / School Name:</span> <strong className="text-slate-900">{detail.name}</strong></div>
                      <div><span className="text-slate-500">UDISE+ Code:</span> <strong className="font-mono text-slate-900">{detail.udiseCode}</strong></div>
                      <div><span className="text-slate-500">BSE School Code:</span> <strong className="font-mono text-slate-900">{detail.bseCode || '—'}</strong></div>
                      <div><span className="text-slate-500">School Category:</span> <strong className="text-slate-900">{detail.category?.name || '—'}</strong></div>
                      <div><span className="text-slate-500">Management Type:</span> <strong className="text-slate-900">{formatManagementType(detail.managementType)}</strong></div>
                      <div><span className="text-slate-500">Mediums Offered:</span> <strong className="text-slate-900">{detail.mediums?.join(', ') || '—'}</strong></div>
                    </div>
                  </section>

                  {/* 2. Location */}
                  <section className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                    <h4 className="mb-2.5 text-[11px] font-bold tracking-wider text-[#0B7A75] uppercase">
                      2. Location &amp; Jurisdiction
                    </h4>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div className="sm:col-span-2"><span className="text-slate-500">Address:</span> <strong className="text-slate-900">{detail.addressLine || '—'}</strong></div>
                      <div><span className="text-slate-500">State / UT:</span> <strong className="text-slate-900">{detail.state?.name || '—'}</strong></div>
                      <div><span className="text-slate-500">District:</span> <strong className="text-slate-900">{detail.district?.name || '—'}</strong></div>
                      <div><span className="text-slate-500">Block / ULB:</span> <strong className="text-slate-900">{detail.block?.name || '—'}</strong></div>
                      <div><span className="text-slate-500">PIN Code:</span> <strong className="font-mono text-slate-900">{detail.pinCode || '—'}</strong></div>
                    </div>
                  </section>

                  {/* 3. Head & Coordinator */}
                  <section className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                    <h4 className="mb-2.5 text-[11px] font-bold tracking-wider text-[#0B7A75] uppercase">
                      3. Head &amp; SIOS Coordinator
                    </h4>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div><span className="text-slate-500">Principal / Head:</span> <strong className="text-slate-900">{detail.principalName || '—'}</strong></div>
                      <div><span className="text-slate-500">Principal Phone:</span> <strong className="text-slate-900">{detail.principalPhone || '—'}</strong></div>
                      <div><span className="text-slate-500">Principal Email:</span> <strong className="text-slate-900">{detail.principalEmail || '—'}</strong></div>
                      <div><span className="text-slate-500">Coordinator:</span> <strong className="text-slate-900">{detail.coordinatorName || String(rd.coordinatorName || '—')}</strong></div>
                      <div><span className="text-slate-500">Coordinator Phone:</span> <strong className="text-slate-900">{detail.coordinatorPhone || String(rd.coordinatorPhone || '—')}</strong></div>
                      <div className="flex items-center gap-2">
                        <span className="text-slate-500">Head Govt ID:</span>
                        <strong className="font-mono text-slate-900">
                          {detail.headGovtIdType ? `${formatDocType(detail.headGovtIdType)}: ` : ''}
                          {decryptedHeadId || detail.headGovtIdMasked || '—'}
                        </strong>
                        {detail.hasEncryptedHeadId && !decryptedHeadId && (
                          <button
                            type="button"
                            onClick={() => void handleDecrypt()}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-[#0B7A75] hover:bg-slate-50"
                          >
                            <KeyRound className="h-3 w-3" /> Unmask
                          </button>
                        )}
                      </div>
                    </div>
                  </section>

                  {/* 4. Infrastructure */}
                  <section className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                    <h4 className="mb-2.5 text-[11px] font-bold tracking-wider text-[#0B7A75] uppercase">
                      4. Infrastructure &amp; Readiness
                    </h4>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                      <div><span className="text-slate-500">Classrooms:</span> <strong className="text-slate-900">{String(rd.classroomsCount ?? '—')}</strong></div>
                      <div><span className="text-slate-500">Seating Capacity:</span> <strong className="text-slate-900">{String(rd.seatingCapacity ?? '—')}</strong></div>
                      <div><span className="text-slate-500">Computer Lab:</span> <strong className="text-slate-900">{rd.hasComputerLab ? `Yes (${rd.computersCount ?? 0} PCs)` : 'No'}</strong></div>
                      <div><span className="text-slate-500">Internet:</span> <strong className="text-slate-900">{formatInfraValue(typeof rd.internetType === 'string' ? rd.internetType : rd.hasInternet ? 'Available' : null)}</strong></div>
                      <div><span className="text-slate-500">Power Backup:</span> <strong className="text-slate-900">{formatInfraValue(typeof rd.powerBackup === 'string' ? rd.powerBackup : null)}</strong></div>
                      {(detail.offeredGrades?.length ?? 0) > 0 && (
                        <div className="col-span-2 flex flex-wrap items-center gap-1.5 sm:col-span-3">
                          <span className="text-slate-500">Grades Offered:</span>
                          {detail.offeredGrades!.map((g) => (
                            <span
                              key={g.id}
                              className="inline-flex items-center gap-1 rounded-full border border-[#cce3df] bg-[#eef8f6] px-2.5 py-0.5 text-[11px] font-semibold text-[#0B7A75]"
                            >
                              {g.name}
                              <span className="font-mono text-[10px] text-[#096460]/80">({g.code})</span>
                            </span>
                          ))}
                        </div>
                      )}
                      {(detail.offeredSubjects?.length ?? 0) > 0 && (
                        <div className="col-span-2 mt-1 sm:col-span-3">
                          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-3 py-2">
                              <span className="text-[11px] font-bold tracking-wide text-slate-700 uppercase">
                                Subjects Offered ({detail.offeredSubjects!.length})
                              </span>
                              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
                                {(() => {
                                  const comp = detail.offeredSubjects!.filter((s) => s.subjectTypeCode === 'COMPULSORY' || s.subjectTypeName?.toLowerCase() === 'compulsory').length
                                  const opt = detail.offeredSubjects!.filter((s) => s.subjectTypeCode === 'OPTIONAL' || s.subjectTypeName?.toLowerCase() === 'optional').length
                                  const elec = detail.offeredSubjects!.filter((s) => s.subjectTypeCode === 'ELECTIVE' || s.subjectTypeName?.toLowerCase() === 'elective').length
                                  return (
                                    <>
                                      {comp > 0 && (
                                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700 ring-1 ring-emerald-200">
                                          {comp} Compulsory
                                        </span>
                                      )}
                                      {opt > 0 && (
                                        <span className="rounded-full bg-sky-50 px-2 py-0.5 text-sky-700 ring-1 ring-sky-200">
                                          {opt} Optional
                                        </span>
                                      )}
                                      {elec > 0 && (
                                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-700 ring-1 ring-amber-200">
                                          {elec} Elective
                                        </span>
                                      )}
                                    </>
                                  )
                                })()}
                              </div>
                            </div>
                            <div className="overflow-x-auto">
                              <table className="w-full border-collapse text-left text-xs">
                                <thead>
                                  <tr className="border-b border-slate-200 bg-slate-50/40 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                                    <th className="w-9 px-3 py-2">#</th>
                                    <th className="px-3 py-2">Code</th>
                                    <th className="px-3 py-2">Subject Name</th>
                                    <th className="px-3 py-2">Course / Grade</th>
                                    <th className="px-3 py-2">Category</th>
                                    <th className="px-3 py-2 text-right">Type</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {detail.offeredSubjects!.map((s, idx) => {
                                    const typeLabel = s.subjectTypeName || '—'
                                    const typeCode = (s.subjectTypeCode || s.subjectTypeName || '').toUpperCase()
                                    const typeBadgeClass =
                                      typeCode === 'COMPULSORY'
                                        ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                                        : typeCode === 'OPTIONAL'
                                          ? 'bg-sky-50 text-sky-700 ring-sky-200'
                                          : typeCode === 'ELECTIVE'
                                            ? 'bg-amber-50 text-amber-700 ring-amber-200'
                                            : 'bg-slate-100 text-slate-600 ring-slate-200'
                                    return (
                                      <tr key={s.id} className="hover:bg-slate-50/70">
                                        <td className="px-3 py-2 font-mono text-[11px] text-slate-400">{idx + 1}</td>
                                        <td className="px-3 py-2">
                                          <span className="inline-block rounded bg-[#eef8f6] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#0B7A75]">
                                            {s.code}
                                          </span>
                                        </td>
                                        <td className="px-3 py-2 font-semibold text-slate-900">{s.name}</td>
                                        <td className="px-3 py-2 text-slate-600">
                                          {s.gradeNames && s.gradeNames.length > 0 ? s.gradeNames.join(', ') : '—'}
                                        </td>
                                        <td className="px-3 py-2 text-slate-600">{s.categoryName || '—'}</td>
                                        <td className="px-3 py-2 text-right">
                                          <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${typeBadgeClass}`}>
                                            {typeLabel}
                                          </span>
                                        </td>
                                      </tr>
                                    )
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        </div>
                      )}
                      {detail.approvalMeta?.remark && (
                        <div className="col-span-2 sm:col-span-3">
                          <span className="text-slate-500">Review Remark:</span>{' '}
                          <strong className="text-slate-900">{detail.approvalMeta.remark}</strong>
                        </div>
                      )}
                    </div>
                  </section>

                  {/* 5. Documents */}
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

            {/* Approval Decision Footer */}
            {mode === 'approval' && detail && detail.approvalStatus === 'PENDING' && (
              <div className="shrink-0 space-y-3 border-t border-slate-200 bg-slate-50 px-6 py-4 text-xs">
                <RemarkTextarea
                  label="Verification Remark"
                  value={remark}
                  onChange={setRemark}
                  maxWords={150}
                  rows={2}
                  disabled={submitting}
                />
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
                    <ShieldCheck className="h-3.5 w-3.5" /> {submitting ? 'Processing…' : 'Approve Study Centre'}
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

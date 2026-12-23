import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, CheckCircle2, ShieldCheck } from 'lucide-react'
import { DocumentUploadField } from '../../components/ui/DocumentUploadField'
import { MultiSelectDropdown } from '../../components/ui/MultiSelectDropdown'
import { SelectDropdown } from '../../components/ui/SelectDropdown'
import { WizardStepRail } from '../../components/ui/WizardStepRail'
import { t } from '../../i18n/translations'
import { apiPost } from '../../services/apiClient'
import {
  checkCentreAvailabilityApi,
  fetchAcademicCatalog,
  fetchGeoBlocks,
  fetchGeoDistricts,
  fetchGeoStates,
  fetchRegistrationConfig,
  registerCentreApi,
  type AcademicCatalogGrade,
  type AcademicCatalogSubject,
  type RegistrationFieldConfig,
  type UploadedDocumentMeta,
} from '../../services/authClient'

type GeoOption = { id: string; name: string }
import { useAppStore } from '../../store/useAppStore'

const STEPS = [
  { id: 1, title: 'Centre Identity' },
  { id: 2, title: 'Location' },
  { id: 3, title: 'Head & Coordinator' },
  { id: 4, title: 'Infrastructure' },
  { id: 5, title: 'Review & Submit' },
] as const

const CATEGORY_OPTIONS = [
  { value: 'scat-govt', label: 'Government High School' },
  { value: 'scat-sios', label: 'SIOS Open Schooling Study Centre' },
]

const MANAGEMENT_OPTIONS = [
  { value: 'STATE_GOVT', label: 'State Government' },
  { value: 'SSD_TRIBAL', label: 'Tribal Welfare (SSD)' },
  { value: 'GOVT_AIDED', label: 'Government Aided' },
  { value: 'PRIVATE_UNAIDED', label: 'Private Recognised' },
]

const MEDIUM_OPTIONS = [
  { value: 'Odia', label: 'Odia (ଓଡ଼ିଆ)' },
  { value: 'English', label: 'English' },
  { value: 'Hindi', label: 'Hindi (हिन्दी)' },
]

const INTERNET_OPTIONS = [
  { value: 'BROADBAND_FIBER', label: 'Broadband / Fiber' },
  { value: 'MOBILE_4G_5G', label: '4G / 5G Mobile Hotspot' },
  { value: 'INTERMITTENT', label: 'Intermittent Connectivity' },
  { value: 'NONE', label: 'No Internet Currently' },
]

const POWER_OPTIONS = [
  { value: 'SOLAR_INVERTER', label: 'Solar + Inverter' },
  { value: 'GENERATOR_INVERTER', label: 'Generator / Inverter' },
  { value: 'GRID_ONLY', label: 'Grid Supply Only' },
]

const HEAD_ID_TYPES = [
  { value: '', label: 'None (Optional)' },
  { value: 'AADHAAR', label: 'Aadhaar Number (12 digits)' },
  { value: 'PAN', label: 'PAN Card (10 chars)' },
  { value: 'VOTER_ID', label: 'Voter ID / EPIC (10 chars)' },
]

export function CentreSignupWizard({
  embedded = false,
  initialData = null,
  onBackToDirectory,
}: {
  embedded?: boolean
  initialData?: Record<string, any> | null
  onBackToDirectory?: () => void
} = {}) {
  const navigate = useNavigate()
  const language = useAppStore((s) => s.language)
  const notify = useAppStore((s) => s.notify)

  const [step, setStep] = useState(1)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [submittedResult, setSubmittedResult] = useState<{ centreCode: string; name: string } | null>(null)

  // Step 1
  const [name, setName] = useState(initialData?.name ?? '')
  const [udiseCode, setUdiseCode] = useState(initialData?.udiseCode ?? '')
  const [bseCode, setBseCode] = useState(initialData?.bseCode ?? '')
  const [categoryId, setCategoryId] = useState(initialData?.category?.id ?? initialData?.categoryId ?? 'scat-govt')
  const [managementType, setManagementType] = useState<'STATE_GOVT' | 'SSD_TRIBAL' | 'GOVT_AIDED' | 'PRIVATE_UNAIDED'>(
    initialData?.managementType ?? 'STATE_GOVT',
  )
  const [mediums, setMediums] = useState<string[]>(
    Array.isArray(initialData?.mediums) && initialData.mediums.length > 0 ? initialData.mediums : ['Odia', 'English'],
  )
  const [affiliationDoc, setAffiliationDoc] = useState<UploadedDocumentMeta | null>(null)

  // Step 2
  const [addressLine, setAddressLine] = useState(initialData?.addressLine ?? '')
  const [stateId, setStateId] = useState(initialData?.state?.id ?? initialData?.stateId ?? '')
  const [districtId, setDistrictId] = useState(initialData?.district?.id ?? initialData?.districtId ?? '')
  const [blockId, setBlockId] = useState(initialData?.block?.id ?? initialData?.blockId ?? '')
  const [pinCode, setPinCode] = useState(initialData?.pinCode ?? '')
  const [states, setStates] = useState<GeoOption[]>([])
  const [districts, setDistricts] = useState<GeoOption[]>([])
  const [blocks, setBlocks] = useState<GeoOption[]>([])

  // Step 3
  const [principalName, setPrincipalName] = useState(initialData?.principalName ?? '')
  const [principalPhone, setPrincipalPhone] = useState(initialData?.principalPhone ?? '')
  const [principalEmail, setPrincipalEmail] = useState(initialData?.principalEmail ?? '')
  const [coordinatorName, setCoordinatorName] = useState(initialData?.coordinatorName ?? '')
  const [coordinatorPhone, setCoordinatorPhone] = useState(initialData?.coordinatorPhone ?? '')
  const [headGovtIdType, setHeadGovtIdType] = useState<'' | 'AADHAAR' | 'PAN' | 'VOTER_ID'>('')
  const [headGovtIdNumber, setHeadGovtIdNumber] = useState('')
  const [authLetter, setAuthLetter] = useState<UploadedDocumentMeta | null>(null)

  // Step 4
  const [classroomsCount, setClassroomsCount] = useState(
    initialData?.classroomsCount !== undefined ? String(initialData.classroomsCount) : '4',
  )
  const [seatingCapacity, setSeatingCapacity] = useState(
    initialData?.seatingCapacity !== undefined ? String(initialData.seatingCapacity) : '60',
  )
  const [hasComputerLab, setHasComputerLab] = useState(true)
  const [computersCount, setComputersCount] = useState('10')
  const [internetType, setInternetType] = useState<'BROADBAND_FIBER' | 'MOBILE_4G_5G' | 'INTERMITTENT' | 'NONE'>('BROADBAND_FIBER')
  const [powerBackup, setPowerBackup] = useState<'SOLAR_INVERTER' | 'GENERATOR_INVERTER' | 'GRID_ONLY'>('SOLAR_INVERTER')
  const [buildingPhoto, setBuildingPhoto] = useState<UploadedDocumentMeta | null>(null)
  const [offeredGradeIds, setOfferedGradeIds] = useState<string[]>(
    Array.isArray(initialData?.readinessDetails?.offeredGradeIds) ? initialData.readinessDetails.offeredGradeIds : [],
  )
  const [offeredSubjectIds, setOfferedSubjectIds] = useState<string[]>(
    Array.isArray(initialData?.readinessDetails?.offeredSubjectIds) ? initialData.readinessDetails.offeredSubjectIds : [],
  )
  const [catalogGrades, setCatalogGrades] = useState<AcademicCatalogGrade[]>([])
  const [catalogSubjects, setCatalogSubjects] = useState<AcademicCatalogSubject[]>([])

  // Step 5
  const [dpdpConsent, setDpdpConsent] = useState(false)

  // Inline errors & dynamic config
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [regFields, setRegFields] = useState<RegistrationFieldConfig[]>([])

  useEffect(() => {
    fetchRegistrationConfig('CENTRE')
      .then((res) => setRegFields(res.fields ?? []))
      .catch(() => setRegFields([]))
    fetchAcademicCatalog()
      .then((res) => {
        setCatalogGrades(res.grades ?? [])
        setCatalogSubjects(res.subjects ?? [])
      })
      .catch(() => {
        setCatalogGrades([])
        setCatalogSubjects([])
      })
  }, [])

  const cfgByKey = new Map(regFields.map((f) => [f.key, f]))
  const isVisible = (key: string) => cfgByKey.get(key)?.visible !== false
  const isRequired = (key: string, fallback = true) => cfgByKey.get(key)?.required ?? fallback

  useEffect(() => {
    fetchGeoStates()
      .then((list) => {
        setStates(list)
        const od = list.find((s) => s.id === 'state-od' || s.name.toLowerCase() === 'odisha')
        if (od) setStateId(od.id)
      })
      .catch(() => setStates([]))
  }, [])

  useEffect(() => {
    if (!stateId) {
      setDistricts([])
      setDistrictId('')
      setBlocks([])
      setBlockId('')
      return
    }
    fetchGeoDistricts(stateId)
      .then(setDistricts)
      .catch(() => setDistricts([]))
  }, [stateId])

  useEffect(() => {
    if (!districtId) {
      setBlocks([])
      setBlockId('')
      return
    }
    fetchGeoBlocks(districtId)
      .then(setBlocks)
      .catch(() => setBlocks([]))
  }, [districtId])

  const setFieldError = (key: string, msg: string) => {
    setErrors((prev) => {
      if (!msg) {
        const next = { ...prev }
        delete next[key]
        return next
      }
      return { ...prev, [key]: msg }
    })
  }

  const validateField = (field: string, value?: string): string => {
    switch (field) {
      case 'name': {
        const v = (value ?? name).trim()
        if (v.length < 3 || v.length > 150) return 'Centre / School Name must be 3–150 characters.'
        return ''
      }
      case 'udiseCode': {
        const v = (value ?? udiseCode).trim()
        if (!/^\d{11}$/.test(v)) return 'UDISE+ Code must be exactly 11 digits.'
        return ''
      }
      case 'bseCode': {
        if (!isVisible('bseCode')) return ''
        const v = (value ?? bseCode).trim()
        if (isRequired('bseCode', false) && !v) {
          return cfgByKey.get('bseCode')?.errorMessage || 'BSE Odisha School Code is required.'
        }
        if (v && !/^[A-Z0-9-]{4,12}$/i.test(v)) return 'BSE Code must be 4–12 letters, digits, or hyphens.'
        return ''
      }
      case 'mediums':
        return mediums.length === 0 ? 'Select at least one medium of instruction.' : ''
      case 'affiliationDoc':
        if (!isVisible('affiliationDoc') || !isRequired('affiliationDoc', true)) return ''
        return !affiliationDoc?.fileKey
          ? cfgByKey.get('affiliationDoc')?.errorMessage || 'Affiliation / Recognition Certificate is required.'
          : ''
      case 'addressLine': {
        const v = (value ?? addressLine).trim()
        if (v.length < 5 || v.length > 200) return 'Campus address must be 5–200 characters.'
        return ''
      }
      case 'stateId':
        return !(value ?? stateId) ? 'Please select a State / UT.' : ''
      case 'districtId':
        return !(value ?? districtId) ? 'Please select a District.' : ''
      case 'blockId':
        return !(value ?? blockId) ? 'Please select a Block / ULB.' : ''
      case 'pinCode': {
        const v = (value ?? pinCode).trim()
        if (!/^[1-9][0-9]{5}$/.test(v)) return 'PIN Code must be exactly 6 digits.'
        return ''
      }
      case 'principalName': {
        const v = (value ?? principalName).trim()
        if (v.length < 2 || v.length > 100 || !/^[A-Za-z.\s]+$/.test(v)) {
          return 'Principal name must be 2–100 letters & spaces.'
        }
        return ''
      }
      case 'principalPhone': {
        const v = (value ?? principalPhone).trim()
        if (!/^[6-9][0-9]{9}$/.test(v)) return 'Mobile number must be 10 digits starting with 6–9.'
        return ''
      }
      case 'principalEmail': {
        const v = (value ?? principalEmail).trim()
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return 'Enter a valid official email address.'
        return ''
      }
      case 'coordinatorName': {
        const v = (value ?? coordinatorName).trim()
        if (v && (v.length < 2 || v.length > 100 || !/^[A-Za-z.\s]+$/.test(v))) {
          return 'Coordinator name must be 2–100 letters & spaces.'
        }
        return ''
      }
      case 'coordinatorPhone': {
        const v = (value ?? coordinatorPhone).trim()
        if (v && !/^[6-9][0-9]{9}$/.test(v)) return 'Coordinator mobile must be 10 digits starting with 6–9.'
        return ''
      }
      case 'headGovtIdNumber': {
        const v = (value ?? headGovtIdNumber).trim().toUpperCase()
        if (!headGovtIdType || !v) return ''
        if (headGovtIdType === 'AADHAAR' && !/^[2-9][0-9]{11}$/.test(v)) {
          return 'Aadhaar must be 12 digits and cannot start with 0 or 1.'
        }
        if (headGovtIdType === 'PAN' && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(v)) {
          return 'PAN must follow format ABCDE1234F.'
        }
        if (headGovtIdType === 'VOTER_ID' && !/^[A-Z]{3}[0-9]{7}$/.test(v)) {
          return 'Voter ID must be 3 letters followed by 7 digits.'
        }
        return ''
      }
      case 'classroomsCount': {
        const n = Number.parseInt(value ?? classroomsCount, 10)
        if (!Number.isFinite(n) || n < 1 || n > 50) return 'Enter classrooms between 1 and 50.'
        return ''
      }
      case 'seatingCapacity': {
        const n = Number.parseInt(value ?? seatingCapacity, 10)
        if (!Number.isFinite(n) || n < 10 || n > 1000) return 'Seating capacity must be between 10 and 1000.'
        return ''
      }
      case 'computersCount': {
        if (!hasComputerLab) return ''
        const n = Number.parseInt(value ?? computersCount, 10)
        if (!Number.isFinite(n) || n < 1 || n > 200) return 'Enter working systems between 1 and 200.'
        return ''
      }
      case 'buildingPhoto':
        return !buildingPhoto?.fileKey ? 'Study Centre building / classroom photo is required.' : ''
      case 'dpdpConsent':
        return !dpdpConsent ? 'Please accept the DPDP Act 2023 consent to submit.' : ''
      default:
        return ''
    }
  }

  const checkDuplicate = async (field: 'udiseCode' | 'principalEmail' | 'principalPhone') => {
    const err = validateField(field)
    setFieldError(field, err)
    if (err) return
    try {
      const res = await checkCentreAvailabilityApi({
        ...(field === 'udiseCode' ? { udiseCode: udiseCode.trim() } : {}),
        ...(field === 'principalEmail' ? { email: principalEmail.trim() } : {}),
        ...(field === 'principalPhone' ? { phone: principalPhone.trim() } : {}),
      })
      if (res.conflicts[field]) {
        setFieldError(field, res.conflicts[field])
      }
    } catch {
      // Ignore transient network errors during inline check; server re-validates on submit
    }
  }

  const validateStep = (targetStep: number): boolean => {
    const fieldsByStep: Record<number, string[]> = {
      1: ['name', 'udiseCode', 'bseCode', 'mediums', 'affiliationDoc'],
      2: ['addressLine', 'stateId', 'districtId', 'blockId', 'pinCode'],
      3: ['principalName', 'principalPhone', 'principalEmail', 'coordinatorName', 'coordinatorPhone', 'headGovtIdNumber'],
      4: ['classroomsCount', 'seatingCapacity', 'computersCount', 'buildingPhoto'],
      5: ['dpdpConsent'],
    }
    const nextErrors: Record<string, string> = { ...errors }
    let valid = true
    for (const f of fieldsByStep[targetStep] ?? []) {
      const msg = validateField(f)
      if (msg) {
        nextErrors[f] = msg
        valid = false
      } else if (nextErrors[f] && (f === 'udiseCode' || f === 'principalEmail' || f === 'principalPhone')) {
        // Preserve async duplicate-check conflict error until value changes or re-check clears it
        valid = false
      } else {
        delete nextErrors[f]
      }
    }
    if (targetStep === 4 && catalogGrades.length > 0) {
      if (offeredGradeIds.length === 0) {
        nextErrors.offeredGradeIds = 'Please select at least one Course / Grade.'
        valid = false
      } else {
        delete nextErrors.offeredGradeIds
      }
      const availableForGrades = catalogSubjects.filter((s) => s.gradeIds.some((g) => offeredGradeIds.includes(g)))
      if (offeredGradeIds.length > 0 && availableForGrades.length > 0 && offeredSubjectIds.length === 0) {
        nextErrors.offeredSubjectIds = 'Please select at least one Subject offered.'
        valid = false
      } else {
        delete nextErrors.offeredSubjectIds
      }
    }
    setErrors(nextErrors)
    return valid
  }

  const handleNext = async () => {
    if (!validateStep(step)) return
    if (step === 1) {
      try {
        const res = await checkCentreAvailabilityApi({ udiseCode: udiseCode.trim() })
        if (res.conflicts.udiseCode) {
          setFieldError('udiseCode', res.conflicts.udiseCode)
          return
        }
      } catch {
        // Server will re-validate on submit
      }
    } else if (step === 3) {
      try {
        const res = await checkCentreAvailabilityApi({
          email: principalEmail.trim(),
          phone: principalPhone.trim(),
        })
        if (Object.keys(res.conflicts).length > 0) {
          setErrors((prev) => ({ ...prev, ...res.conflicts }))
          return
        }
      } catch {
        // Server will re-validate on submit
      }
    }
    setStep((s) => Math.min(5, s + 1))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleSaveDraft = async () => {
    if (!name.trim()) {
      setErrors({ name: 'Centre / School name is required to save a draft.' })
      setStep(1)
      return
    }
    setSubmitting(true)
    setSubmitError('')
    try {
      await apiPost('/api/approvals/centres/save', {
        ...(initialData?.id ? { id: initialData.id } : {}),
        isDraft: true,
        name: name.trim(),
        udiseCode: udiseCode.trim(),
        bseCode: bseCode.trim() || undefined,
        categoryId,
        managementType,
        mediums,
        addressLine: addressLine.trim() || undefined,
        stateId: stateId || undefined,
        districtId: districtId || undefined,
        blockId: blockId || undefined,
        pinCode: pinCode.trim() || undefined,
        principalName: principalName.trim(),
        principalPhone: principalPhone.trim() || undefined,
        principalEmail: principalEmail.trim() || undefined,
        coordinatorName: coordinatorName.trim() || undefined,
        coordinatorPhone: coordinatorPhone.trim() || undefined,
        classroomsCount: Number.parseInt(classroomsCount, 10) || 0,
        seatingCapacity: Number.parseInt(seatingCapacity, 10) || 0,
        hasComputerLab,
        hasInternet: internetType !== 'NONE',
        offeredGradeIds,
        offeredSubjectIds,
      })
      notify('Study Centre application saved as draft.')
      onBackToDirectory?.()
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save draft.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleSubmit = async () => {
    if (!validateStep(5)) return
    setSubmitting(true)
    setSubmitError('')
    try {
      if (embedded && initialData?.id) {
        const res = await apiPost<{ ok: boolean; centre: { id: string; centreCode: string } }>(
          '/api/approvals/centres/save',
          {
            id: initialData.id,
            isDraft: false,
            name: name.trim(),
            udiseCode: udiseCode.trim(),
            bseCode: bseCode.trim() || undefined,
            categoryId,
            managementType,
            mediums,
            addressLine: addressLine.trim(),
            stateId,
            districtId,
            blockId,
            pinCode: pinCode.trim(),
            principalName: principalName.trim(),
            principalPhone: principalPhone.trim(),
            principalEmail: principalEmail.trim(),
            coordinatorName: coordinatorName.trim() || undefined,
            coordinatorPhone: coordinatorPhone.trim() || undefined,
            classroomsCount: Number.parseInt(classroomsCount, 10) || 0,
            seatingCapacity: Number.parseInt(seatingCapacity, 10) || 0,
            hasComputerLab,
            hasInternet: internetType !== 'NONE',
            offeredGradeIds,
            offeredSubjectIds,
          },
        )
        setSubmittedResult({ centreCode: res.centre.centreCode, name: name.trim() })
        notify('Study Centre updated and submitted for verification.')
        return
      }

      const res = await registerCentreApi({
        name: name.trim(),
        udiseCode: udiseCode.trim(),
        bseCode: bseCode.trim() || undefined,
        categoryId,
        managementType,
        mediums,
        affiliationDocKey: affiliationDoc!.fileKey,
        affiliationDocName: affiliationDoc!.fileName,
        addressLine: addressLine.trim(),
        stateId,
        districtId,
        blockId,
        pinCode: pinCode.trim(),
        principalName: principalName.trim(),
        principalPhone: principalPhone.trim(),
        principalEmail: principalEmail.trim(),
        coordinatorName: coordinatorName.trim() || undefined,
        coordinatorPhone: coordinatorPhone.trim() || undefined,
        headGovtIdType: headGovtIdType || undefined,
        headGovtIdNumber: headGovtIdNumber.trim() || undefined,
        authLetterKey: authLetter?.fileKey,
        classroomsCount: Number.parseInt(classroomsCount, 10),
        seatingCapacity: Number.parseInt(seatingCapacity, 10),
        hasComputerLab,
        computersCount: hasComputerLab ? Number.parseInt(computersCount, 10) : 0,
        internetType,
        powerBackup,
        buildingPhotoKey: buildingPhoto!.fileKey,
        offeredGradeIds,
        offeredSubjectIds,
        dpdpConsent: true,
        language,
      })
      setSubmittedResult({ centreCode: res.centreCode, name: name.trim() })
      notify(`Study Centre "${name.trim()}" submitted for verification.`)
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to submit Study Centre registration.')
    } finally {
      setSubmitting(false)
    }
  }

  const stateName = states.find((s) => s.id === stateId)?.name ?? ''
  const districtName = districts.find((d) => d.id === districtId)?.name ?? ''
  const blockName = blocks.find((b) => b.id === blockId)?.name ?? ''

  if (submittedResult) {
    return (
      <div className={embedded ? 'px-2 py-4' : 'min-h-screen bg-[#f4f8f7] px-4 py-12'}>
        <div className="mx-auto max-w-lg rounded-2xl border border-[#d7e6e2] bg-white p-8 text-center shadow-sm">
          <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-8 w-8" />
          </span>
          <div className="mt-4 text-[11px] font-bold tracking-wider text-[#0B7A75] uppercase">
            {t(language, 'centreReg.pendingBadge')}
          </div>
          <h1 className="mt-2 text-2xl font-bold text-[#173f4a]">{t(language, 'centreReg.pendingTitle')}</h1>
          <p className="mt-2 text-sm text-[#5c7376]">
            {submittedResult.name} has been submitted for SIOS Study Centre verification. Once approved, login credentials will be issued to the official email.
          </p>
          <div className="mt-6 rounded-xl border border-[#cfe3de] bg-[#f4fbf9] p-4">
            <div className="text-xs font-semibold text-[#5c7376] uppercase">{t(language, 'centreReg.yourCentreCode')}</div>
            <div className="mt-1 font-mono text-3xl font-extrabold tracking-wider text-[#0B7A75]">
              {submittedResult.centreCode}
            </div>
          </div>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => (embedded && onBackToDirectory ? onBackToDirectory() : navigate('/'))}
              className="rounded-xl border border-[#d3e2de] bg-white px-5 py-2.5 text-sm font-semibold text-[#173f4a] hover:bg-[#f6faf9]"
            >
              {embedded ? 'Back to School Registry' : t(language, 'reg.backHome')}
            </button>
            <button
              type="button"
              onClick={() => {
                if (embedded) {
                  setSubmittedResult(null)
                  setStep(1)
                } else {
                  navigate('/auth/login')
                }
              }}
              className="rounded-xl bg-[#0B7A75] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#09635f]"
            >
              {embedded ? 'Register Another Centre' : t(language, 'reg.goSignIn')}
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={embedded ? 'flex h-full min-h-0 flex-col bg-white text-[#173f4a] md:flex-row' : 'min-h-screen bg-[#f4f8f7]'}>
      {/* Header (public) or Left Vertical Stepper (embedded modal) */}
      {!embedded ? (
        <header className="border-b border-[#dce8e4] bg-white">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
            <div className="flex items-center gap-3">
              <img src="/osos-logo.png" alt="SIOS Odisha" className="h-10 w-10 rounded-full object-contain" />
              <div>
                <div className="text-xs font-semibold text-[#0B7A75]">ଓଡ଼ିଶା ରାଜ୍ୟ ମୁକ୍ତ ବିଦ୍ୟାଳୟ ସଂସ୍ଥାନ</div>
                <div className="text-sm font-bold text-[#173f4a]">State Institute of Open Schooling, Odisha</div>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => navigate('/auth/signup')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#dce8e4] bg-white px-3 py-1.5 text-xs font-semibold text-[#173f4a] hover:bg-[#f6faf9]"
              >
                <ArrowLeft size={14} /> Account Type
              </button>
              <button
                type="button"
                onClick={() => navigate('/auth/login')}
                className="rounded-lg bg-[#0B7A75] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#09635f]"
              >
                Sign in
              </button>
            </div>
          </div>

          {/* 5-Step Progress Strip */}
          <div className="border-t border-[#ebf2ef] bg-[#fafdfc]">
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 overflow-x-auto px-4 py-3 sm:px-6">
              {STEPS.map((s) => {
                const active = step === s.id
                const done = step > s.id
                return (
                  <div
                    key={s.id}
                    className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-[#e7f6f1] text-[#0B7A75]'
                        : done
                          ? 'text-emerald-700'
                          : 'text-[#7c9295]'
                    }`}
                  >
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                        active
                          ? 'bg-[#0B7A75] text-white'
                          : done
                            ? 'bg-emerald-600 text-white'
                            : 'border border-[#cddcd8] bg-white text-[#7c9295]'
                      }`}
                    >
                      {done ? <Check size={13} /> : s.id}
                    </span>
                    <span>{s.title}</span>
                  </div>
                )
              })}
            </div>
          </div>
        </header>
      ) : (
        <WizardStepRail
          steps={STEPS}
          currentStep={step}
          onStepSelect={(id) => setStep(id)}
        />
      )}

      {/* Main Form Card */}
      <main className={embedded ? 'min-h-0 flex-1 overflow-y-auto p-6 sm:p-7' : 'mx-auto max-w-4xl px-4 py-8 sm:px-6'}>
        <div className={embedded ? '' : 'rounded-2xl border border-[#dce8e4] bg-white p-6 shadow-xs sm:p-8'}>
          {!embedded && (
            <div className="border-b border-[#edf3f0] pb-4">
              <div className="text-[11px] font-bold tracking-wider text-[#0B7A75] uppercase">
                STEP {step} OF 5 · {STEPS[step - 1].title}
              </div>
              <h1 className="mt-1 text-xl font-bold text-[#173f4a]">{t(language, 'centreReg.wizardTitle')}</h1>
            </div>
          )}

          <div className={embedded ? 'space-y-5' : 'mt-6 space-y-5'}>
            {step === 1 && (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#173f4a]">
                      Centre / School Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value)
                        setFieldError('name', validateField('name', e.target.value))
                      }}
                      onBlur={() => setFieldError('name', validateField('name'))}
                      placeholder="e.g. Ravenshaw Collegiate High School, Cuttack"
                      className="mt-1 h-10 w-full rounded-lg border border-[#d3e2de] px-3 text-sm text-[#173f4a] outline-none focus:border-[#128c83]"
                    />
                    {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#173f4a]">
                      UDISE+ Code (11 Digits) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={11}
                      value={udiseCode}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, '').slice(0, 11)
                        setUdiseCode(digits)
                        setFieldError('udiseCode', validateField('udiseCode', digits))
                      }}
                      onBlur={() => void checkDuplicate('udiseCode')}
                      placeholder="e.g. 21120100101"
                      className="mt-1 h-10 w-full rounded-lg border border-[#d3e2de] px-3 font-mono text-sm text-[#173f4a] outline-none focus:border-[#128c83]"
                    />
                    {errors.udiseCode && <p className="mt-1 text-xs text-rose-600">{errors.udiseCode}</p>}
                  </div>

                  {isVisible('bseCode') && (
                    <div>
                      <label className="block text-xs font-semibold text-[#173f4a]">
                        BSE Odisha School Code {isRequired('bseCode', false) ? <span className="text-rose-500">*</span> : '(Optional)'}
                      </label>
                      <input
                        type="text"
                        maxLength={cfgByKey.get('bseCode')?.maxLength ?? 12}
                        value={bseCode}
                        onChange={(e) => {
                          const val = e.target.value.toUpperCase()
                          setBseCode(val)
                          setFieldError('bseCode', validateField('bseCode', val))
                        }}
                        placeholder="e.g. BSE-CTK-042"
                        className="mt-1 h-10 w-full rounded-lg border border-[#d3e2de] px-3 font-mono text-sm text-[#173f4a] outline-none focus:border-[#128c83]"
                      />
                      {errors.bseCode && <p className="mt-1 text-xs text-rose-600">{errors.bseCode}</p>}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-[#173f4a]">
                      School Category <span className="text-rose-500">*</span>
                    </label>
                    <SelectDropdown value={categoryId} onChange={setCategoryId} options={CATEGORY_OPTIONS} />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#173f4a]">
                      Management Type <span className="text-rose-500">*</span>
                    </label>
                    <SelectDropdown
                      value={managementType}
                      onChange={(v) => setManagementType(v as typeof managementType)}
                      options={MANAGEMENT_OPTIONS}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#173f4a]">
                    Mediums Offered <span className="text-rose-500">*</span>
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2.5">
                    {MEDIUM_OPTIONS.map((m) => {
                      const checked = mediums.includes(m.value)
                      return (
                        <button
                          key={m.value}
                          type="button"
                          onClick={() => {
                            const next = checked ? mediums.filter((x) => x !== m.value) : [...mediums, m.value]
                            setMediums(next)
                            setFieldError('mediums', next.length === 0 ? 'Select at least one medium of instruction.' : '')
                          }}
                          className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                            checked
                              ? 'border-[#0B7A75] bg-[#e7f6f1] text-[#0B7A75]'
                              : 'border-[#d3e2de] bg-white text-[#5c7376]'
                          }`}
                        >
                          <span
                            className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                              checked
                                ? 'border-[#0B7A75] bg-[#0B7A75] text-white'
                                : 'border-slate-300 bg-white text-transparent'
                            }`}
                          >
                            <Check size={11} strokeWidth={3} />
                          </span>
                          {m.label}
                        </button>
                      )
                    })}
                  </div>
                  {errors.mediums && <p className="mt-1 text-xs text-rose-600">{errors.mediums}</p>}
                </div>

                <DocumentUploadField
                  label="Affiliation / Recognition Certificate *"
                  mode="document"
                  hint="PDF, JPG, JPEG, PNG, or WebP (max 5 MB)."
                  value={affiliationDoc}
                  onChange={(doc) => {
                    setAffiliationDoc(doc)
                    setFieldError('affiliationDoc', doc ? '' : 'Affiliation / Recognition Certificate is required.')
                  }}
                  error={errors.affiliationDoc}
                />
              </>
            )}

            {step === 2 && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#173f4a]">
                    Campus / Street / Village / Ward <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={addressLine}
                    onChange={(e) => {
                      setAddressLine(e.target.value)
                      setFieldError('addressLine', validateField('addressLine', e.target.value))
                    }}
                    onBlur={() => setFieldError('addressLine', validateField('addressLine'))}
                    placeholder="Full campus address"
                    className="mt-1 h-10 w-full rounded-lg border border-[#d3e2de] px-3 text-sm text-[#173f4a] outline-none focus:border-[#128c83]"
                  />
                  {errors.addressLine && <p className="mt-1 text-xs text-rose-600">{errors.addressLine}</p>}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#173f4a]">
                    State / UT <span className="text-rose-500">*</span>
                  </label>
                  <SelectDropdown
                    searchable
                    value={stateId}
                    onChange={(val) => {
                      setStateId(val)
                      setDistrictId('')
                      setBlockId('')
                      setFieldError('stateId', val ? '' : 'Please select a State / UT.')
                    }}
                    options={states.map((s) => ({ value: s.id, label: s.name }))}
                    placeholder="Select State / UT"
                    error={errors.stateId}
                  />
                  {errors.stateId && <p className="mt-1 text-xs text-rose-600">{errors.stateId}</p>}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#173f4a]">
                    District <span className="text-rose-500">*</span>
                  </label>
                  <SelectDropdown
                    searchable
                    disabled={!stateId}
                    value={districtId}
                    onChange={(val) => {
                      setDistrictId(val)
                      setBlockId('')
                      setFieldError('districtId', val ? '' : 'Please select a District.')
                    }}
                    options={districts.map((d) => ({ value: d.id, label: d.name }))}
                    placeholder="Select District"
                    error={errors.districtId}
                  />
                  {errors.districtId && <p className="mt-1 text-xs text-rose-600">{errors.districtId}</p>}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#173f4a]">
                    Block / ULB <span className="text-rose-500">*</span>
                  </label>
                  <SelectDropdown
                    searchable
                    disabled={!districtId}
                    value={blockId}
                    onChange={(val) => {
                      setBlockId(val)
                      setFieldError('blockId', val ? '' : 'Please select a Block / ULB.')
                    }}
                    options={blocks.map((b) => ({ value: b.id, label: b.name }))}
                    placeholder="Select Block / ULB"
                    error={errors.blockId}
                  />
                  {errors.blockId && <p className="mt-1 text-xs text-rose-600">{errors.blockId}</p>}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#173f4a]">
                    PIN Code (6 Digits) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={pinCode}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 6)
                      setPinCode(digits)
                      setFieldError('pinCode', validateField('pinCode', digits))
                    }}
                    onBlur={() => setFieldError('pinCode', validateField('pinCode'))}
                    placeholder="e.g. 753001"
                    className="mt-1 h-10 w-full rounded-lg border border-[#d3e2de] px-3 font-mono text-sm text-[#173f4a] outline-none focus:border-[#128c83]"
                  />
                  {errors.pinCode && <p className="mt-1 text-xs text-rose-600">{errors.pinCode}</p>}
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#173f4a]">
                      Principal / Headmaster Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={principalName}
                      onChange={(e) => {
                        setPrincipalName(e.target.value)
                        setFieldError('principalName', validateField('principalName', e.target.value))
                      }}
                      onBlur={() => setFieldError('principalName', validateField('principalName'))}
                      placeholder="Full name of Head of Institution"
                      className="mt-1 h-10 w-full rounded-lg border border-[#d3e2de] px-3 text-sm text-[#173f4a] outline-none focus:border-[#128c83]"
                    />
                    {errors.principalName && <p className="mt-1 text-xs text-rose-600">{errors.principalName}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#173f4a]">
                      Principal Mobile Number (+91) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={principalPhone}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, '').slice(0, 10)
                        setPrincipalPhone(digits)
                        setFieldError('principalPhone', validateField('principalPhone', digits))
                      }}
                      onBlur={() => void checkDuplicate('principalPhone')}
                      placeholder="10-digit mobile number"
                      className="mt-1 h-10 w-full rounded-lg border border-[#d3e2de] px-3 font-mono text-sm text-[#173f4a] outline-none focus:border-[#128c83]"
                    />
                    {errors.principalPhone && <p className="mt-1 text-xs text-rose-600">{errors.principalPhone}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#173f4a]">
                      Official Email Address <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="email"
                      value={principalEmail}
                      onChange={(e) => {
                        setPrincipalEmail(e.target.value)
                        setFieldError('principalEmail', validateField('principalEmail', e.target.value))
                      }}
                      onBlur={() => void checkDuplicate('principalEmail')}
                      placeholder="principal@school.odisha.gov.in"
                      className="mt-1 h-10 w-full rounded-lg border border-[#d3e2de] px-3 text-sm text-[#173f4a] outline-none focus:border-[#128c83]"
                    />
                    {errors.principalEmail && <p className="mt-1 text-xs text-rose-600">{errors.principalEmail}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#173f4a]">
                      SIOS Coordinator Name (Optional)
                    </label>
                    <input
                      type="text"
                      value={coordinatorName}
                      onChange={(e) => {
                        setCoordinatorName(e.target.value)
                        setFieldError('coordinatorName', validateField('coordinatorName', e.target.value))
                      }}
                      placeholder="If different from Principal"
                      className="mt-1 h-10 w-full rounded-lg border border-[#d3e2de] px-3 text-sm text-[#173f4a] outline-none focus:border-[#128c83]"
                    />
                    {errors.coordinatorName && <p className="mt-1 text-xs text-rose-600">{errors.coordinatorName}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#173f4a]">
                      Coordinator Mobile (Optional)
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={coordinatorPhone}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, '').slice(0, 10)
                        setCoordinatorPhone(digits)
                        setFieldError('coordinatorPhone', validateField('coordinatorPhone', digits))
                      }}
                      placeholder="10-digit mobile number"
                      className="mt-1 h-10 w-full rounded-lg border border-[#d3e2de] px-3 font-mono text-sm text-[#173f4a] outline-none focus:border-[#128c83]"
                    />
                    {errors.coordinatorPhone && <p className="mt-1 text-xs text-rose-600">{errors.coordinatorPhone}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#173f4a]">
                      Head / Coordinator Govt ID (Optional, Encrypted)
                    </label>
                    <SelectDropdown
                      value={headGovtIdType}
                      onChange={(v) => {
                        setHeadGovtIdType(v as typeof headGovtIdType)
                        setHeadGovtIdNumber('')
                        setFieldError('headGovtIdNumber', '')
                      }}
                      options={HEAD_ID_TYPES}
                    />
                  </div>

                  {headGovtIdType && (
                    <div>
                      <label className="block text-xs font-semibold text-[#173f4a]">
                        {headGovtIdType === 'AADHAAR' ? 'Aadhaar Number (12 digits)' : headGovtIdType === 'PAN' ? 'PAN Number' : 'Voter ID (EPIC)'}
                      </label>
                      <input
                        type="text"
                        maxLength={headGovtIdType === 'AADHAAR' ? 12 : 10}
                        value={headGovtIdNumber}
                        onChange={(e) => {
                          const raw = headGovtIdType === 'AADHAAR' ? e.target.value.replace(/\D/g, '') : e.target.value.toUpperCase()
                          setHeadGovtIdNumber(raw)
                          setFieldError('headGovtIdNumber', validateField('headGovtIdNumber', raw))
                        }}
                        placeholder={headGovtIdType === 'AADHAAR' ? '12 digits' : headGovtIdType === 'PAN' ? 'ABCDE1234F' : 'ABC1234567'}
                        className="mt-1 h-10 w-full rounded-lg border border-[#d3e2de] px-3 font-mono text-sm text-[#173f4a] outline-none focus:border-[#128c83]"
                      />
                      {errors.headGovtIdNumber && <p className="mt-1 text-xs text-rose-600">{errors.headGovtIdNumber}</p>}
                    </div>
                  )}
                </div>

                <DocumentUploadField
                  label="Authorisation / Nomination Letter (Optional)"
                  mode="document"
                  hint="PDF, JPG, JPEG, PNG, or WebP (max 5 MB)."
                  value={authLetter}
                  onChange={setAuthLetter}
                />
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#173f4a]">
                      Classrooms Available for SIOS <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={2}
                      value={classroomsCount}
                      onChange={(e) => {
                        const d = e.target.value.replace(/\D/g, '')
                        setClassroomsCount(d)
                        setFieldError('classroomsCount', validateField('classroomsCount', d))
                      }}
                      className="mt-1 h-10 w-full rounded-lg border border-[#d3e2de] px-3 text-sm text-[#173f4a] outline-none focus:border-[#128c83]"
                    />
                    {errors.classroomsCount && <p className="mt-1 text-xs text-rose-600">{errors.classroomsCount}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#173f4a]">
                      Seating Capacity (Learners) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={seatingCapacity}
                      onChange={(e) => {
                        const d = e.target.value.replace(/\D/g, '')
                        setSeatingCapacity(d)
                        setFieldError('seatingCapacity', validateField('seatingCapacity', d))
                      }}
                      className="mt-1 h-10 w-full rounded-lg border border-[#d3e2de] px-3 text-sm text-[#173f4a] outline-none focus:border-[#128c83]"
                    />
                    {errors.seatingCapacity && <p className="mt-1 text-xs text-rose-600">{errors.seatingCapacity}</p>}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#173f4a]">
                      Internet Connectivity <span className="text-rose-500">*</span>
                    </label>
                    <SelectDropdown
                      value={internetType}
                      onChange={(v) => setInternetType(v as typeof internetType)}
                      options={INTERNET_OPTIONS}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#173f4a]">
                      Power Backup <span className="text-rose-500">*</span>
                    </label>
                    <SelectDropdown
                      value={powerBackup}
                      onChange={(v) => setPowerBackup(v as typeof powerBackup)}
                      options={POWER_OPTIONS}
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-[#dce8e4] bg-[#fafdfc] p-4">
                  <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-[#173f4a]">
                    <input
                      type="checkbox"
                      checked={hasComputerLab}
                      onChange={(e) => {
                        setHasComputerLab(e.target.checked)
                        if (!e.target.checked) setFieldError('computersCount', '')
                      }}
                      className="h-4 w-4 accent-[#0B7A75]"
                    />
                    Computer Lab / ICT Facility Available
                  </label>
                  {hasComputerLab && (
                    <div className="mt-3 max-w-xs">
                      <label className="block text-xs font-semibold text-[#173f4a]">
                        Working Computers / Tablets <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={3}
                        value={computersCount}
                        onChange={(e) => {
                          const d = e.target.value.replace(/\D/g, '')
                          setComputersCount(d)
                          setFieldError('computersCount', validateField('computersCount', d))
                        }}
                        className="mt-1 h-9 w-full rounded-lg border border-[#d3e2de] bg-white px-3 text-sm text-[#173f4a] outline-none focus:border-[#128c83]"
                      />
                      {errors.computersCount && <p className="mt-1 text-xs text-rose-600">{errors.computersCount}</p>}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-[#dce8e4] bg-[#fafdfc] p-4 space-y-3">
                  <div>
                    <div className="text-xs font-bold text-[#173f4a] uppercase">Courses &amp; Subjects Offered</div>
                    <p className="mt-0.5 text-[11px] text-[#5c7376]">
                      Select the Course / Grade(s) and Subjects this Study Centre will support.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-[#173f4a]">
                        Course / Grade(s) {catalogGrades.length > 0 && <span className="text-rose-500">*</span>}
                      </label>
                      <MultiSelectDropdown
                        values={offeredGradeIds}
                        placeholder="Select Course / Grade(s)"
                        searchPlaceholder="Search grades…"
                        error={errors.offeredGradeIds}
                        options={catalogGrades.map((g) => ({
                          value: g.id,
                          label: g.name,
                          badge: g.code,
                        }))}
                        onChange={(nextGrades) => {
                          setOfferedGradeIds(nextGrades)
                          setFieldError('offeredGradeIds', '')
                          // Keep only subjects belonging to selected grades, and auto-preselect Compulsory subjects
                          const validSubjects = catalogSubjects.filter((s) =>
                            s.gradeIds.some((g) => nextGrades.includes(g)),
                          )
                          const validSet = new Set(validSubjects.map((s) => s.id))
                          const compulsoryIds = validSubjects
                            .filter((s) => s.subjectTypeCode === 'COMPULSORY')
                            .map((s) => s.id)
                          setOfferedSubjectIds((prev) =>
                            Array.from(new Set([...prev.filter((id) => validSet.has(id)), ...compulsoryIds])),
                          )
                          setFieldError('offeredSubjectIds', '')
                        }}
                      />
                      {errors.offeredGradeIds && <p className="mt-1 text-xs text-rose-600">{errors.offeredGradeIds}</p>}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#173f4a]">
                        Subjects Offered {offeredGradeIds.length > 0 && <span className="text-rose-500">*</span>}
                      </label>
                      <MultiSelectDropdown
                        values={offeredSubjectIds}
                        disabled={offeredGradeIds.length === 0}
                        placeholder={
                          offeredGradeIds.length === 0 ? 'Select Course / Grade first' : 'Select Subjects offered'
                        }
                        searchPlaceholder="Search subjects or codes…"
                        error={errors.offeredSubjectIds}
                        options={catalogSubjects
                          .filter((s) => s.gradeIds.some((g) => offeredGradeIds.includes(g)))
                          .map((s) => ({
                            value: s.id,
                            label: `${s.name} (${s.code})`,
                            sublabel: [s.categoryName, s.subjectTypeName].filter(Boolean).join(' · ') || undefined,
                            badge: s.subjectTypeName,
                          }))}
                        onChange={(nextSubjects) => {
                          setOfferedSubjectIds(nextSubjects)
                          setFieldError('offeredSubjectIds', '')
                        }}
                      />
                      {errors.offeredSubjectIds && <p className="mt-1 text-xs text-rose-600">{errors.offeredSubjectIds}</p>}
                    </div>
                  </div>
                </div>

                <DocumentUploadField
                  label="Centre Building / Classroom Photograph *"
                  mode="image"
                  hint="JPG, JPEG, PNG, or WebP only (max 5 MB)."
                  value={buildingPhoto}
                  onChange={(doc) => {
                    setBuildingPhoto(doc)
                    setFieldError('buildingPhoto', doc ? '' : 'Study Centre building / classroom photo is required.')
                  }}
                  error={errors.buildingPhoto}
                />
              </div>
            )}

            {step === 5 && (
              <div className="space-y-4">
                <div className="rounded-xl border border-[#dce8e4] bg-[#fafdfc] p-4 text-xs">
                  <div className="font-bold text-[#173f4a] uppercase">Study Centre Application Summary</div>
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div><span className="text-[#64748b]">Centre Name:</span> <strong>{name}</strong></div>
                    <div><span className="text-[#64748b]">UDISE+ Code:</span> <strong className="font-mono">{udiseCode}</strong></div>
                    <div><span className="text-[#64748b]">Address:</span> <strong>{addressLine}</strong></div>
                    <div><span className="text-[#64748b]">Location:</span> <strong>{[blockName, districtName, stateName, pinCode].filter(Boolean).join(', ')}</strong></div>
                    <div><span className="text-[#64748b]">Principal:</span> <strong>{principalName} ({principalPhone})</strong></div>
                    <div><span className="text-[#64748b]">Official Email:</span> <strong>{principalEmail}</strong></div>
                    <div><span className="text-[#64748b]">Capacity:</span> <strong>{classroomsCount} classrooms · {seatingCapacity} seats</strong></div>
                    <div><span className="text-[#64748b]">Documents:</span> <strong>Affiliation Cert + Campus Photo{authLetter ? ' + Auth Letter' : ''}</strong></div>
                    <div className="sm:col-span-2">
                      <span className="text-[#64748b]">Grades Offered:</span>{' '}
                      <strong>
                        {offeredGradeIds.length > 0
                          ? catalogGrades
                              .filter((g) => offeredGradeIds.includes(g.id))
                              .map((g) => `${g.name} (${g.code})`)
                              .join(', ')
                          : '—'}
                      </strong>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="text-[#64748b]">Subjects Offered ({offeredSubjectIds.length}):</span>{' '}
                      <strong>
                        {offeredSubjectIds.length > 0
                          ? catalogSubjects
                              .filter((s) => offeredSubjectIds.includes(s.id))
                              .map((s) => `${s.name} (${s.code})`)
                              .join(', ')
                          : '—'}
                      </strong>
                    </div>
                  </div>
                </div>

                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#d3e2de] bg-white p-4 text-xs text-[#334155]">
                  <input
                    type="checkbox"
                    checked={dpdpConsent}
                    onChange={(e) => {
                      setDpdpConsent(e.target.checked)
                      setFieldError('dpdpConsent', e.target.checked ? '' : 'Please accept the DPDP Act 2023 consent to submit.')
                    }}
                    className="mt-0.5 h-4 w-4 accent-[#0B7A75]"
                  />
                  <span>
                    I declare that the institutional details and documents submitted are true and accurate, and I consent to their verification by the Directorate of SIOS, Odisha in accordance with the <strong>Digital Personal Data Protection (DPDP) Act, 2023</strong>.
                  </span>
                </label>
                {errors.dpdpConsent && <p className="text-xs text-rose-600">{errors.dpdpConsent}</p>}

                {submitError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                    {submitError}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Navigation Footer */}
          <div className="mt-8 flex items-center justify-between border-t border-[#edf3f0] pt-5">
            <button
              type="button"
              disabled={step === 1 || submitting}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#d3e2de] bg-white px-4 py-2.5 text-sm font-semibold text-[#173f4a] transition hover:bg-[#f6faf9] disabled:opacity-45"
            >
              <ArrowLeft size={15} /> {t(language, 'reg.prev')}
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              {embedded && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSaveDraft()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#0B7A75]/40 bg-[#f2faf8] px-4 py-2.5 text-sm font-semibold text-[#0B7A75] transition hover:bg-[#e4f4f0] disabled:opacity-50"
                >
                  {submitting ? 'Saving…' : 'Save as Draft'}
                </button>
              )}
              {step < 5 ? (
                <button
                  type="button"
                  onClick={() => void handleNext()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B7A75] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#09635f]"
                >
                  {t(language, 'reg.next')} <ArrowRight size={15} />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSubmit()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B7A75] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#09635f] disabled:opacity-50"
                >
                  <ShieldCheck size={16} />
                  {submitting ? 'Submitting…' : t(language, 'centreReg.submitBtn')}
                </button>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

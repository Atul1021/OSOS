import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Info, Plus, ShieldCheck, Trash2 } from 'lucide-react'
import {
  DocumentCardList,
  type DossierDocumentItem,
  SecureDocumentModal,
} from '../../components/approvals/SecureDocumentModal'
import { DocumentUploadField } from '../../components/ui/DocumentUploadField'
import { SelectDropdown } from '../../components/ui/SelectDropdown'
import { WizardStepRail } from '../../components/ui/WizardStepRail'
import { t } from '../../i18n/translations'
import { formatSocialCategory } from '../../utils/formatters'
import { ApiError, apiPost } from '../../services/apiClient'
import {
  fetchAcademicCatalog,
  fetchGeoBlocks,
  fetchGeoDistricts,
  fetchGeoStates,
  fetchPublicStudyCentres,
  fetchRegistrationConfig,
  registerStudentAuth,
  type AcademicCatalogGrade,
  type AcademicCatalogSubject,
  type GeoBlockItem,
  type GeoDistrictItem,
  type GeoStateItem,
  type PublicStudyCentreItem,
  type RegistrationFieldConfig,
  type StudentIdentityDocumentPayload,
  type UploadedDocumentMeta,
} from '../../services/authClient'
import { useAppStore } from '../../store/useAppStore'

type GenericIdType =
  | ''
  | 'AADHAAR'
  | 'APAAR'
  | 'UDISE_PEN'
  | 'PAN'
  | 'VOTER_ID'
  | 'DRIVING_LICENSE'
  | 'STATE_REGISTRY'

interface GenericIdRow {
  idType: GenericIdType
  idNumber: string
  file?: UploadedDocumentMeta | null
  error?: string
  fileError?: string
}

const ID_TYPE_META: Record<
  Exclude<GenericIdType, ''>,
  { label: string; category: 'GOVT_ID' | 'EDU_REGISTRY_ID'; placeholder: string; maxLength: number; uppercase?: boolean; digitsOnly?: boolean }
> = {
  AADHAAR: { label: 'Aadhaar Number', category: 'GOVT_ID', placeholder: '12-digit Aadhaar (e.g. 234567890123)', maxLength: 12, digitsOnly: true },
  APAAR: { label: 'APAAR ID', category: 'EDU_REGISTRY_ID', placeholder: '12-digit APAAR ID', maxLength: 12, digitsOnly: true },
  UDISE_PEN: { label: 'UDISE PEN / Student ID', category: 'EDU_REGISTRY_ID', placeholder: '11-digit UDISE PEN', maxLength: 11, digitsOnly: true },
  PAN: { label: 'PAN Number', category: 'GOVT_ID', placeholder: 'ABCDE1234F', maxLength: 10, uppercase: true },
  VOTER_ID: { label: 'Voter ID (EPIC)', category: 'GOVT_ID', placeholder: 'ABC1234567', maxLength: 10, uppercase: true },
  DRIVING_LICENSE: { label: 'Driving License', category: 'GOVT_ID', placeholder: 'OD0220190012345', maxLength: 16, uppercase: true },
  STATE_REGISTRY: { label: 'State Student Registry ID', category: 'EDU_REGISTRY_ID', placeholder: 'State Registry ID (6–30 chars)', maxLength: 30, uppercase: true },
}

interface FormState {
  firstName: string
  middleName: string
  lastName: string
  dateOfBirth: string
  gender: '' | 'Male' | 'Female' | 'Other'
  socialCategory: '' | 'GENERAL' | 'SC' | 'ST' | 'OBC_SEBC'
  isPwd: boolean
  pwdCategory: string
  fatherName: string
  motherName: string
  guardianName: string

  addressLine: string
  stateId: string
  districtId: string
  blockId: string
  pinCode: string

  courseLevel: 'SECONDARY_X' | 'PREPARATORY'
  lastQualification: string
  preferredMedium: 'or' | 'en' | 'hi'
  preferredSchoolId: string
  eligibilityType: '' | 'LAST_SCHOOL_TC' | 'MLC_UNDERTAKING' | 'PARENT_REQUEST'
  eligibilityRef: string
  parentIdType: '' | 'AADHAAR' | 'PAN' | 'VOTER_ID' | 'DRIVING_LICENSE'
  parentIdNumber: string

  phone: string
  email: string
  dpdpConsent: boolean
}

const INITIAL_FORM: FormState = {
  firstName: '',
  middleName: '',
  lastName: '',
  dateOfBirth: '',
  gender: '',
  socialCategory: '',
  isPwd: false,
  pwdCategory: '',
  fatherName: '',
  motherName: '',
  guardianName: '',

  addressLine: '',
  stateId: '',
  districtId: '',
  blockId: '',
  pinCode: '',

  courseLevel: 'SECONDARY_X',
  lastQualification: '',
  preferredMedium: 'or',
  preferredSchoolId: '',
  eligibilityType: '',
  eligibilityRef: '',
  parentIdType: '',
  parentIdNumber: '',

  phone: '',
  email: '',
  dpdpConsent: false,
}

const NAME_RE = /^[A-Za-z][A-Za-z\s.'-]*$/

function validateGovtId(type: string, raw: string): string {
  const val = raw.trim().toUpperCase()
  if (!val) return ''
  if (type === 'AADHAAR' && !/^[2-9][0-9]{11}$/.test(val)) {
    return 'Aadhaar must be 12 digits and cannot start with 0 or 1.'
  }
  if (type === 'PAN' && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(val)) {
    return 'PAN must follow format ABCDE1234F.'
  }
  if (type === 'VOTER_ID' && !/^[A-Z]{3}[0-9]{7}$/.test(val)) {
    return 'Voter ID (EPIC) must be 3 letters followed by 7 digits (e.g. ABC1234567).'
  }
  if (type === 'DRIVING_LICENSE' && !/^[A-Z]{2}[0-9]{2}[0-9A-Z]{11,12}$/.test(val)) {
    return 'Driving License must follow state RTO format (e.g. OD0220190012345).'
  }
  if (type === 'APAAR' && !/^[0-9]{12}$/.test(val)) {
    return 'APAAR ID must be exactly 12 digits.'
  }
  if (type === 'UDISE_PEN' && !/^[0-9]{11}$/.test(val)) {
    return 'UDISE PEN / Student ID must be exactly 11 digits.'
  }
  if (type === 'STATE_REGISTRY' && !/^[A-Z0-9-]{6,30}$/.test(val)) {
    return 'State Registry ID must be 6–30 alphanumeric characters.'
  }
  return ''
}

function validateField(name: keyof FormState, form: FormState): string {
  const val = typeof form[name] === 'string' ? (form[name] as string).trim() : ''

  switch (name) {
    case 'firstName':
      if (!val) return 'First name is required.'
      if (val.length < 2 || !NAME_RE.test(val)) return 'Enter a valid first name (letters & spaces, min 2 chars).'
      return ''
    case 'middleName':
      if (val && !NAME_RE.test(val)) return 'Middle name must contain letters & spaces only.'
      return ''
    case 'lastName':
      if (!val) return 'Last name is required.'
      if (!NAME_RE.test(val)) return 'Enter a valid last name (letters & spaces only).'
      return ''
    case 'dateOfBirth': {
      if (!val) return 'Date of birth is required.'
      const dob = new Date(val)
      if (Number.isNaN(dob.getTime())) return 'Enter a valid date of birth.'
      if (dob > new Date()) return 'Date of birth cannot be in the future.'
      return ''
    }
    case 'gender':
      return val ? '' : 'Please select your gender.'
    case 'socialCategory':
      return val ? '' : 'Please select your social category.'
    case 'pwdCategory':
      if (form.isPwd && !val) return 'Please select disability category.'
      return ''
    case 'fatherName':
      if (!val) return "Father's name is required."
      if (val.length < 2 || !NAME_RE.test(val)) return "Enter a valid father's name."
      return ''
    case 'motherName':
      if (!val) return "Mother's name is required."
      if (val.length < 2 || !NAME_RE.test(val)) return "Enter a valid mother's name."
      return ''
    case 'guardianName':
      if (val && (val.length < 2 || !NAME_RE.test(val))) return 'Enter a valid guardian name.'
      return ''
    case 'addressLine':
      if (!val || val.length < 5) return 'Enter your house, street, village, or ward address (min 5 chars).'
      return ''
    case 'stateId':
      return val ? '' : 'Please select your State / UT.'
    case 'districtId':
      return val ? '' : 'Please select your District.'
    case 'blockId':
      return val ? '' : 'Please select your Block.'
    case 'pinCode':
      if (!/^[1-9][0-9]{5}$/.test(val)) return 'Enter a valid 6-digit PIN code.'
      return ''
    case 'lastQualification':
      return val ? '' : 'Please select your last qualification.'
    case 'eligibilityRef':
      if (form.eligibilityType) {
        if (!val || val.length < 3) return 'Enter reference / TC number (min 3 digits).'
        if (!/^[0-9]{3,30}$/.test(val)) return 'Reference number must be digits only (3–30 digits).'
      }
      return ''
    case 'parentIdNumber':
      if (form.eligibilityType === 'PARENT_REQUEST' && form.parentIdType) {
        if (!val) return "Enter parent's Govt ID number."
        return validateGovtId(form.parentIdType, val)
      }
      if (val && form.parentIdType) return validateGovtId(form.parentIdType, val)
      return ''
    case 'phone':
      if (!/^[6-9][0-9]{9}$/.test(val.replace(/^\+91[\s-]?/, ''))) {
        return 'Enter a valid 10-digit Indian mobile number starting with 6–9.'
      }
      return ''
    case 'email':
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) return 'Enter a valid email address.'
      return ''
    case 'dpdpConsent':
      return form.dpdpConsent ? '' : 'You must accept the DPDP Act, 2023 consent to register.'
    default:
      return ''
  }
}

const STEP_FIELDS: Record<number, Array<keyof FormState>> = {
  1: ['firstName', 'middleName', 'lastName', 'dateOfBirth', 'gender', 'socialCategory', 'pwdCategory', 'fatherName', 'motherName', 'guardianName'],
  2: ['addressLine', 'stateId', 'districtId', 'blockId', 'pinCode'],
  3: ['courseLevel', 'lastQualification', 'preferredMedium', 'eligibilityRef', 'parentIdNumber'],
  4: ['phone', 'email'],
  5: ['dpdpConsent'],
}

export function StudentSignupWizard({
  embedded = false,
  initialData = null,
  onBackToDirectory,
}: {
  embedded?: boolean
  initialData?: Record<string, any> | null
  onBackToDirectory?: () => void
} = {}) {
  const navigate = useNavigate()
  const notify = useAppStore((s) => s.notify)
  const language = useAppStore((s) => s.language)

  const stepsLocalized = [
    { id: 1, title: t(language, 'reg.step1') },
    { id: 2, title: t(language, 'reg.step2') },
    { id: 3, title: t(language, 'reg.step3') },
    { id: 4, title: t(language, 'reg.step4') },
    { id: 5, title: t(language, 'reg.step5') },
  ]

  const [step, setStep] = useState(1)
  const [form, setForm] = useState<FormState>(() => {
    if (!initialData) return INITIAL_FORM
    const dob = initialData.dateOfBirth ? String(initialData.dateOfBirth).slice(0, 10) : ''
    return {
      ...INITIAL_FORM,
      firstName: initialData.firstName ?? '',
      middleName: initialData.middleName ?? '',
      lastName: initialData.lastName ?? '',
      dateOfBirth: dob,
      gender: initialData.gender ?? '',
      socialCategory: initialData.socialCategory ?? '',
      isPwd: Boolean(initialData.isPwd),
      pwdCategory: initialData.pwdCategory ?? '',
      fatherName: initialData.fatherName ?? '',
      motherName: initialData.motherName ?? '',
      guardianName: initialData.guardianName ?? '',
      addressLine: initialData.addressLine ?? '',
      stateId: initialData.state?.id ?? initialData.stateId ?? '',
      districtId: initialData.district?.id ?? initialData.districtId ?? '',
      blockId: initialData.block?.id ?? initialData.blockId ?? '',
      pinCode: initialData.pinCode ?? '',
      courseLevel: initialData.courseLevel === 'PREPARATORY' ? 'PREPARATORY' : 'SECONDARY_X',
      lastQualification: initialData.lastQualification ?? '',
      preferredMedium: initialData.preferredMedium === 'en' || initialData.preferredMedium === 'hi' ? initialData.preferredMedium : 'or',
      preferredSchoolId: initialData.assignedSchool?.id ?? initialData.preferredSchoolId ?? '',
      phone: initialData.phone ?? '',
      email: initialData.email && !String(initialData.email).endsWith('@sios.draft.local') ? initialData.email : '',
      dpdpConsent: Boolean(initialData.dpdpConsent),
    }
  })
  const [studentPhoto, setStudentPhoto] = useState<UploadedDocumentMeta | null>(null)
  const [photoError, setPhotoError] = useState('')
  const [studentSignature, setStudentSignature] = useState<UploadedDocumentMeta | null>(null)
  const [casteCertificate, setCasteCertificate] = useState<UploadedDocumentMeta | null>(null)
  const [casteCertError, setCasteCertError] = useState('')
  const [idRows, setIdRows] = useState<GenericIdRow[]>([{ idType: '', idNumber: '', file: null }])
  const [eligibilityFile, setEligibilityFile] = useState<UploadedDocumentMeta | null>(null)
  const [eligibilityFileError, setEligibilityFileError] = useState('')
  const [parentIdFile, setParentIdFile] = useState<UploadedDocumentMeta | null>(null)
  const [parentIdFileError, setParentIdFileError] = useState('')
  const [previewDoc, setPreviewDoc] = useState<DossierDocumentItem | null>(null)
  const [errors, setErrors] = useState<Partial<Record<keyof FormState | 'form', string>>>({})
  const [submitting, setSubmitting] = useState(false)
  const [createdStudent, setCreatedStudent] = useState<{ studentCode: string; usid: string | null } | null>(null)

  const [states, setStates] = useState<GeoStateItem[]>([])
  const [districts, setDistricts] = useState<GeoDistrictItem[]>([])
  const [blocks, setBlocks] = useState<GeoBlockItem[]>([])
  const [studyCentres, setStudyCentres] = useState<PublicStudyCentreItem[]>([])
  const [loadingGeo, setLoadingGeo] = useState(false)
  const [regConfig, setRegConfig] = useState<Record<string, RegistrationFieldConfig>>({})
  const [customFieldsList, setCustomFieldsList] = useState<RegistrationFieldConfig[]>([])
  const [customValues, setCustomValues] = useState<Record<string, string | UploadedDocumentMeta | null>>({})
  const [customErrors, setCustomErrors] = useState<Record<string, string>>({})
  const [catalogGrades, setCatalogGrades] = useState<AcademicCatalogGrade[]>([])
  const [catalogSubjects, setCatalogSubjects] = useState<AcademicCatalogSubject[]>([])
  const [selectedGradeId, setSelectedGradeId] = useState<string>(initialData?.grade?.id ?? 'grade-10')

  useEffect(() => {
    fetchPublicStudyCentres()
      .then(setStudyCentres)
      .catch(() => setStudyCentres([]))
    fetchAcademicCatalog()
      .then((res) => {
        setCatalogGrades(res.grades ?? [])
        setCatalogSubjects(res.subjects ?? [])
        if (!initialData?.grade?.id && res.grades?.length) {
          const g10 = res.grades.find((g) => g.code === 'G10' || g.id === 'grade-10') ?? res.grades[0]
          if (g10) setSelectedGradeId(g10.id)
        }
      })
      .catch(() => {
        setCatalogGrades([])
        setCatalogSubjects([])
      })
  }, [])

  useEffect(() => {
    let active = true
    fetchRegistrationConfig('STUDENT')
      .then((res) => {
        if (!active) return
        const map: Record<string, RegistrationFieldConfig> = {}
        const customs: RegistrationFieldConfig[] = []
        for (const item of res.fields) {
          map[item.key] = item
          if (item.isCustom && item.visible) customs.push(item)
        }
        setRegConfig(map)
        setCustomFieldsList(customs)
      })
      .catch(() => null)
    return () => {
      active = false
    }
  }, [])

  const isFieldVisible = (key: string) => regConfig[key]?.visible ?? true
  const isFieldRequired = (key: string, fallback = true) => regConfig[key]?.required ?? fallback
  const getCfg = (key: string) => regConfig[key]

  const socialCatRequiresCert = (catValue: string): boolean => {
    if (!catValue) return false
    const opt = getCfg('socialCategory')?.options?.find((o) => o.value === catValue)
    return opt?.requiresCertificate ?? catValue !== 'GENERAL'
  }

  const getIdSubCfg = (idKey: string) => getCfg('govtIds')?.subFields?.find((sf) => sf.key === idKey)
  const visibleIdTypes = (Object.keys(ID_TYPE_META) as Array<Exclude<GenericIdType, ''>>).filter(
    (k) => getIdSubCfg(k)?.visible ?? true,
  )

  useEffect(() => {
    if (states.length > 0) return
    let active = true
    setLoadingGeo(true)
    fetchGeoStates()
      .then((items) => {
        if (!active) return
        setStates(items)
        const odisha = items.find((s) => s.code === 'OD')
        if (odisha) {
          setForm((prev) => (prev.stateId ? prev : { ...prev, stateId: odisha.id }))
        }
      })
      .catch(() => null)
      .finally(() => {
        if (active) setLoadingGeo(false)
      })
    return () => {
      active = false
    }
  }, [step, states.length])

  useEffect(() => {
    if (!form.stateId) {
      setDistricts([])
      return
    }
    let active = true
    setLoadingGeo(true)
    fetchGeoDistricts(form.stateId)
      .then((items) => {
        if (active) setDistricts(items)
      })
      .catch(() => {
        if (active) setDistricts([])
      })
      .finally(() => {
        if (active) setLoadingGeo(false)
      })
    return () => {
      active = false
    }
  }, [form.stateId])

  useEffect(() => {
    if (!form.districtId) {
      setBlocks([])
      return
    }
    let active = true
    setLoadingGeo(true)
    fetchGeoBlocks(form.districtId)
      .then((items) => {
        if (active) setBlocks(items)
      })
      .catch(() => {
        if (active) setBlocks([])
      })
      .finally(() => {
        if (active) setLoadingGeo(false)
      })
    return () => {
      active = false
    }
  }, [form.districtId])

  const updateField = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value }
      if (field === 'stateId') {
        next.districtId = ''
        next.blockId = ''
      } else if (field === 'districtId') {
        next.blockId = ''
      } else if (field === 'parentIdType') {
        next.parentIdNumber = ''
      }
      return next
    })
    if (field === 'socialCategory' && !socialCatRequiresCert(String(value))) {
      setCasteCertificate(null)
      setCasteCertError('')
    }
    setErrors((prev) => ({ ...prev, [field]: undefined, form: undefined }))
  }

  const handleBlur = (field: keyof FormState) => {
    if (!isFieldVisible(field)) return
    const c = getCfg(field)
    const msg = validateField(field, form)
    if (!msg) {
      setErrors((prev) => ({ ...prev, [field]: undefined }))
      return
    }
    const req = isFieldRequired(field, true)
    const val = typeof form[field] === 'string' ? (form[field] as string).trim() : ''
    if (!req && !val) {
      setErrors((prev) => ({ ...prev, [field]: undefined }))
      return
    }
    setErrors((prev) => ({ ...prev, [field]: c?.errorMessage && msg ? msg : msg }))
  }

  const updateIdRow = (idx: number, patch: Partial<GenericIdRow>) => {
    setIdRows((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row
        const next = { ...row, ...patch, error: undefined }
        if (patch.idType !== undefined && patch.idType !== row.idType) {
          next.idNumber = ''
        }
        return next
      }),
    )
  }

  const validateIdRow = (idx: number) => {
    setIdRows((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row
        if (!row.idType && row.idNumber.trim()) {
          return { ...row, error: 'Please select an ID type.' }
        }
        if (row.idType && row.idNumber.trim()) {
          return { ...row, error: validateGovtId(row.idType, row.idNumber) || undefined }
        }
        return { ...row, error: undefined }
      }),
    )
  }

  const validateStep = (targetStep: number): boolean => {
    const fields = STEP_FIELDS[targetStep] ?? []
    const nextErrors: Partial<Record<keyof FormState, string>> = {}
    let valid = true
    for (const f of fields) {
      if (!isFieldVisible(f)) continue
      const c = getCfg(f)
      const val = typeof form[f] === 'string' ? (form[f] as string).trim() : ''
      const req = isFieldRequired(f, !['middleName', 'guardianName'].includes(f))
      if (!req && !val && f !== 'dpdpConsent') continue

      let msg = validateField(f, form)
      if (!msg && c && val) {
        if (c.minLength && val.length < c.minLength) {
          msg = c.errorMessage || `Minimum ${c.minLength} characters required.`
        } else if (c.maxLength && val.length > c.maxLength) {
          msg = c.errorMessage || `Maximum ${c.maxLength} characters allowed.`
        } else if (c.digitsOnly && !/^[0-9]+$/.test(val)) {
          msg = c.errorMessage || 'Digits only allowed.'
        } else if (f === 'dateOfBirth' && c.minAge) {
          const dob = new Date(val)
          const today = new Date()
          const age =
            today.getFullYear() -
            dob.getFullYear() -
            (today < new Date(today.getFullYear(), dob.getMonth(), dob.getDate()) ? 1 : 0)
          if (age < c.minAge) msg = c.errorMessage || `Minimum age is ${c.minAge} years.`
        }
      }
      if (msg) {
        nextErrors[f] = msg
        valid = false
      }
    }
    setErrors((prev) => ({ ...prev, ...nextErrors }))

    if (targetStep === 1) {
      if (isFieldVisible('studentPhoto') && isFieldRequired('studentPhoto', true) && !studentPhoto?.fileKey) {
        setPhotoError(getCfg('studentPhoto')?.errorMessage || 'Student photograph is required.')
        valid = false
      } else {
        setPhotoError('')
      }
      if (
        isFieldVisible('casteCertificate') &&
        isFieldRequired('casteCertificate', true) &&
        socialCatRequiresCert(form.socialCategory) &&
        !casteCertificate?.fileKey
      ) {
        setCasteCertError(getCfg('casteCertificate')?.errorMessage || 'Caste / Social Category certificate is required for SC, ST, or OBC/SEBC.')
        valid = false
      } else {
        setCasteCertError('')
      }
    }

    if (targetStep === 3) {
      const seenTypes = new Set<string>()
      const validatedRows = idRows.map((row) => {
        let rowErr: string | undefined
        let fileErr: string | undefined

        if (!row.idType && (row.idNumber.trim() || row.file?.fileKey)) {
          valid = false
          rowErr = 'Please select an ID type.'
        } else if (row.idType) {
          if (seenTypes.has(row.idType)) {
            valid = false
            rowErr = 'Duplicate ID type selected.'
          } else {
            seenTypes.add(row.idType)
            if (!row.idNumber.trim()) {
              valid = false
              rowErr = `Enter ${ID_TYPE_META[row.idType].label} number.`
            } else {
              const err = validateGovtId(row.idType, row.idNumber)
              if (err) {
                valid = false
                rowErr = err
              }
            }
          }
          if (!row.file?.fileKey) {
            valid = false
            fileErr = `Please upload ${ID_TYPE_META[row.idType].label} document.`
          }
        }
        return { ...row, error: rowErr, fileError: fileErr }
      })
      setIdRows(validatedRows)

      if (form.eligibilityType) {
        if (!eligibilityFile?.fileKey) {
          setEligibilityFileError('Please upload the supporting proof document.')
          valid = false
        } else {
          setEligibilityFileError('')
        }
        if (form.eligibilityType === 'PARENT_REQUEST') {
          if (!parentIdFile?.fileKey) {
            setParentIdFileError("Please upload Parent's Govt ID document.")
            valid = false
          } else {
            setParentIdFileError('')
          }
        } else {
          setParentIdFileError('')
        }
      } else {
        setEligibilityFileError('')
        setParentIdFileError('')
      }
    }

    const stepCustoms = customFieldsList.filter((cf) => cf.step === targetStep)
    if (stepCustoms.length > 0) {
      const nextCustomErrs: Record<string, string> = {}
      for (const cf of stepCustoms) {
        const raw = customValues[cf.key]
        if (cf.kind === 'upload') {
          if (cf.required && !(raw && typeof raw === 'object' && raw.fileKey)) {
            nextCustomErrs[cf.key] = cf.errorMessage || `${cf.label} is required.`
            valid = false
          }
        } else {
          const str = typeof raw === 'string' ? raw.trim() : ''
          if (cf.required && !str) {
            nextCustomErrs[cf.key] = cf.errorMessage || `${cf.label} is required.`
            valid = false
          } else if (str) {
            if (cf.minLength && str.length < cf.minLength) {
              nextCustomErrs[cf.key] = cf.errorMessage
              valid = false
            } else if (cf.maxLength && str.length > cf.maxLength) {
              nextCustomErrs[cf.key] = cf.errorMessage
              valid = false
            } else if (cf.digitsOnly && !/^[0-9]+$/.test(str)) {
              nextCustomErrs[cf.key] = cf.errorMessage
              valid = false
            } else if (cf.lettersOnly && !NAME_RE.test(str)) {
              nextCustomErrs[cf.key] = cf.errorMessage
              valid = false
            }
          }
        }
      }
      setCustomErrors((prev) => ({ ...prev, ...nextCustomErrs }))
    }

    return valid
  }

  const handleNext = () => {
    if (validateStep(step)) {
      setStep((s) => Math.min(5, s + 1))
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    for (let s = 1; s <= 5; s++) {
      if (!validateStep(s)) {
        setStep(s)
        return
      }
    }

    const identityDocuments: StudentIdentityDocumentPayload[] = []
    for (const row of idRows) {
      if (row.idType && (row.idNumber.trim() || row.file)) {
        const meta = ID_TYPE_META[row.idType]
        identityDocuments.push({
          docCategory: meta.category,
          docType: row.idType,
          idNumber: row.idNumber.trim().toUpperCase(),
          ...(row.file ?? {}),
        })
      }
    }
    if (studentSignature) {
      identityDocuments.push({
        docCategory: 'GOVT_ID',
        docType: 'STUDENT_SIGNATURE',
        ...studentSignature,
      })
    }
    if (socialCatRequiresCert(form.socialCategory) && casteCertificate) {
      identityDocuments.push({
        docCategory: 'ELIGIBILITY_PROOF',
        docType: 'CASTE_CERTIFICATE',
        idNumber: form.socialCategory,
        ...casteCertificate,
      })
    }
    if (form.eligibilityType && (form.eligibilityRef.trim() || eligibilityFile)) {
      identityDocuments.push({
        docCategory: 'ELIGIBILITY_PROOF',
        docType: form.eligibilityType,
        idNumber: form.eligibilityRef.trim(),
        ...(eligibilityFile ?? {}),
      })
    }
    if (form.parentIdType && (form.parentIdNumber.trim() || parentIdFile)) {
      identityDocuments.push({
        docCategory: 'PARENT_GOVT_ID',
        docType: form.parentIdType,
        idNumber: form.parentIdNumber.trim().toUpperCase(),
        ...(parentIdFile ?? {}),
      })
    }

    setSubmitting(true)
    setErrors({})
    try {
      if (embedded && initialData?.id) {
        const res = await apiPost<{ ok: boolean; student: { id: string; studentCode: string; usid: string | null } }>(
          '/api/approvals/students/save',
          {
            id: initialData.id,
            isDraft: false,
            email: form.email.trim().toLowerCase(),
            firstName: form.firstName.trim(),
            middleName: form.middleName.trim() || undefined,
            lastName: form.lastName.trim(),
            phone: form.phone.trim(),
            dateOfBirth: form.dateOfBirth || undefined,
            gender: form.gender || undefined,
            socialCategory: form.socialCategory || undefined,
            isPwd: form.isPwd,
            pwdCategory: form.isPwd ? form.pwdCategory : undefined,
            fatherName: form.fatherName.trim(),
            motherName: form.motherName.trim(),
            guardianName: form.guardianName.trim() || undefined,
            addressLine: form.addressLine.trim(),
            stateId: form.stateId || undefined,
            districtId: form.districtId || undefined,
            blockId: form.blockId || undefined,
            pinCode: form.pinCode.trim(),
            courseLevel: form.courseLevel,
            gradeId: selectedGradeId,
            subjectIds: catalogSubjects
              .filter((s) => s.gradeIds.includes(selectedGradeId) && s.subjectTypeCode === 'COMPULSORY')
              .map((s) => s.id),
            lastQualification: form.lastQualification,
            preferredMedium: form.preferredMedium,
            preferredSchoolId: form.preferredSchoolId || undefined,
            photoFileKey: studentPhoto?.fileKey,
            dpdpConsent: form.dpdpConsent,
            ...(customFieldsList.length > 0 ? { customFields: customValues } : {}),
          },
        )
        setCreatedStudent(res.student ?? { studentCode: 'SIOS-STU', usid: null })
        notify('Application updated and submitted for verification.')
        return
      }

      const result = await registerStudentAuth({
        email: form.email.trim().toLowerCase(),
        firstName: form.firstName.trim(),
        middleName: form.middleName.trim() || undefined,
        lastName: form.lastName.trim(),
        phone: form.phone.trim(),
        roleId: 'student',
        dateOfBirth: form.dateOfBirth,
        gender: form.gender as 'Male' | 'Female' | 'Other',
        socialCategory: form.socialCategory as 'GENERAL' | 'SC' | 'ST' | 'OBC_SEBC',
        isPwd: form.isPwd,
        pwdCategory: form.isPwd ? form.pwdCategory : undefined,
        fatherName: form.fatherName.trim(),
        motherName: form.motherName.trim(),
        guardianName: form.guardianName.trim() || undefined,
        addressLine: form.addressLine.trim(),
        stateId: form.stateId,
        districtId: form.districtId,
        blockId: form.blockId,
        pinCode: form.pinCode.trim(),
        courseLevel: form.courseLevel,
        gradeId: selectedGradeId,
        subjectIds: catalogSubjects
          .filter((s) => s.gradeIds.includes(selectedGradeId) && s.subjectTypeCode === 'COMPULSORY')
          .map((s) => s.id),
        lastQualification: form.lastQualification,
        preferredMedium: form.preferredMedium,
        preferredSchoolId: form.preferredSchoolId || undefined,
        photoFileKey: studentPhoto?.fileKey,
        dpdpConsent: form.dpdpConsent,
        identityDocuments,
        ...(customFieldsList.length > 0 ? { customFields: customValues } : {}),
      })
      setCreatedStudent(result.student ?? { studentCode: 'SIOS-STU', usid: null })
      notify('Application submitted and pending SIOS Odisha verification.')
    } catch (err) {
      if (err instanceof ApiError) {
        const mapped: Partial<Record<keyof FormState | 'form', string>> = { form: err.message }
        for (const [k, v] of Object.entries(err.fieldErrors)) {
          mapped[k as keyof FormState] = v
        }
        setErrors(mapped)
        if (err.fieldErrors.photoFileKey) {
          setPhotoError(err.fieldErrors.photoFileKey)
          setStep(1)
        } else if (err.fieldErrors.casteCertificate) {
          setCasteCertError(err.fieldErrors.casteCertificate)
          setStep(1)
        } else if (err.fieldErrors.email || err.fieldErrors.phone) {
          setStep(4)
        }
      } else {
        setErrors({ form: err instanceof Error ? err.message : 'Registration failed' })
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleSaveDraft = async () => {
    if (!form.firstName.trim()) {
      setErrors({ firstName: 'First name is required to save a draft.' })
      setStep(1)
      return
    }
    setSubmitting(true)
    setErrors({})
    try {
      await apiPost('/api/approvals/students/save', {
        ...(initialData?.id ? { id: initialData.id } : {}),
        isDraft: true,
        firstName: form.firstName.trim(),
        middleName: form.middleName.trim() || undefined,
        lastName: form.lastName.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        dateOfBirth: form.dateOfBirth || undefined,
        gender: form.gender || undefined,
        socialCategory: form.socialCategory || undefined,
        isPwd: form.isPwd,
        pwdCategory: form.isPwd ? form.pwdCategory : undefined,
        fatherName: form.fatherName.trim() || undefined,
        motherName: form.motherName.trim() || undefined,
        guardianName: form.guardianName.trim() || undefined,
        addressLine: form.addressLine.trim() || undefined,
        stateId: form.stateId || undefined,
        districtId: form.districtId || undefined,
        blockId: form.blockId || undefined,
        pinCode: form.pinCode.trim() || undefined,
        courseLevel: form.courseLevel,
        gradeId: selectedGradeId,
        subjectIds: catalogSubjects
          .filter((s) => s.gradeIds.includes(selectedGradeId) && s.subjectTypeCode === 'COMPULSORY')
          .map((s) => s.id),
        lastQualification: form.lastQualification || undefined,
        preferredMedium: form.preferredMedium,
        preferredSchoolId: form.preferredSchoolId || undefined,
        photoFileKey: studentPhoto?.fileKey,
        dpdpConsent: form.dpdpConsent,
        ...(customFieldsList.length > 0 ? { customFields: customValues } : {}),
      })
      notify('Student application saved as draft.')
      onBackToDirectory?.()
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : 'Unable to save draft.' })
    } finally {
      setSubmitting(false)
    }
  }

  const inputCls = (hasError?: boolean) =>
    `mt-1 h-10 w-full rounded-lg border px-3 text-sm text-[#173f4a] bg-white outline-none transition ${
      hasError ? 'border-red-500 focus:ring-2 focus:ring-red-100' : 'border-[#d3e2de] focus:border-[#128c83] focus:ring-2 focus:ring-[#e7f6f1]'
    }`

  const renderErr = (field: keyof FormState) =>
    errors[field] ? <p className="mt-1 text-xs font-medium text-red-600">{errors[field]}</p> : null

  const stateName = states.find((s) => s.id === form.stateId)?.name ?? '—'
  const districtName = districts.find((d) => d.id === form.districtId)?.name ?? '—'
  const blockName = blocks.find((b) => b.id === form.blockId)?.name ?? '—'
  const enteredIds = idRows.filter((r) => r.idType && r.idNumber.trim())

  const renderCustomFields = (targetStep: number) => {
    const list = customFieldsList.filter((cf) => cf.step === targetStep)
    if (list.length === 0) return null
    return (
      <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[#ebf2ef] pt-4 sm:grid-cols-2">
        {list.map((cf) => {
          const val = customValues[cf.key]
          const err = customErrors[cf.key]
          const setVal = (next: string | UploadedDocumentMeta | null) => {
            setCustomValues((prev) => ({ ...prev, [cf.key]: next }))
            setCustomErrors((prev) => ({ ...prev, [cf.key]: '' }))
          }
          if (cf.kind === 'upload') {
            return (
              <div key={cf.key} className="sm:col-span-2">
                <DocumentUploadField
                  mode={cf.uploadMode ?? 'document'}
                  maxSizeMb={cf.maxSizeMb ?? 5}
                  blockDoubleExt={cf.blockDoubleExt ?? true}
                  label={`${cf.label}${cf.required ? ' *' : ''}`}
                  error={err}
                  value={(val as UploadedDocumentMeta | null) ?? null}
                  onChange={(file) => setVal(file)}
                />
              </div>
            )
          }
          if (cf.kind === 'select') {
            return (
              <label key={cf.key} className="block text-xs font-semibold text-[#3f5f63]">
                {cf.label}{cf.required ? ' *' : ''}
                <SelectDropdown
                  value={typeof val === 'string' ? val : ''}
                  placeholder={`Select ${cf.label}`}
                  error={err}
                  options={cf.options ?? []}
                  onChange={(v) => setVal(v)}
                />
                {err && <p className="mt-1 text-xs font-medium text-red-600">{err}</p>}
              </label>
            )
          }
          return (
            <label key={cf.key} className="block text-xs font-semibold text-[#3f5f63]">
              {cf.label}{cf.required ? ' *' : ''}
              <input
                type={cf.kind === 'date' ? 'date' : 'text'}
                maxLength={cf.maxLength ?? 120}
                value={typeof val === 'string' ? val : ''}
                onChange={(e) => {
                  const raw = e.target.value
                  setVal(cf.digitsOnly ? raw.replace(/\D/g, '') : raw)
                }}
                className={inputCls(Boolean(err))}
              />
              {err && <p className="mt-1 text-xs font-medium text-red-600">{err}</p>}
            </label>
          )
        })}
      </div>
    )
  }

  return (
    <div className={embedded ? 'flex h-full min-h-0 flex-col bg-white text-[#173f4a] md:flex-row' : 'min-h-screen bg-[#f5faf8] text-[#173f4a]'}>
      {/* Top SIOS Header (public) or Left Vertical Stepper (embedded modal) */}
      {!embedded ? (
        <header className="sticky top-0 z-20 border-b border-[#dce8e4] bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-2 sm:px-6">
            <div className="flex items-center gap-2.5">
              <img src="/osos-logo.png" alt="SIOS Odisha" className="h-8 w-8 rounded-full object-contain" />
              <div className="leading-tight">
                <div className="text-[10px] font-semibold text-[#0c7a72]">ଓଡ଼ିଶା ରାଜ୍ୟ ମୁକ୍ତ ବିଦ୍ୟାଳୟ ସଂସ୍ଥାନ</div>
                <div className="text-xs font-bold text-[#173f4a] sm:text-sm">State Institute of Open Schooling, Odisha</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('/auth/signup')}
                className="inline-flex items-center gap-1 rounded-lg border border-[#d3e2de] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#3f5f63] hover:bg-[#f6fbf9]"
              >
                <ArrowLeft size={13} /> Account Type
              </button>
              <button
                type="button"
                onClick={() => navigate('/auth/login')}
                className="rounded-lg bg-[#0c7a72] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#09615b]"
              >
                Sign in
              </button>
            </div>
          </div>

          {/* Compact 5-Step Progress Bar */}
          {!createdStudent && (
            <div className="border-t border-[#ebf2ef] bg-[#fafdfc]">
              <div className="mx-auto flex max-w-4xl items-center justify-between gap-1 overflow-x-auto px-4 py-1.5 sm:px-6">
                {stepsLocalized.map((s, idx) => {
                  const active = step === s.id
                  const completed = step > s.id
                  return (
                    <div key={s.id} className="flex min-w-0 flex-1 items-center last:flex-none">
                      <button
                        type="button"
                        onClick={() => {
                          if (s.id < step) setStep(s.id)
                        }}
                        className={`flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-left transition ${
                          active
                            ? 'bg-[#e7f6f1] text-[#0c7a72]'
                            : completed
                              ? 'text-[#0c7a72] hover:bg-[#f0f9f6]'
                              : 'cursor-default text-[#7b9497]'
                        }`}
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                            active
                              ? 'bg-[#0c7a72] text-white'
                              : completed
                                ? 'bg-[#128c83] text-white'
                                : 'border border-[#cfe0dc] bg-white text-[#6e8a8d]'
                          }`}
                        >
                          {completed ? <Check size={11} /> : s.id}
                        </span>
                        <span className="whitespace-nowrap text-[11px] font-semibold">{s.title}</span>
                      </button>
                      {idx < stepsLocalized.length - 1 && (
                        <div className={`mx-1.5 hidden h-px flex-1 sm:block ${completed ? 'bg-[#128c83]' : 'bg-[#dce8e4]'}`} />
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </header>
      ) : (
        !createdStudent && (
          <WizardStepRail
            steps={stepsLocalized}
            currentStep={step}
            onStepSelect={(id) => setStep(id)}
          />
        )
      )}

      <main className={embedded ? 'min-h-0 flex-1 overflow-y-auto p-6 sm:p-7' : 'mx-auto max-w-4xl px-4 py-5 sm:px-6'}>
        {createdStudent ? (
          <div className="rounded-2xl border border-[#cde6df] bg-white p-8 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#fef7e6] text-[#b7791f]">
              <CheckCircle2 size={30} />
            </div>
            <p className="mt-4 text-xs font-bold tracking-wider text-[#0c7a72] uppercase">
              {t(language, 'reg.pendingBadge')}
            </p>
            <h1 className="mt-1 text-2xl font-bold text-[#173f4a]">{t(language, 'reg.pendingTitle')}</h1>
            <p className="mx-auto mt-2 max-w-lg text-sm text-[#547376]">
              Your student registration has been saved and sent to SIOS Odisha / your District Nodal Officer for verification. You can sign in once your application is approved.
            </p>
            <div className="mx-auto mt-6 max-w-xs">
              <div className="rounded-xl border border-[#dce8e4] bg-[#f6fbf9] p-4">
                <div className="text-[11px] font-semibold text-[#547376]">{t(language, 'reg.yourUsid')}</div>
                <div className="mt-1 text-base font-bold text-[#0c7a72]">{createdStudent.usid ?? 'Pending'}</div>
              </div>
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => (embedded && onBackToDirectory ? onBackToDirectory() : navigate('/'))}
                className="inline-flex items-center gap-2 rounded-xl border border-[#d3e2de] bg-white px-5 py-2.5 text-sm font-semibold text-[#3f5f63] hover:bg-[#f6fbf9]"
              >
                {embedded ? 'Back to Enrolment Queue' : t(language, 'reg.backHome')}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (embedded) {
                    setCreatedStudent(null)
                    setStep(1)
                  } else {
                    navigate('/auth/login')
                  }
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0c7a72] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#09615b]"
              >
                {embedded ? (
                  'Register Another Student'
                ) : (
                  <>
                    {t(language, 'reg.goSignIn')} <ArrowRight size={16} />
                  </>
                )}
              </button>
            </div>
          </div>
        ) : (
          <form
            noValidate
            onSubmit={handleSubmit}
            className={embedded ? '' : 'rounded-2xl border border-[#dce8e4] bg-white p-6 shadow-sm sm:p-8'}
          >
            {!embedded && (
              <div className="mb-6 border-b border-[#ebf2ef] pb-4">
                <span className="text-xs font-bold tracking-wider text-[#0c7a72] uppercase">
                  Step {step} of 5 · {stepsLocalized[step - 1].title}
                </span>
                <h1 className="mt-1 text-xl font-bold text-[#173f4a]">{t(language, 'reg.wizardTitle')}</h1>
              </div>
            )}

            {errors.form && (
              <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
                {errors.form}
              </div>
            )}

            {/* STEP 1: Personal & Family */}
            {step === 1 && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <label className="block text-xs font-semibold text-[#3f5f63]">
                  First Name *
                  <input className={inputCls(Boolean(errors.firstName))} value={form.firstName} onChange={(e) => updateField('firstName', e.target.value)} onBlur={() => handleBlur('firstName')} placeholder="e.g. Aarav" />
                  {renderErr('firstName')}
                </label>
                <label className="block text-xs font-semibold text-[#3f5f63]">
                  Middle Name
                  <input className={inputCls(Boolean(errors.middleName))} value={form.middleName} onChange={(e) => updateField('middleName', e.target.value)} onBlur={() => handleBlur('middleName')} placeholder="Optional" />
                  {renderErr('middleName')}
                </label>
                <label className="block text-xs font-semibold text-[#3f5f63]">
                  Last Name *
                  <input className={inputCls(Boolean(errors.lastName))} value={form.lastName} onChange={(e) => updateField('lastName', e.target.value)} onBlur={() => handleBlur('lastName')} placeholder="e.g. Nayak" />
                  {renderErr('lastName')}
                </label>

                <label className="block text-xs font-semibold text-[#3f5f63]">
                  Date of Birth *
                  <input
                    type="date"
                    max={new Date().toISOString().split('T')[0]}
                    className={inputCls(Boolean(errors.dateOfBirth))}
                    value={form.dateOfBirth}
                    onChange={(e) => updateField('dateOfBirth', e.target.value)}
                    onBlur={() => handleBlur('dateOfBirth')}
                  />
                  {renderErr('dateOfBirth')}
                </label>
                <label className="block text-xs font-semibold text-[#3f5f63]">
                  Gender *
                  <SelectDropdown
                    value={form.gender}
                    placeholder="Select gender"
                    error={errors.gender}
                    options={
                      getCfg('gender')?.options ?? [
                        { value: 'Male', label: 'Male' },
                        { value: 'Female', label: 'Female' },
                        { value: 'Other', label: 'Other' },
                      ]
                    }
                    onChange={(v) => updateField('gender', v as FormState['gender'])}
                    onBlur={() => handleBlur('gender')}
                  />
                  {renderErr('gender')}
                </label>
                <label className="block text-xs font-semibold text-[#3f5f63]">
                  Social Category *
                  <SelectDropdown
                    value={form.socialCategory}
                    placeholder="Select category"
                    error={errors.socialCategory}
                    options={
                      getCfg('socialCategory')?.options ?? [
                        { value: 'GENERAL', label: 'General' },
                        { value: 'SC', label: 'SC' },
                        { value: 'ST', label: 'ST' },
                        { value: 'OBC_SEBC', label: 'OBC / SEBC' },
                      ]
                    }
                    onChange={(v) => updateField('socialCategory', v as FormState['socialCategory'])}
                    onBlur={() => handleBlur('socialCategory')}
                  />
                  {renderErr('socialCategory')}
                </label>

                {isFieldVisible('casteCertificate') && socialCatRequiresCert(form.socialCategory) && (
                  <div className="sm:col-span-3">
                    <DocumentUploadField
                      mode={getCfg('casteCertificate')?.uploadMode ?? 'document'}
                      maxSizeMb={getCfg('casteCertificate')?.maxSizeMb ?? 5}
                      blockDoubleExt={getCfg('casteCertificate')?.blockDoubleExt ?? true}
                      label={`Caste / Social Category Certificate${isFieldRequired('casteCertificate', true) ? ' *' : ' (Optional)'}`}
                      hint={`Certificate for ${form.socialCategory} (PDF, JPG, JPEG, PNG, or WebP, max ${getCfg('casteCertificate')?.maxSizeMb ?? 5} MB).`}
                      error={casteCertError}
                      value={casteCertificate}
                      onChange={(file) => {
                        setCasteCertificate(file)
                        setCasteCertError(file || !isFieldRequired('casteCertificate', true) ? '' : (getCfg('casteCertificate')?.errorMessage || 'Caste / Social Category certificate is required.'))
                      }}
                    />
                  </div>
                )}

                <label className="block text-xs font-semibold text-[#3f5f63]">
                  Father&apos;s Name *
                  <input className={inputCls(Boolean(errors.fatherName))} value={form.fatherName} onChange={(e) => updateField('fatherName', e.target.value)} onBlur={() => handleBlur('fatherName')} placeholder="Father's full name" />
                  {renderErr('fatherName')}
                </label>
                <label className="block text-xs font-semibold text-[#3f5f63]">
                  Mother&apos;s Name *
                  <input className={inputCls(Boolean(errors.motherName))} value={form.motherName} onChange={(e) => updateField('motherName', e.target.value)} onBlur={() => handleBlur('motherName')} placeholder="Mother's full name" />
                  {renderErr('motherName')}
                </label>
                <label className="block text-xs font-semibold text-[#3f5f63]">
                  Guardian&apos;s Name (if different)
                  <input className={inputCls(Boolean(errors.guardianName))} value={form.guardianName} onChange={(e) => updateField('guardianName', e.target.value)} onBlur={() => handleBlur('guardianName')} placeholder="Optional" />
                  {renderErr('guardianName')}
                </label>

                {isFieldVisible('studentPhoto') || isFieldVisible('studentSignature') ? (
                  <div className="sm:col-span-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {isFieldVisible('studentPhoto') && (
                      <DocumentUploadField
                        mode={getCfg('studentPhoto')?.uploadMode ?? 'image'}
                        maxSizeMb={getCfg('studentPhoto')?.maxSizeMb ?? 5}
                        blockDoubleExt={getCfg('studentPhoto')?.blockDoubleExt ?? true}
                        label={`Student Photograph${isFieldRequired('studentPhoto', true) ? ' *' : ' (Optional)'}`}
                        hint={`Passport-size photo (JPG, JPEG, PNG, or WebP, max ${getCfg('studentPhoto')?.maxSizeMb ?? 5} MB).`}
                        error={photoError}
                        value={studentPhoto}
                        onChange={(file) => {
                          setStudentPhoto(file)
                          setPhotoError(file || !isFieldRequired('studentPhoto', true) ? '' : (getCfg('studentPhoto')?.errorMessage || 'Student photograph is required.'))
                        }}
                      />
                    )}
                    {isFieldVisible('studentSignature') && (
                      <DocumentUploadField
                        mode={getCfg('studentSignature')?.uploadMode ?? 'image'}
                        maxSizeMb={getCfg('studentSignature')?.maxSizeMb ?? 5}
                        blockDoubleExt={getCfg('studentSignature')?.blockDoubleExt ?? true}
                        label={`Student Signature${isFieldRequired('studentSignature', false) ? ' *' : ' (Optional)'}`}
                        hint={`For Admit Card / Hall Ticket (JPG, JPEG, PNG, or WebP, max ${getCfg('studentSignature')?.maxSizeMb ?? 5} MB).`}
                        value={studentSignature}
                        onChange={setStudentSignature}
                      />
                    )}
                  </div>
                ) : null}

                <div className="sm:col-span-3 rounded-xl border border-[#e3efec] bg-[#f8fcfa] p-4">
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#173f4a]">
                    <input
                      type="checkbox"
                      checked={form.isPwd}
                      onChange={(e) => updateField('isPwd', e.target.checked)}
                    />
                    Person with Disability (Divyangjan / PwD)
                  </label>
                  {form.isPwd && (
                    <label className="mt-3 block text-xs font-semibold text-[#3f5f63]">
                      Disability Category *
                      <SelectDropdown
                        value={form.pwdCategory}
                        placeholder="Select category"
                        error={errors.pwdCategory}
                        options={[
                          { value: 'Visual Impairment', label: 'Visual Impairment' },
                          { value: 'Hearing Impairment', label: 'Hearing Impairment' },
                          { value: 'Locomotor Disability', label: 'Locomotor Disability' },
                          { value: 'Learning / Intellectual', label: 'Learning / Intellectual' },
                          { value: 'Other', label: 'Other' },
                        ]}
                        onChange={(v) => updateField('pwdCategory', v)}
                        onBlur={() => handleBlur('pwdCategory')}
                      />
                      {renderErr('pwdCategory')}
                    </label>
                  )}
                </div>
              </div>
            )}

            {/* STEP 2: Address */}
            {step === 2 && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-[#3f5f63] sm:col-span-2">
                  House / Street / Village / Ward *
                  <input className={inputCls(Boolean(errors.addressLine))} value={form.addressLine} onChange={(e) => updateField('addressLine', e.target.value)} onBlur={() => handleBlur('addressLine')} placeholder="e.g. Plot 14, Unit-V, Bhubaneswar" />
                  {renderErr('addressLine')}
                </label>

                <label className="block text-xs font-semibold text-[#3f5f63]">
                  State / UT *
                  <SelectDropdown
                    searchable
                    searchPlaceholder="Search state…"
                    value={form.stateId}
                    placeholder="Select State / UT"
                    error={errors.stateId}
                    options={states.map((s) => ({
                      value: s.id,
                      label: s.name,
                      sublabel: s.nameOdia ?? undefined,
                    }))}
                    onChange={(v) => updateField('stateId', v)}
                    onBlur={() => handleBlur('stateId')}
                  />
                  {renderErr('stateId')}
                </label>

                <label className="block text-xs font-semibold text-[#3f5f63]">
                  District * {loadingGeo && <span className="text-[10px] text-[#0c7a72]">(Loading...)</span>}
                  <SelectDropdown
                    searchable
                    searchPlaceholder="Search district…"
                    value={form.districtId}
                    disabled={!form.stateId}
                    placeholder="Select District"
                    error={errors.districtId}
                    options={districts.map((d) => ({
                      value: d.id,
                      label: d.name,
                      sublabel: d.nameOdia ?? undefined,
                    }))}
                    onChange={(v) => updateField('districtId', v)}
                    onBlur={() => handleBlur('districtId')}
                  />
                  {renderErr('districtId')}
                </label>

                <label className="block text-xs font-semibold text-[#3f5f63]">
                  Block *
                  <SelectDropdown
                    searchable
                    searchPlaceholder="Search block…"
                    value={form.blockId}
                    disabled={!form.districtId}
                    placeholder="Select Block"
                    error={errors.blockId}
                    options={blocks.map((b) => ({
                      value: b.id,
                      label: b.name,
                    }))}
                    onChange={(v) => updateField('blockId', v)}
                    onBlur={() => handleBlur('blockId')}
                  />
                  {renderErr('blockId')}
                </label>

                <label className="block text-xs font-semibold text-[#3f5f63]">
                  PIN Code *
                  <input maxLength={6} className={inputCls(Boolean(errors.pinCode))} value={form.pinCode} onChange={(e) => updateField('pinCode', e.target.value.replace(/\D/g, ''))} onBlur={() => handleBlur('pinCode')} placeholder="6-digit PIN (e.g. 751001)" />
                  {renderErr('pinCode')}
                </label>
              </div>
            )}

            {/* STEP 3: Academics & Generic ID Verification */}
            {step === 3 && (
              <div className="space-y-6">
                {/* Part A: Academics */}
                <div className="rounded-xl border border-[#d7ebe5] bg-[#f6fbf9] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-semibold text-[#547376]">Applying Programme</div>
                    <div className="text-sm font-bold text-[#173f4a]">Class 10 — Secondary (SIOS Odisha)</div>
                  </div>
                  <span className="rounded-full bg-[#e7f6f1] px-3 py-1 text-[11px] font-bold text-[#0c7a72]">
                    BSE Odisha Equivalent
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block text-xs font-semibold text-[#3f5f63]">
                    Medium of Study *
                    <SelectDropdown
                      value={form.preferredMedium}
                      options={[
                        { value: 'or', label: 'Odia (ଓଡ଼ିଆ)' },
                        { value: 'en', label: 'English' },
                        { value: 'hi', label: 'Hindi (हिन्दी)' },
                      ]}
                      onChange={(v) => updateField('preferredMedium', v as FormState['preferredMedium'])}
                    />
                  </label>

                  <label className="block text-xs font-semibold text-[#3f5f63]">
                    Last Class Passed *
                    <SelectDropdown
                      value={form.lastQualification}
                      placeholder="Select last class passed"
                      error={errors.lastQualification}
                      options={[
                        { value: 'Class 4 Pass', label: 'Class 4 Pass (with Last School TC)' },
                        { value: 'Class 5–7', label: 'Class 5–7 Completed' },
                        { value: 'Class 8 Pass', label: 'Class 8 Pass' },
                        { value: 'Class 9 Discontinued', label: 'Class 9 Discontinued' },
                        { value: 'No Formal Schooling (Self/MLC Undertaking)', label: 'No Formal Schooling (Self / Local MLC Undertaking)' },
                      ]}
                      onChange={(v) => updateField('lastQualification', v)}
                      onBlur={() => handleBlur('lastQualification')}
                    />
                    {renderErr('lastQualification')}
                  </label>

                  <label className="block text-xs font-semibold text-[#3f5f63]">
                    Course / Grade *
                    <SelectDropdown
                      value={selectedGradeId}
                      placeholder="Select Course / Grade"
                      options={
                        catalogGrades.length > 0
                          ? catalogGrades.map((g) => ({ value: g.id, label: `${g.name} (${g.code})` }))
                          : [{ value: 'grade-10', label: 'Class X (G10)' }]
                      }
                      onChange={(v) => setSelectedGradeId(v)}
                    />
                  </label>

                  <label className="block text-xs font-semibold text-[#3f5f63]">
                    Preferred SIOS Study Centre (Optional)
                    <SelectDropdown
                      value={form.preferredSchoolId}
                      placeholder={
                        studyCentres.length > 0
                          ? 'Select nearest SIOS Study Centre'
                          : 'No active Study Centres available yet'
                      }
                      options={[
                        { value: '', label: 'Auto-assign nearest Study Centre' },
                        ...studyCentres
                          .slice()
                          .sort((a, b) => {
                            const aMatch = form.districtId && a.districtId === form.districtId ? 0 : 1
                            const bMatch = form.districtId && b.districtId === form.districtId ? 0 : 1
                            return aMatch - bMatch || a.name.localeCompare(b.name)
                          })
                          .map((c) => ({
                            value: c.id,
                            label: `${c.name} (${c.centreCode || c.udiseCode})`,
                          })),
                      ]}
                      onChange={(v) => updateField('preferredSchoolId', v)}
                    />
                  </label>

                  {(() => {
                    const chosenCentre = studyCentres.find((c) => c.id === form.preferredSchoolId)
                    const gradeObj = catalogGrades.find((g) => g.id === selectedGradeId)
                    const gradeSubjs = catalogSubjects.filter((s) => s.gradeIds.includes(selectedGradeId))
                    const centreSubjs =
                      chosenCentre?.offeredSubjectIds?.length
                        ? gradeSubjs.filter((s) => chosenCentre.offeredSubjectIds!.includes(s.id))
                        : gradeSubjs
                    if (centreSubjs.length === 0) return null
                    const comp = centreSubjs.filter((s) => s.subjectTypeCode === 'COMPULSORY')
                    const opt = centreSubjs.filter((s) => s.subjectTypeCode !== 'COMPULSORY')
                    return (
                      <div className="sm:col-span-2 rounded-xl border border-[#b7ded7] bg-[#f2faf8] p-3.5 text-xs">
                        <div className="flex items-start gap-2.5">
                          <Info size={16} className="mt-0.5 shrink-0 text-[#0c7a72]" />
                          <div className="min-w-0 space-y-2">
                            <div className="font-bold text-[#173f4a]">
                              {chosenCentre
                                ? `Subjects Available at ${chosenCentre.name} (${gradeObj?.name ?? 'Class X'})`
                                : `Subjects Available for ${gradeObj?.name ?? 'Class X'}`}
                            </div>
                            {comp.length > 0 && (
                              <div className="text-[#3f5f63]">
                                <span className="font-semibold text-[#0c7a72]">Compulsory:</span>{' '}
                                {comp.map((s) => `${s.name} (${s.code})`).join(', ')}
                              </div>
                            )}
                            {opt.length > 0 && (
                              <div className="text-[#3f5f63]">
                                <span className="font-semibold text-[#0c7a72]">Optional / Elective:</span>{' '}
                                {opt.map((s) => `${s.name} (${s.code})`).join(', ')}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })()}
                </div>

                {/* Part B: Generic Govt / Education IDs */}
                <div className="rounded-xl border border-[#e3efec] bg-[#fafdfc] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-xs font-bold text-[#173f4a]">Government or Education ID (Optional)</h2>
                      <p className="text-[11px] text-[#547376]">
                        Select any ID you have (Aadhaar, APAAR, PAN, Voter ID, UDISE, etc.). Stored with AES-256 encryption.
                      </p>
                    </div>
                    {idRows.length < 4 && idRows.length < visibleIdTypes.length && (
                      <button
                        type="button"
                        onClick={() => setIdRows((prev) => [...prev, { idType: '', idNumber: '' }])}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#cfe0dc] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#0c7a72] hover:bg-[#f0f9f6]"
                      >
                        <Plus size={13} /> Add another ID
                      </button>
                    )}
                  </div>

                  <div className="mt-3 space-y-4">
                    {idRows.map((row, idx) => {
                      const meta = row.idType ? ID_TYPE_META[row.idType] : null
                      const subCfg = row.idType ? getIdSubCfg(row.idType) : null
                      const effectiveMax = subCfg?.maxLength ?? meta?.maxLength ?? 30
                      const effectiveDigitsOnly = subCfg?.digitsOnly ?? meta?.digitsOnly ?? false
                      const selectedElsewhere = new Set(
                        idRows
                          .filter((_, i) => i !== idx)
                          .map((r) => r.idType)
                          .filter(Boolean),
                      )
                      const availableIdTypes = visibleIdTypes.filter((key) => !selectedElsewhere.has(key))
                      return (
                        <div key={idx} className="rounded-xl border border-[#e6f0ed] bg-white p-3.5">
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-start">
                            <label className="block text-xs font-semibold text-[#3f5f63] sm:col-span-5">
                              ID Type
                              <SelectDropdown
                                value={row.idType}
                                placeholder="Select ID type (optional)"
                                error={row.error && !row.idType ? row.error : undefined}
                                options={[
                                  { value: '', label: 'None / Clear' },
                                  ...availableIdTypes.map((key) => ({
                                    value: key,
                                    label: getIdSubCfg(key)?.label || ID_TYPE_META[key].label,
                                  })),
                                ]}
                                onChange={(v) => updateIdRow(idx, { idType: v as GenericIdType, fileError: undefined })}
                              />
                            </label>

                            <label className={`block text-xs font-semibold text-[#3f5f63] ${idRows.length > 1 ? 'sm:col-span-6' : 'sm:col-span-7'}`}>
                              ID Number {row.idType ? '*' : ''}
                              <input
                                className={inputCls(Boolean(row.error))}
                                disabled={!row.idType}
                                maxLength={effectiveMax}
                                value={row.idNumber}
                                placeholder={meta?.placeholder ?? 'Select ID type first'}
                                onChange={(e) => {
                                  let v = e.target.value
                                  if (effectiveDigitsOnly) v = v.replace(/\D/g, '')
                                  else if (meta?.uppercase) v = v.toUpperCase()
                                  updateIdRow(idx, { idNumber: v })
                                }}
                                onBlur={() => validateIdRow(idx)}
                              />
                              {row.error && <p className="mt-1 text-xs font-medium text-red-600">{row.error}</p>}
                            </label>

                            {idRows.length > 1 && (
                              <div className="sm:col-span-1 sm:pt-6">
                                <button
                                  type="button"
                                  onClick={() => setIdRows((prev) => prev.filter((_, i) => i !== idx))}
                                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#e3efec] bg-white text-[#7b9497] hover:border-red-200 hover:text-red-600"
                                  title="Remove ID"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            )}
                          </div>

                          <div className="mt-3">
                            <DocumentUploadField
                              label={meta ? `Upload ${meta.label} Scan *` : 'Upload ID Document'}
                              disabled={!row.idType}
                              error={row.fileError}
                              value={row.file}
                              onChange={(file) => updateIdRow(idx, { file, fileError: undefined })}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Part C: Eligibility Proof */}
                <div className="rounded-xl border border-[#e3efec] bg-[#fafdfc] p-4">
                  <h2 className="text-xs font-bold text-[#173f4a]">Prior Schooling / Eligibility Proof (Optional)</h2>
                  <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block text-xs font-semibold text-[#3f5f63]">
                      Proof Type
                      <SelectDropdown
                        value={form.eligibilityType}
                        placeholder="None / Submit later"
                        options={[
                          { value: '', label: 'None / Submit later' },
                          { value: 'LAST_SCHOOL_TC', label: 'Last School TC (Class 4+ Pass)' },
                          { value: 'MLC_UNDERTAKING', label: 'Undertaking from Local MLC' },
                          { value: 'PARENT_REQUEST', label: "Parents' Request Application" },
                        ]}
                        onChange={(v) => updateField('eligibilityType', v as FormState['eligibilityType'])}
                      />
                    </label>

                    {form.eligibilityType && (
                      <>
                        <label className="block text-xs font-semibold text-[#3f5f63]">
                          TC / Undertaking / Application Ref No. *
                          <input
                            maxLength={getCfg('eligibilityRef')?.maxLength ?? 30}
                            className={inputCls(Boolean(errors.eligibilityRef))}
                            value={form.eligibilityRef}
                            onChange={(e) => {
                              const digitsOnly = getCfg('eligibilityRef')?.digitsOnly ?? true
                              updateField('eligibilityRef', digitsOnly ? e.target.value.replace(/\D/g, '') : e.target.value)
                            }}
                            onBlur={() => handleBlur('eligibilityRef')}
                            placeholder={`Digits only (max ${getCfg('eligibilityRef')?.maxLength ?? 30} digits)`}
                          />
                          {renderErr('eligibilityRef')}
                        </label>
                        <div className="sm:col-span-2">
                          <DocumentUploadField
                            label="Upload TC / Undertaking / Request Letter *"
                            error={eligibilityFileError}
                            value={eligibilityFile}
                            onChange={(file) => {
                              setEligibilityFile(file)
                              setEligibilityFileError('')
                            }}
                          />
                        </div>
                      </>
                    )}

                    {form.eligibilityType === 'PARENT_REQUEST' && (
                      <>
                        <label className="block text-xs font-semibold text-[#3f5f63]">
                          Parent&apos;s Govt ID Type *
                          <SelectDropdown
                            value={form.parentIdType}
                            placeholder="Select Parent ID type"
                            options={[
                              { value: '', label: 'Select Parent ID type' },
                              { value: 'AADHAAR', label: 'Aadhaar' },
                              { value: 'PAN', label: 'PAN' },
                              { value: 'VOTER_ID', label: 'Voter ID (EPIC)' },
                              { value: 'DRIVING_LICENSE', label: 'Driving License' },
                            ]}
                            onChange={(v) => updateField('parentIdType', v as FormState['parentIdType'])}
                          />
                        </label>
                        <label className="block text-xs font-semibold text-[#3f5f63]">
                          Parent&apos;s Govt ID Number *
                          <input
                            className={inputCls(Boolean(errors.parentIdNumber))}
                            value={form.parentIdNumber}
                            disabled={!form.parentIdType}
                            maxLength={form.parentIdType ? ID_TYPE_META[form.parentIdType].maxLength : 20}
                            onChange={(e) => {
                              const meta = form.parentIdType ? ID_TYPE_META[form.parentIdType] : null
                              let v = e.target.value
                              if (meta?.digitsOnly) v = v.replace(/\D/g, '')
                              else v = v.toUpperCase()
                              updateField('parentIdNumber', v)
                            }}
                            onBlur={() => handleBlur('parentIdNumber')}
                            placeholder={form.parentIdType ? ID_TYPE_META[form.parentIdType].placeholder : 'Select Parent ID type first'}
                          />
                          {renderErr('parentIdNumber')}
                        </label>
                        <div className="sm:col-span-2">
                          <DocumentUploadField
                            label="Upload Parent's Govt ID Scan *"
                            disabled={!form.parentIdType}
                            error={parentIdFileError}
                            value={parentIdFile}
                            onChange={(file) => {
                              setParentIdFile(file)
                              setParentIdFileError('')
                            }}
                          />
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 4: Contact Details */}
            {step === 4 && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-[#3f5f63]">
                  Mobile Number (+91) *
                  <input type="tel" maxLength={10} className={inputCls(Boolean(errors.phone))} value={form.phone} onChange={(e) => updateField('phone', e.target.value.replace(/\D/g, ''))} onBlur={() => handleBlur('phone')} placeholder="10-digit mobile number" />
                  {renderErr('phone')}
                </label>

                <label className="block text-xs font-semibold text-[#3f5f63]">
                  Email Address *
                  <input type="email" className={inputCls(Boolean(errors.email))} value={form.email} onChange={(e) => updateField('email', e.target.value)} onBlur={() => handleBlur('email')} placeholder="student@example.com" />
                  {renderErr('email')}
                </label>

                <div className="sm:col-span-2 rounded-xl border border-[#e3efec] bg-[#f8fcfa] p-3.5 text-xs text-[#3f5f63]">
                  Your login password will be issued once your application is verified and approved by SIOS Odisha.
                </div>
              </div>
            )}

            {/* Custom Fields for active step */}
            {step >= 1 && step <= 4 && renderCustomFields(step)}

            {/* STEP 5: Review All Details, Consent & Submit */}
            {step === 5 && (() => {
              const reviewDocs: DossierDocumentItem[] = []
              if (studentPhoto?.fileKey || studentPhoto?.localPreviewUrl) {
                reviewDocs.push({
                  id: 'student-photo',
                  label: 'Student Photograph',
                  fileKey: studentPhoto.fileKey,
                  fileName: studentPhoto.fileName,
                  mimeType: studentPhoto.mimeType,
                  subLabel: 'Passport-size photograph',
                  localPreviewUrl: studentPhoto.localPreviewUrl,
                })
              }
              if (studentSignature?.fileKey || studentSignature?.localPreviewUrl) {
                reviewDocs.push({
                  id: 'student-signature',
                  label: 'Student Signature',
                  fileKey: studentSignature.fileKey,
                  fileName: studentSignature.fileName,
                  mimeType: studentSignature.mimeType,
                  subLabel: 'Admit Card / Hall Ticket signature',
                  localPreviewUrl: studentSignature.localPreviewUrl,
                })
              }
              if (casteCertificate?.fileKey || casteCertificate?.localPreviewUrl) {
                reviewDocs.push({
                  id: 'caste-cert',
                  label: 'Caste / Social Category Certificate',
                  fileKey: casteCertificate.fileKey,
                  fileName: casteCertificate.fileName,
                  mimeType: casteCertificate.mimeType,
                  subLabel: formatSocialCategory(form.socialCategory),
                  localPreviewUrl: casteCertificate.localPreviewUrl,
                })
              }
              enteredIds.forEach((r, idx) => {
                if (r.file?.fileKey || r.file?.localPreviewUrl) {
                  const meta = ID_TYPE_META[r.idType as Exclude<GenericIdType, ''>]
                  reviewDocs.push({
                    id: `govt-id-${idx}`,
                    label: meta?.label ?? 'Identity Document',
                    fileKey: r.file.fileKey,
                    fileName: r.file.fileName,
                    mimeType: r.file.mimeType,
                    subLabel: r.idNumber ? `ID: ${r.idNumber}` : null,
                    localPreviewUrl: r.file.localPreviewUrl,
                  })
                }
              })
              if (form.eligibilityType && (eligibilityFile?.fileKey || eligibilityFile?.localPreviewUrl)) {
                reviewDocs.push({
                  id: 'eligibility-proof',
                  label:
                    form.eligibilityType === 'LAST_SCHOOL_TC'
                      ? 'Last School TC'
                      : form.eligibilityType === 'MLC_UNDERTAKING'
                        ? 'MLC Undertaking'
                        : "Parents' Request Application",
                  fileKey: eligibilityFile.fileKey,
                  fileName: eligibilityFile.fileName,
                  mimeType: eligibilityFile.mimeType,
                  subLabel: form.eligibilityRef ? `Ref: ${form.eligibilityRef}` : null,
                  localPreviewUrl: eligibilityFile.localPreviewUrl,
                })
              }
              if (form.eligibilityType === 'PARENT_REQUEST' && (parentIdFile?.fileKey || parentIdFile?.localPreviewUrl)) {
                reviewDocs.push({
                  id: 'parent-id',
                  label: "Parent's Govt ID",
                  fileKey: parentIdFile.fileKey,
                  fileName: parentIdFile.fileName,
                  mimeType: parentIdFile.mimeType,
                  subLabel: form.parentIdType ? `${ID_TYPE_META[form.parentIdType]?.label ?? form.parentIdType} · ${form.parentIdNumber}` : null,
                  localPreviewUrl: parentIdFile.localPreviewUrl,
                })
              }
              customFieldsList.forEach((cf) => {
                const v = customValues[cf.key]
                if (cf.kind === 'upload' && v && typeof v === 'object' && (v.fileKey || v.localPreviewUrl)) {
                  reviewDocs.push({
                    id: `custom-${cf.key}`,
                    label: cf.label,
                    fileKey: v.fileKey,
                    fileName: v.fileName,
                    mimeType: v.mimeType,
                    localPreviewUrl: v.localPreviewUrl,
                  })
                }
              })

              const selectedCentre = studyCentres.find((c) => c.id === form.preferredSchoolId)

              return (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-[#e3efec] bg-[#fafdfc] p-4 space-y-1">
                    <div className="flex items-center justify-between font-bold text-[#0c7a72] mb-2">
                      <span>1. Personal &amp; Family</span>
                      <button type="button" onClick={() => setStep(1)} className="underline">Edit</button>
                    </div>
                    <p className="text-[#173f4a]"><strong>Full Name:</strong> {[form.firstName, form.middleName, form.lastName].filter(Boolean).join(' ')}</p>
                    <p className="text-[#547376]"><strong>Date of Birth:</strong> {form.dateOfBirth || '—'}</p>
                    <p className="text-[#547376]"><strong>Gender:</strong> {form.gender || '—'}</p>
                    <p className="text-[#547376]"><strong>Social Category:</strong> {formatSocialCategory(form.socialCategory)}</p>
                    <p className="text-[#547376]"><strong>Father&apos;s Name:</strong> {form.fatherName || '—'}</p>
                    <p className="text-[#547376]"><strong>Mother&apos;s Name:</strong> {form.motherName || '—'}</p>
                    <p className="text-[#547376]"><strong>Guardian&apos;s Name:</strong> {form.guardianName || '—'}</p>
                    <p className="text-[#547376]"><strong>Divyangjan (PwD):</strong> {form.isPwd ? `Yes (${form.pwdCategory || 'Yes'})` : 'No'}</p>
                  </div>

                  <div className="rounded-xl border border-[#e3efec] bg-[#fafdfc] p-4 space-y-1">
                    <div className="flex items-center justify-between font-bold text-[#0c7a72] mb-2">
                      <span>2. Address &amp; Contact</span>
                      <button type="button" onClick={() => setStep(2)} className="underline">Edit</button>
                    </div>
                    <p className="text-[#173f4a]"><strong>Address:</strong> {form.addressLine || '—'}</p>
                    <p className="text-[#547376]"><strong>Block / ULB:</strong> {blockName || '—'}</p>
                    <p className="text-[#547376]"><strong>District:</strong> {districtName || '—'}</p>
                    <p className="text-[#547376]"><strong>State / PIN:</strong> {stateName || '—'} — {form.pinCode || '—'}</p>
                    <div className="pt-2 mt-2 border-t border-[#e3efec] flex items-center justify-between font-bold text-[#0c7a72]">
                      <span>Contact</span>
                      <button type="button" onClick={() => setStep(4)} className="underline font-bold">Edit</button>
                    </div>
                    <p className="text-[#173f4a]"><strong>Mobile:</strong> +91 {form.phone || '—'}</p>
                    <p className="text-[#547376]"><strong>Email:</strong> {form.email || '—'}</p>
                  </div>

                  <div className="rounded-xl border border-[#e3efec] bg-[#fafdfc] p-4 space-y-1 sm:col-span-2">
                    <div className="flex items-center justify-between font-bold text-[#0c7a72] mb-2">
                      <span>3. Academics, Govt IDs &amp; Eligibility</span>
                      <button type="button" onClick={() => setStep(3)} className="underline">Edit</button>
                    </div>
                    <p className="text-[#173f4a]">
                      <strong>Programme / Grade:</strong>{' '}
                      {(() => {
                        const g = catalogGrades.find((gr) => gr.id === selectedGradeId)
                        const med = form.preferredMedium === 'or' ? 'Odia' : form.preferredMedium === 'hi' ? 'Hindi' : 'English'
                        return `${g ? `${g.name} (${g.code})` : 'Class X (G10)'} · ${med}`
                      })()}
                    </p>
                    <p className="text-[#547376]"><strong>Last Class Passed:</strong> {form.lastQualification || '—'}</p>
                    <p className="text-[#547376]">
                      <strong>Preferred Study Centre:</strong>{' '}
                      {selectedCentre
                        ? `${selectedCentre.name} (${selectedCentre.centreCode || selectedCentre.udiseCode})`
                        : 'Auto-assign nearest Study Centre'}
                    </p>
                    {enteredIds.length > 0 && (
                      <div className="pt-1 space-y-0.5 text-[#547376]">
                        <strong>Govt / Education IDs:</strong>
                        {enteredIds.map((r, i) => (
                          <div key={i}>
                            • {ID_TYPE_META[r.idType as Exclude<GenericIdType, ''>].label}: {r.idNumber || '—'}
                          </div>
                        ))}
                      </div>
                    )}
                    {form.eligibilityType && (
                      <p className="text-[#547376]">
                        <strong>Eligibility Proof:</strong>{' '}
                        {form.eligibilityType === 'LAST_SCHOOL_TC'
                          ? 'Last School TC (Class 4+ Pass)'
                          : form.eligibilityType === 'MLC_UNDERTAKING'
                            ? 'Undertaking from Local MLC'
                            : "Parents' Request Application"}{' '}
                        — Ref: {form.eligibilityRef || '—'}
                      </p>
                    )}
                    {form.eligibilityType === 'PARENT_REQUEST' && form.parentIdType && (
                      <p className="text-[#547376]">
                        <strong>Parent Govt ID:</strong>{' '}
                        {ID_TYPE_META[form.parentIdType]?.label ?? form.parentIdType} — {form.parentIdNumber || '—'}
                      </p>
                    )}
                    {customFieldsList.filter((cf) => cf.kind !== 'upload').length > 0 && (
                      <div className="pt-1 space-y-0.5 text-[#547376]">
                        <strong>Additional Details:</strong>
                        {customFieldsList
                          .filter((cf) => cf.kind !== 'upload')
                          .map((cf) => {
                            const v = customValues[cf.key]
                            const display = typeof v === 'string' && v ? v : '—'
                            return (
                              <div key={cf.key}>
                                • {cf.label}: {display}
                              </div>
                            )
                          })}
                      </div>
                    )}
                  </div>

                  {/* 4. Uploaded Documents with Preview */}
                  <div className="rounded-xl border border-[#e3efec] bg-[#fafdfc] p-4 space-y-2.5 sm:col-span-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#0c7a72]">
                        4. Uploaded Documents ({reviewDocs.length})
                      </span>
                      <span className="text-[11px] text-[#547376]">Click View to preview any document</span>
                    </div>
                    {reviewDocs.length > 0 ? (
                      <DocumentCardList documents={reviewDocs} onPreview={setPreviewDoc} />
                    ) : (
                      <p className="text-[#547376]">No documents uploaded.</p>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-[#d7ebe5] bg-[#f6fbf9] p-4">
                  <label className="flex items-start gap-2.5 text-xs text-[#173f4a]">
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={form.dpdpConsent}
                      onChange={(e) => updateField('dpdpConsent', e.target.checked)}
                    />
                    <span>
                      <strong className="inline-flex items-center gap-1 text-[#0c7a72]">
                        <ShieldCheck size={14} /> DPDP Act, 2023 Consent:
                      </strong>{' '}
                      I (or my parent/guardian) declare that all details above are true and consent to the Directorate of SIOS, Odisha securely processing my personal &amp; identity details for enrolment, USID generation, and learning services.
                    </span>
                  </label>
                  {renderErr('dpdpConsent')}
                </div>
              </div>
              )
            })()}

            {/* Navigation Footer */}
            <div className="mt-8 flex items-center justify-between border-t border-[#ebf2ef] pt-5">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.max(1, s - 1))}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#d3e2de] bg-white px-4 py-2.5 text-xs font-semibold text-[#3f5f63] hover:bg-[#f6fbf9]"
                >
                  <ArrowLeft size={14} /> {t(language, 'reg.prev')}
                </button>
              ) : (
                <div />
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                {embedded && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleSaveDraft()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#0c7a72]/40 bg-[#f2faf8] px-4 py-2.5 text-xs font-semibold text-[#0c7a72] hover:bg-[#e4f4f0] disabled:opacity-50"
                  >
                    {submitting ? 'Saving…' : 'Save as Draft'}
                  </button>
                )}
                {step < 5 ? (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0c7a72] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#09615b]"
                  >
                    {t(language, 'reg.next')} <ArrowRight size={14} />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0c7a72] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#09615b] disabled:opacity-50"
                  >
                    {submitting ? 'Submitting…' : t(language, 'reg.submitUsid')} <ArrowRight size={14} />
                  </button>
                )}
              </div>
            </div>
          </form>
        )}
      </main>
      <SecureDocumentModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />
    </div>
  )
}

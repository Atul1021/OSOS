export type RegistrationFieldKind = 'text' | 'digits' | 'date' | 'select' | 'upload' | 'consent'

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
  kind: RegistrationFieldKind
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

export const DEFAULT_STUDENT_REGISTRATION_FIELDS: RegistrationFieldConfig[] = [
  // Step 1: Personal & Family
  {
    key: 'firstName',
    step: 1,
    label: 'First Name',
    kind: 'text',
    visible: true,
    required: true,
    lockedVisible: true,
    lockedRequired: true,
    minLength: 2,
    maxLength: 50,
    lettersOnly: true,
    errorMessage: 'Enter a valid first name (letters & spaces, min 2 chars).',
  },
  {
    key: 'middleName',
    step: 1,
    label: 'Middle Name',
    kind: 'text',
    visible: true,
    required: false,
    minLength: 0,
    maxLength: 50,
    lettersOnly: true,
    errorMessage: 'Middle name must contain letters & spaces only.',
  },
  {
    key: 'lastName',
    step: 1,
    label: 'Last Name',
    kind: 'text',
    visible: true,
    required: true,
    lockedVisible: true,
    lockedRequired: true,
    minLength: 1,
    maxLength: 50,
    lettersOnly: true,
    errorMessage: 'Enter a valid last name (letters & spaces only).',
  },
  {
    key: 'dateOfBirth',
    step: 1,
    label: 'Date of Birth',
    kind: 'date',
    visible: true,
    required: true,
    minAge: null,
    noFutureDate: true,
    errorMessage: 'Enter a valid date of birth (not in the future).',
  },
  {
    key: 'gender',
    step: 1,
    label: 'Gender',
    kind: 'select',
    visible: true,
    required: true,
    options: [
      { value: 'Male', label: 'Male' },
      { value: 'Female', label: 'Female' },
      { value: 'Other', label: 'Other' },
    ],
    errorMessage: 'Please select your gender.',
  },
  {
    key: 'socialCategory',
    step: 1,
    label: 'Social Category',
    kind: 'select',
    visible: true,
    required: true,
    options: [
      { value: 'GENERAL', label: 'General', requiresCertificate: false },
      { value: 'SC', label: 'SC', requiresCertificate: true },
      { value: 'ST', label: 'ST', requiresCertificate: true },
      { value: 'OBC_SEBC', label: 'OBC / SEBC', requiresCertificate: true },
    ],
    errorMessage: 'Please select your social category.',
  },
  {
    key: 'casteCertificate',
    step: 1,
    label: 'Caste / Social Category Certificate',
    kind: 'upload',
    visible: true,
    required: true,
    conditionalNote: 'Shown & required for Social Categories marked "Requires Certificate"',
    uploadMode: 'document',
    maxSizeMb: 5,
    blockDoubleExt: true,
    errorMessage: 'Caste / Social Category certificate is required for the selected category.',
  },
  {
    key: 'fatherName',
    step: 1,
    label: "Father's Name",
    kind: 'text',
    visible: true,
    required: true,
    minLength: 2,
    maxLength: 100,
    lettersOnly: true,
    errorMessage: "Enter a valid father's name.",
  },
  {
    key: 'motherName',
    step: 1,
    label: "Mother's Name",
    kind: 'text',
    visible: true,
    required: true,
    minLength: 2,
    maxLength: 100,
    lettersOnly: true,
    errorMessage: "Enter a valid mother's name.",
  },
  {
    key: 'guardianName',
    step: 1,
    label: "Guardian's Name",
    kind: 'text',
    visible: true,
    required: false,
    minLength: 2,
    maxLength: 100,
    lettersOnly: true,
    errorMessage: 'Enter a valid guardian name.',
  },
  {
    key: 'studentPhoto',
    step: 1,
    label: 'Student Photograph',
    kind: 'upload',
    visible: true,
    required: true,
    uploadMode: 'image',
    maxSizeMb: 5,
    blockDoubleExt: true,
    errorMessage: 'Student photograph is required.',
  },
  {
    key: 'studentSignature',
    step: 1,
    label: 'Student Signature',
    kind: 'upload',
    visible: true,
    required: false,
    uploadMode: 'image',
    maxSizeMb: 5,
    blockDoubleExt: true,
    errorMessage: 'Only JPG, JPEG, PNG, or WebP images are allowed.',
  },
  {
    key: 'isPwd',
    step: 1,
    label: 'Person with Disability (Divyangjan / PwD)',
    kind: 'select',
    visible: true,
    required: false,
    options: [
      { value: 'Visual Impairment', label: 'Visual Impairment' },
      { value: 'Hearing Impairment', label: 'Hearing Impairment' },
      { value: 'Locomotor Disability', label: 'Locomotor Disability' },
      { value: 'Learning / Intellectual', label: 'Learning / Intellectual' },
      { value: 'Other', label: 'Other' },
    ],
    errorMessage: 'Please select disability category.',
  },

  // Step 2: Address
  {
    key: 'addressLine',
    step: 2,
    label: 'House / Street / Village / Ward',
    kind: 'text',
    visible: true,
    required: true,
    minLength: 5,
    maxLength: 200,
    errorMessage: 'Enter your house, street, village, or ward address (min 5 chars).',
  },
  {
    key: 'stateId',
    step: 2,
    label: 'State / UT',
    kind: 'select',
    visible: true,
    required: true,
    errorMessage: 'Please select your State / UT.',
  },
  {
    key: 'districtId',
    step: 2,
    label: 'District',
    kind: 'select',
    visible: true,
    required: true,
    errorMessage: 'Please select your District.',
  },
  {
    key: 'blockId',
    step: 2,
    label: 'Block',
    kind: 'select',
    visible: true,
    required: true,
    errorMessage: 'Please select your Block.',
  },
  {
    key: 'pinCode',
    step: 2,
    label: 'PIN Code',
    kind: 'digits',
    visible: true,
    required: true,
    minLength: 6,
    maxLength: 6,
    digitsOnly: true,
    errorMessage: 'Enter a valid 6-digit PIN code.',
  },

  // Step 3: Academics, Govt IDs & Eligibility
  {
    key: 'subjects',
    step: 3,
    label: 'Course / Grade & Subject Selection',
    kind: 'select',
    visible: true,
    required: true,
    minLength: 1,
    maxLength: 2,
    conditionalNote: 'Compulsory subjects are auto-included; Min/Max sets Optional & Elective count.',
    errorMessage: 'Please select between 1 and 2 Optional / Elective subject(s).',
  },
  {
    key: 'preferredMedium',
    step: 3,
    label: 'Medium of Study',
    kind: 'select',
    visible: true,
    required: true,
    options: [
      { value: 'or', label: 'Odia (ଓଡ଼ିଆ)' },
      { value: 'en', label: 'English' },
      { value: 'hi', label: 'Hindi (हिन्दी)' },
    ],
    errorMessage: 'Please select your medium of study.',
  },
  {
    key: 'lastQualification',
    step: 3,
    label: 'Last Class Passed',
    kind: 'select',
    visible: true,
    required: true,
    options: [
      { value: 'Class 4 Pass', label: 'Class 4 Pass (with Last School TC)' },
      { value: 'Class 5–7', label: 'Class 5–7 Completed' },
      { value: 'Class 8 Pass', label: 'Class 8 Pass' },
      { value: 'Class 9 Discontinued', label: 'Class 9 Discontinued' },
      { value: 'No Formal Schooling (Self/MLC Undertaking)', label: 'No Formal Schooling (Self / Local MLC Undertaking)' },
    ],
    errorMessage: 'Please select your last class passed.',
  },
  {
    key: 'govtIds',
    step: 3,
    label: 'Government / Education IDs',
    kind: 'upload',
    visible: true,
    required: false,
    uploadMode: 'document',
    maxSizeMb: 5,
    blockDoubleExt: true,
    subFields: [
      {
        key: 'AADHAAR',
        label: 'Aadhaar Number',
        visible: true,
        uniqueCheck: true,
        minLength: 12,
        maxLength: 12,
        digitsOnly: true,
        errorMessage: 'Aadhaar must be 12 digits and cannot start with 0 or 1.',
      },
      {
        key: 'APAAR',
        label: 'APAAR ID',
        visible: true,
        uniqueCheck: true,
        minLength: 12,
        maxLength: 12,
        digitsOnly: true,
        errorMessage: 'APAAR ID must be exactly 12 digits.',
      },
      {
        key: 'UDISE_PEN',
        label: 'UDISE PEN / Student ID',
        visible: true,
        uniqueCheck: true,
        minLength: 11,
        maxLength: 11,
        digitsOnly: true,
        errorMessage: 'UDISE PEN / Student ID must be exactly 11 digits.',
      },
      {
        key: 'PAN',
        label: 'PAN Number',
        visible: true,
        uniqueCheck: true,
        minLength: 10,
        maxLength: 10,
        digitsOnly: false,
        errorMessage: 'PAN must follow format ABCDE1234F.',
      },
      {
        key: 'VOTER_ID',
        label: 'Voter ID (EPIC)',
        visible: true,
        uniqueCheck: true,
        minLength: 10,
        maxLength: 10,
        digitsOnly: false,
        errorMessage: 'Voter ID (EPIC) must be 3 letters followed by 7 digits (e.g. ABC1234567).',
      },
      {
        key: 'DRIVING_LICENSE',
        label: 'Driving License',
        visible: true,
        uniqueCheck: true,
        minLength: 15,
        maxLength: 16,
        digitsOnly: false,
        errorMessage: 'Driving License must follow state RTO format (e.g. OD0220190012345).',
      },
      {
        key: 'STATE_REGISTRY',
        label: 'State Student Registry ID',
        visible: true,
        uniqueCheck: true,
        minLength: 6,
        maxLength: 30,
        digitsOnly: false,
        errorMessage: 'State Registry ID must be 6–30 alphanumeric characters.',
      },
    ],
    errorMessage: 'Enter a valid ID number matching the official format.',
  },
  {
    key: 'eligibilityType',
    step: 3,
    label: 'Eligibility Proof Type',
    kind: 'select',
    visible: true,
    required: false,
    options: [
      { value: 'LAST_SCHOOL_TC', label: 'Last School TC (Class 4+ Pass)' },
      { value: 'MLC_UNDERTAKING', label: 'Undertaking from Local MLC' },
      { value: 'PARENT_REQUEST', label: "Parents' Request Application" },
    ],
    errorMessage: 'Please select an eligibility proof type.',
  },
  {
    key: 'eligibilityRef',
    step: 3,
    label: 'TC / Undertaking / Application Ref No.',
    kind: 'digits',
    visible: true,
    required: true,
    conditionalNote: 'Required when an Eligibility Proof Type is selected',
    minLength: 3,
    maxLength: 30,
    digitsOnly: true,
    errorMessage: 'Reference number must be digits only (3–30 digits).',
  },
  {
    key: 'eligibilityFile',
    step: 3,
    label: 'Upload TC / Undertaking / Request Letter',
    kind: 'upload',
    visible: true,
    required: false,
    uploadMode: 'document',
    maxSizeMb: 5,
    blockDoubleExt: true,
    errorMessage: 'Only PDF, JPG, PNG, or WebP files are allowed.',
  },
  {
    key: 'parentGovtId',
    step: 3,
    label: "Parent's Govt ID Number & Scan",
    kind: 'upload',
    visible: true,
    required: true,
    conditionalNote: "Shown when Parents' Request Application is selected",
    uploadMode: 'document',
    maxSizeMb: 5,
    blockDoubleExt: true,
    errorMessage: "Enter a valid Parent's Govt ID number.",
  },

  // Step 4: Contact Details
  {
    key: 'phone',
    step: 4,
    label: 'Mobile Number (+91)',
    kind: 'digits',
    visible: true,
    required: true,
    lockedVisible: true,
    lockedRequired: true,
    uniqueCheck: true,
    minLength: 10,
    maxLength: 10,
    digitsOnly: true,
    errorMessage: 'Enter a valid 10-digit Indian mobile number starting with 6–9.',
  },
  {
    key: 'email',
    step: 4,
    label: 'Email Address',
    kind: 'text',
    visible: true,
    required: true,
    lockedVisible: true,
    lockedRequired: true,
    uniqueCheck: true,
    minLength: 5,
    maxLength: 254,
    errorMessage: 'Enter a valid email address.',
  },

  // Step 5: Review & DPDP Consent
  {
    key: 'dpdpConsent',
    step: 5,
    label: 'DPDP Act, 2023 Consent',
    kind: 'consent',
    visible: true,
    required: true,
    lockedVisible: true,
    lockedRequired: true,
    errorMessage: 'You must accept the DPDP Act, 2023 consent to register.',
  },
]

export function mergeRegistrationFields(saved: unknown): RegistrationFieldConfig[] {
  if (!Array.isArray(saved)) return DEFAULT_STUDENT_REGISTRATION_FIELDS
  const defaultKeys = new Set(DEFAULT_STUDENT_REGISTRATION_FIELDS.map((d) => d.key))
  const savedMap = new Map<string, Partial<RegistrationFieldConfig>>()
  const customFields: RegistrationFieldConfig[] = []
  for (const item of saved) {
    if (item && typeof item === 'object' && typeof (item as { key?: unknown }).key === 'string') {
      const typed = item as RegistrationFieldConfig
      savedMap.set(typed.key, typed)
      if (typed.isCustom && !defaultKeys.has(typed.key)) {
        customFields.push(typed)
      }
    }
  }
  const mergedDefaults = DEFAULT_STUDENT_REGISTRATION_FIELDS.map((def) => {
    const override = savedMap.get(def.key)
    if (!override) return def
    let mergedSubFields = def.subFields
    if (def.subFields && Array.isArray(override.subFields)) {
      const subMap = new Map(override.subFields.map((s) => [s.key, s]))
      mergedSubFields = def.subFields.map((dSub) => ({ required: false, ...dSub, ...(subMap.get(dSub.key) ?? {}) }))
    }
    return {
      ...def,
      ...override,
      visible: def.lockedVisible ? true : (override.visible ?? def.visible),
      required: def.lockedRequired ? true : (override.required ?? def.required),
      options: Array.isArray(override.options) && override.options.length > 0 ? override.options : def.options,
      subFields: mergedSubFields,
    }
  })
  return [...mergedDefaults, ...customFields]
}

export const DEFAULT_CENTRE_REGISTRATION_FIELDS: RegistrationFieldConfig[] = [
  // Step 1: Centre & Institution Identity
  {
    key: 'name',
    step: 1,
    label: 'Centre / School Name',
    kind: 'text',
    visible: true,
    required: true,
    lockedVisible: true,
    lockedRequired: true,
    minLength: 3,
    maxLength: 150,
    errorMessage: 'Centre / School Name must be between 3 and 150 characters.',
  },
  {
    key: 'udiseCode',
    step: 1,
    label: 'UDISE+ Code',
    kind: 'digits',
    visible: true,
    required: true,
    lockedVisible: true,
    lockedRequired: true,
    uniqueCheck: true,
    minLength: 11,
    maxLength: 11,
    digitsOnly: true,
    errorMessage: 'UDISE+ Code must be exactly 11 digits.',
  },
  {
    key: 'bseCode',
    step: 1,
    label: 'BSE Odisha School Code',
    kind: 'text',
    visible: true,
    required: false,
    minLength: 4,
    maxLength: 12,
    errorMessage: 'BSE Code must be 4–12 uppercase letters, digits, or hyphens.',
  },
  {
    key: 'categoryId',
    step: 1,
    label: 'School Category',
    kind: 'select',
    visible: true,
    required: true,
    options: [
      { value: 'scat-govt', label: 'Government High School' },
      { value: 'scat-sios', label: 'SIOS Open Schooling Study Centre' },
    ],
    errorMessage: 'Please select school category.',
  },
  {
    key: 'managementType',
    step: 1,
    label: 'Management Type',
    kind: 'select',
    visible: true,
    required: true,
    options: [
      { value: 'STATE_GOVT', label: 'State Government' },
      { value: 'SSD_TRIBAL', label: 'Tribal Welfare (SSD)' },
      { value: 'GOVT_AIDED', label: 'Government Aided' },
      { value: 'PRIVATE_UNAIDED', label: 'Private Recognised' },
    ],
    errorMessage: 'Please select management type.',
  },
  {
    key: 'affiliationDoc',
    step: 1,
    label: 'Affiliation / Recognition Certificate',
    kind: 'upload',
    visible: true,
    required: true,
    uploadMode: 'document',
    maxSizeMb: 5,
    blockDoubleExt: true,
    errorMessage: 'Please upload Affiliation / Recognition Certificate.',
  },
  // Step 2: Location & Address
  {
    key: 'addressLine',
    step: 2,
    label: 'Campus / Street / Village / Ward',
    kind: 'text',
    visible: true,
    required: true,
    minLength: 5,
    maxLength: 200,
    errorMessage: 'Campus address must be 5–200 characters.',
  },
  {
    key: 'pinCode',
    step: 2,
    label: 'PIN Code',
    kind: 'digits',
    visible: true,
    required: true,
    minLength: 6,
    maxLength: 6,
    digitsOnly: true,
    errorMessage: 'PIN Code must be exactly 6 digits.',
  },
  // Step 3: Head & Coordinator
  {
    key: 'principalName',
    step: 3,
    label: 'Principal / Headmaster Name',
    kind: 'text',
    visible: true,
    required: true,
    minLength: 2,
    maxLength: 100,
    lettersOnly: true,
    errorMessage: 'Principal name must be 2–100 letters & spaces.',
  },
  {
    key: 'principalPhone',
    step: 3,
    label: 'Principal Mobile Number',
    kind: 'digits',
    visible: true,
    required: true,
    uniqueCheck: true,
    minLength: 10,
    maxLength: 10,
    digitsOnly: true,
    errorMessage: 'Mobile number must be 10 digits starting with 6–9.',
  },
  {
    key: 'principalEmail',
    step: 3,
    label: 'Official Email Address',
    kind: 'text',
    visible: true,
    required: true,
    uniqueCheck: true,
    errorMessage: 'Please enter a valid official email address.',
  },
  {
    key: 'buildingPhoto',
    step: 4,
    label: 'Centre Building / Classroom Photo',
    kind: 'upload',
    visible: true,
    required: true,
    uploadMode: 'image',
    maxSizeMb: 5,
    blockDoubleExt: true,
    errorMessage: 'Please upload a photo of the Study Centre building/classroom.',
  },
]

export function mergeCentreRegistrationFields(saved: unknown): RegistrationFieldConfig[] {
  if (!Array.isArray(saved) || saved.length === 0) return DEFAULT_CENTRE_REGISTRATION_FIELDS
  const defaultKeys = new Set(DEFAULT_CENTRE_REGISTRATION_FIELDS.map((d) => d.key))
  const savedMap = new Map<string, Partial<RegistrationFieldConfig>>()
  const customFields: RegistrationFieldConfig[] = []
  for (const item of saved) {
    if (item && typeof item === 'object' && typeof (item as { key?: unknown }).key === 'string') {
      const typed = item as RegistrationFieldConfig
      savedMap.set(typed.key, typed)
      if (typed.isCustom && !defaultKeys.has(typed.key)) {
        customFields.push(typed)
      }
    }
  }
  const merged = DEFAULT_CENTRE_REGISTRATION_FIELDS.map((def) => {
    const override = savedMap.get(def.key)
    if (!override) return def
    return {
      ...def,
      ...override,
      visible: def.lockedVisible ? true : (override.visible ?? def.visible),
      required: def.lockedRequired ? true : (override.required ?? def.required),
    }
  })
  return [...merged, ...customFields]
}

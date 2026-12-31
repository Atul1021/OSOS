import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto'
import type { Prisma } from '@prisma/client'
import { hash, verify } from 'argon2'
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import multer from 'multer'
import { z } from 'zod'
import { CODE_TO_ROLE, ROLE_TO_CODE } from '../config/rbacCatalog.js'
import { mergeRegistrationFields } from '../config/registrationDefaults.js'
import { signAccessToken } from '../lib/jwt.js'
import { putObject } from '../lib/objectStorage.js'
import { decryptPii, decryptPiiWithAudit, encryptPii, hashPii, maskPii } from '../lib/piiCrypto.js'
import { prisma } from '../lib/prisma.js'
import { extractClientSessionMeta } from '../lib/sessionMeta.js'
import { applyUserPermissionOverrides, recordAuditEvent, requireAuth, requirePermission, resolveSessionAuth } from '../middleware/rbac.js'
import { getSmsConfig, maskMobile, sendTransactionalSms } from '../services/smsService.js'

export const authRouter = Router()

const loginOtpChallenges = new Map<string, { userId: string; code: string; expiresAt: number }>()

const SESSION_COOKIE = 'sios_session'
const SESSION_DAYS = Number(process.env.JWT_REFRESH_EXPIRES_DAYS ?? 7)
const SESSION_MS = SESSION_DAYS * 24 * 60 * 60 * 1000
const MAX_FAILED_ATTEMPTS = 5
const LOCKOUT_MS = 15 * 60 * 1000
const PASSWORD_MAX_AGE_DAYS = 90
const PASSWORD_HISTORY_LIMIT = 5
const DEFAULT_ORG_ID = 'sios-odisha-default-org'

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

function isStrongPassword(pw: string): boolean {
  return (
    pw.length >= 8 &&
    /[A-Z]/.test(pw) &&
    /[a-z]/.test(pw) &&
    /[0-9]/.test(pw) &&
    /[^A-Za-z0-9]/.test(pw)
  )
}

const passwordPolicyMessage =
  'Password must be at least 8 characters and include uppercase, lowercase, number, and special character.'

const ALLOWED_DOC_MIMES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const ALLOWED_DOC_EXTS = new Set(['pdf', 'jpg', 'jpeg', 'png', 'webp'])
const ALLOWED_IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp'])

function hasDoubleExtension(filename: string): boolean {
  const base = filename.trim().split(/[/\\]/).pop() ?? ''
  const parts = base.split('.')
  return parts.length > 2
}

const docUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
})

const identityDocSchema = z.object({
  docCategory: z.enum(['GOVT_ID', 'EDU_REGISTRY_ID', 'ELIGIBILITY_PROOF', 'PARENT_GOVT_ID']),
  docType: z.enum([
    'AADHAAR',
    'PAN',
    'VOTER_ID',
    'DRIVING_LICENSE',
    'APAAR',
    'UDISE_PEN',
    'STATE_REGISTRY',
    'LAST_SCHOOL_TC',
    'MLC_UNDERTAKING',
    'PARENT_REQUEST',
    'CASTE_CERTIFICATE',
    'STUDENT_SIGNATURE',
  ]),
  idNumber: z.string().trim().max(50).optional().default(''),
  fileKey: z.string().trim().max(300).optional(),
  fileName: z.string().trim().max(200).optional(),
  mimeType: z.string().trim().max(100).optional(),
  fileSize: z.number().int().positive().max(5 * 1024 * 1024).optional(),
}).superRefine((doc, ctx) => {
  const val = doc.idNumber.trim().toUpperCase()
  if (!val && !doc.fileKey) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Provide either an ID number or an uploaded document.' })
    return
  }
  if (!val) return
  if (doc.docType === 'AADHAAR' && !/^[2-9][0-9]{11}$/.test(val)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Aadhaar must be 12 digits and cannot start with 0 or 1.' })
  } else if (doc.docType === 'PAN' && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(val)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'PAN must follow format ABCDE1234F.' })
  } else if (doc.docType === 'VOTER_ID' && !/^[A-Z]{3}[0-9]{7}$/.test(val)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Voter ID (EPIC) must be 3 letters followed by 7 digits.' })
  } else if (doc.docType === 'DRIVING_LICENSE' && !/^[A-Z]{2}[0-9]{2}[0-9A-Z]{11,12}$/.test(val)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Driving License must follow standard state RTO format (e.g. OD0220190012345).' })
  } else if (doc.docType === 'APAAR' && !/^[0-9]{12}$/.test(val)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'APAAR ID must be exactly 12 digits.' })
  } else if (doc.docType === 'UDISE_PEN' && !/^[0-9]{11}$/.test(val)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'UDISE PEN / Student ID must be exactly 11 digits.' })
  } else if (doc.docType === 'STATE_REGISTRY' && !/^[A-Z0-9-]{6,30}$/.test(val)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'State Registry ID must be 6–30 alphanumeric characters.' })
  } else if (
    (doc.docType === 'LAST_SCHOOL_TC' || doc.docType === 'MLC_UNDERTAKING' || doc.docType === 'PARENT_REQUEST') &&
    !/^[0-9]{3,30}$/.test(val)
  ) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Reference number must be 3–30 digits only.' })
  }
})

const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.').max(254),
  password: z.string().min(8, passwordPolicyMessage).max(128).refine(isStrongPassword, passwordPolicyMessage).optional(),
  firstName: z.string().trim().min(2, 'First name must be at least 2 characters.').max(80),
  middleName: z.string().trim().max(80).optional(),
  lastName: z.string().trim().min(1, 'Last name is required.').max(80),
  phone: z
    .string()
    .trim()
    .regex(/^(\+91[\s-]?)?[6-9][0-9]{9}$/, 'Enter a valid 10-digit Indian mobile number.')
    .optional(),
  roleId: z.string().trim().default('student'),
  dateOfBirth: z.string().trim().optional(),
  gender: z.string().trim().max(60).optional(),
  socialCategory: z.string().trim().max(60).optional(),
  isPwd: z.boolean().optional(),
  pwdCategory: z.string().trim().max(80).optional(),
  fatherName: z.string().trim().max(100).optional(),
  motherName: z.string().trim().max(100).optional(),
  guardianName: z.string().trim().max(100).optional(),
  addressLine: z.string().trim().max(200).optional(),
  stateId: z.string().trim().optional(),
  districtId: z.string().trim().optional(),
  blockId: z.string().trim().optional(),
  pinCode: z
    .string()
    .trim()
    .regex(/^[1-9][0-9]{5}$/, 'PIN code must be 6 digits.')
    .optional(),
  courseLevel: z.enum(['SECONDARY_X', 'PREPARATORY']).optional(),
  gradeId: z.string().trim().max(80).optional(),
  subjectIds: z.array(z.string().min(1)).max(30).optional(),
  lastQualification: z.string().trim().max(80).optional(),
  preferredMedium: z.enum(['or', 'en', 'hi']).optional(),
  preferredSchoolId: z.string().trim().max(80).optional(),
  photoFileKey: z.string().trim().max(300).optional(),
  dpdpConsent: z.boolean().optional(),
  identityDocuments: z.array(identityDocSchema).max(10).optional(),
  customFields: z.record(z.string(), z.unknown()).optional(),
})

function zodFieldErrors(issues: z.ZodIssue[]): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const issue of issues) {
    const key = issue.path.join('.') || 'form'
    if (!errors[key]) errors[key] = issue.message
  }
  return errors
}

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(128),
})

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8).max(128).refine(isStrongPassword, passwordPolicyMessage),
})

function isPasswordExpired(passwordChangedAt: Date): boolean {
  const ageMs = Date.now() - passwordChangedAt.getTime()
  return ageMs > PASSWORD_MAX_AGE_DAYS * 24 * 60 * 60 * 1000
}

async function createSessionCookie(
  userId: string,
  req: { secure?: boolean; headers: Record<string, unknown>; ip?: string },
  res: { cookie: Function },
  opts?: { roleCode?: string; organizationId?: string; authMethod?: string },
): Promise<string> {
  const token = randomBytes(32).toString('base64url')
  const familyId = randomUUID()
  const meta = extractClientSessionMeta(req)

  await prisma.refreshSession.create({
    data: {
      userId,
      familyId,
      tokenHash: hashToken(token),
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
      deviceType: meta.deviceType,
      osName: meta.osName,
      browserName: meta.browserName,
      lastActivityAt: new Date(),
      expiresAt: new Date(Date.now() + SESSION_MS),
      createdBy: userId,
    },
  })

  await prisma.userLoginHistory
    .create({
      data: {
        userId,
        organizationId: opts?.organizationId ?? DEFAULT_ORG_ID,
        sessionFamilyId: familyId,
        roleCode: opts?.roleCode ?? null,
        loginStatus: 'SUCCESS',
        authMethod: opts?.authMethod ?? 'PASSWORD',
        ipAddress: meta.ipAddress,
        forwardedFor: meta.forwardedFor,
        userAgent: meta.userAgent,
        deviceType: meta.deviceType,
        osName: meta.osName,
        osVersion: meta.osVersion,
        browserName: meta.browserName,
        browserVersion: meta.browserVersion,
        deviceFingerprint: meta.deviceFingerprint,
        isActive: true,
        createdBy: userId,
        updatedBy: userId,
      },
    })
    .catch(() => null)

  res.cookie(SESSION_COOKIE, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: Boolean(req.secure || process.env.NODE_ENV === 'production'),
    maxAge: SESSION_MS,
  })
  return familyId
}

async function resolveUserRole(userId: string): Promise<string> {
  const assignment = await prisma.userRoleAssignment.findFirst({
    where: { userId, status: 'ACTIVE' },
    include: { role: true },
    orderBy: { createdAt: 'desc' },
  })
  if (!assignment) return 'student'
  return CODE_TO_ROLE[assignment.role.code] ?? 'student'
}

function serializeUser(
  user: {
    id: string
    email: string
    status: string
    mustChangePassword: boolean
    passwordChangedAt: Date
    profile?: { displayName: string; phoneEncrypted: string | null; phone: string | null; language: string } | null
  },
  roleId: string,
) {
  let phoneMasked: string | null = null
  const enc = user.profile?.phoneEncrypted
  if (enc) {
    try {
      phoneMasked = maskPii(decryptPii(enc))
    } catch {
      phoneMasked = '****'
    }
  } else if (user.profile?.phone) {
    phoneMasked = maskPii(user.profile.phone)
  }

  return {
    id: user.id,
    email: user.email,
    status: user.status,
    roleId,
    displayName: user.profile?.displayName ?? user.email.split('@')[0],
    language: user.profile?.language ?? 'en',
    phoneMasked,
    mustChangePassword: user.mustChangePassword || isPasswordExpired(user.passwordChangedAt),
    passwordExpired: isPasswordExpired(user.passwordChangedAt),
  }
}

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { ok: false, error: 'Too many authentication attempts. Please try again later.' },
})

authRouter.post('/register', authLimiter, async (req, res) => {
  const parsed = registerSchema.safeParse(req.body)
  if (!parsed.success) {
    const fieldErrors = zodFieldErrors(parsed.error.issues)
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid registration data',
      fieldErrors,
    })
    return
  }

  const data = parsed.data
  const roleMeta = ROLE_TO_CODE[data.roleId] ?? ROLE_TO_CODE.student
  if (roleMeta.code !== 'SIOS_LEARNER' && !data.password) {
    res.status(400).json({
      ok: false,
      error: passwordPolicyMessage,
      fieldErrors: { password: passwordPolicyMessage },
    })
    return
  }
  if (roleMeta.code === 'SIOS_LEARNER' && !data.photoFileKey?.trim()) {
    res.status(400).json({
      ok: false,
      error: 'Student photograph is required.',
      fieldErrors: { photoFileKey: 'Student photograph is required.' },
    })
    return
  }

  const regCfgRecord =
    roleMeta.code === 'SIOS_LEARNER'
      ? await prisma.registrationFormConfig.findUnique({ where: { formType: 'STUDENT' } })
      : null
  const regFields = mergeRegistrationFields(regCfgRecord?.fields)
  const cfgByKey = new Map(regFields.map((f) => [f.key, f]))

  const docsList = data.identityDocuments ?? []
  const socialCatCfg = cfgByKey.get('socialCategory')
  const casteCertCfg = cfgByKey.get('casteCertificate')
  const selectedCatOption = socialCatCfg?.options?.find((o) => o.value === data.socialCategory)
  const needsCasteCert =
    selectedCatOption?.requiresCertificate ?? Boolean(data.socialCategory && data.socialCategory !== 'GENERAL')

  if (
    roleMeta.code === 'SIOS_LEARNER' &&
    casteCertCfg?.visible !== false &&
    casteCertCfg?.required !== false &&
    needsCasteCert &&
    !docsList.some((d) => d.docType === 'CASTE_CERTIFICATE' && d.fileKey)
  ) {
    res.status(400).json({
      ok: false,
      error: casteCertCfg?.errorMessage || 'Caste / Social Category certificate is required.',
      fieldErrors: { casteCertificate: casteCertCfg?.errorMessage || 'Caste / Social Category certificate is required.' },
    })
    return
  }

  const existingEmail = await prisma.user.findUnique({ where: { email: data.email } })
  if (existingEmail) {
    res.status(409).json({
      ok: false,
      error: 'An account with this email already exists.',
      fieldErrors: { email: 'An account with this email already exists.' },
    })
    return
  }

  const phoneUnique = cfgByKey.get('phone')?.uniqueCheck ?? true
  const normalizedPhone = data.phone ? data.phone.replace(/^\+91[\s-]?/, '').trim() : undefined
  const phoneHash = normalizedPhone && phoneUnique ? hashPii(normalizedPhone) : null
  if (phoneHash) {
    const existingPhone = await prisma.userProfile.findUnique({ where: { mobilePhoneHash: phoneHash } })
    if (existingPhone) {
      res.status(409).json({
        ok: false,
        error: 'An account with this mobile number already exists.',
        fieldErrors: { phone: 'This mobile number is already registered.' },
      })
      return
    }
  }

  const govtIdsSubFields = new Map(
    (cfgByKey.get('govtIds')?.subFields ?? []).map((sf) => [sf.key, sf]),
  )
  const UNIQUE_ID_TYPES = new Set([
    'AADHAAR',
    'PAN',
    'VOTER_ID',
    'DRIVING_LICENSE',
    'APAAR',
    'UDISE_PEN',
    'STATE_REGISTRY',
  ])
  const docs = data.identityDocuments ?? []
  for (const doc of docs) {
    const num = doc.idNumber.trim()
    if (!num || doc.docCategory === 'PARENT_GOVT_ID' || !UNIQUE_ID_TYPES.has(doc.docType)) continue
    const subCfg = govtIdsSubFields.get(doc.docType)
    if (subCfg && !subCfg.uniqueCheck) continue
    const docHash = hashPii(`${doc.docType}:${num}`)
    const existingDoc = await prisma.studentIdentityDocument.findFirst({ where: { idNumberHash: docHash } })
    if (existingDoc) {
      res.status(409).json({
        ok: false,
        error: `This ${doc.docType.replace(/_/g, ' ')} number is already registered.`,
        fieldErrors: { [`doc_${doc.docType}`]: `This ${doc.docType.replace(/_/g, ' ')} number is already registered.` },
      })
      return
    }
  }

  const passwordHash = await hash(data.password || randomBytes(24).toString('hex'))
  const encryptedPhone = normalizedPhone ? encryptPii(normalizedPhone) : null
  const displayName = [data.firstName, data.middleName, data.lastName].filter(Boolean).join(' ').trim()
  const dob = data.dateOfBirth ? new Date(data.dateOfBirth) : null
  const validDob = dob && !Number.isNaN(dob.getTime()) ? dob : null

  const created = await prisma.$transaction(async (tx) => {
    const org = await tx.organization.upsert({
      where: { code: 'SIOS-ODISHA' },
      update: {},
      create: {
        id: DEFAULT_ORG_ID,
        code: 'SIOS-ODISHA',
        name: 'State Institute of Open Schooling, Odisha',
        orgType: 'STATE_DEPT',
        stateCode: 'OD',
      },
    })

    const role = await tx.role.upsert({
      where: { code: roleMeta.code },
      update: {},
      create: {
        organizationId: org.id,
        code: roleMeta.code,
        name: roleMeta.name,
        category: roleMeta.category,
      },
    })

    const isPendingStudent = roleMeta.code === 'SIOS_LEARNER'

    const user = await tx.user.create({
      data: {
        email: data.email,
        passwordHash,
        status: isPendingStudent ? 'PENDING_VERIFICATION' : 'ACTIVE',
        emailVerifiedAt: isPendingStudent ? null : new Date(),
        passwordChangedAt: new Date(),
        mustChangePassword: isPendingStudent || !data.password,
        passwordHistory: data.password ? [passwordHash] : [],
        profile: {
          create: {
            firstName: data.firstName,
            middleName: data.middleName || null,
            lastName: data.lastName,
            displayName,
            phone: normalizedPhone ? maskPii(normalizedPhone) : null,
            phoneEncrypted: encryptedPhone,
            mobilePhoneHash: phoneHash,
            avatarUrl: data.photoFileKey || null,
            language: data.preferredMedium ?? 'or',
          },
        },
        memberships: {
          create: { organizationId: org.id, isPrimary: true },
        },
        roleAssignments: {
          create: {
            organizationId: org.id,
            roleId: role.id,
            ...(data.stateId || data.districtId || data.blockId
              ? {
                  scopes: {
                    create: {
                      geographicLevel: data.blockId ? 'BLOCK' : data.districtId ? 'DISTRICT' : 'STATE',
                      stateId: data.stateId ?? null,
                      districtId: data.districtId ?? null,
                      blockId: data.blockId ?? null,
                    },
                  },
                }
              : {}),
          },
        },
      },
      include: { profile: true },
    })

    let studentProfile = null
    if (roleMeta.code === 'SIOS_LEARNER') {
      const now = new Date()
      const year = now.getFullYear()
      const yy = String(year).slice(-2)
      const mm = String(now.getMonth() + 1).padStart(2, '0')
      const usidPrefix = `${yy}${mm}`

      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`sios_usid_${usidPrefix}`}))`
      const latest = await tx.studentProfile.findFirst({
        where: { usid: { startsWith: usidPrefix } },
        orderBy: { usid: 'desc' },
        select: { usid: true },
      })
      const lastSeq = latest?.usid ? Number.parseInt(latest.usid.slice(usidPrefix.length), 10) : 0
      const nextSeq = Number.isFinite(lastSeq) ? lastSeq + 1 : 1
      const usid = `${usidPrefix}${String(nextSeq).padStart(6, '0')}`
      const studentCode = `SIOS-STU-${usid}`

      studentProfile = await tx.studentProfile.create({
        data: {
          userId: user.id,
          studentCode,
          usid,
          cohortLabel: `${data.courseLevel ?? 'SECONDARY_X'} · ${year}`,
          gender: data.gender ?? null,
          birthYear: validDob ? validDob.getUTCFullYear() : null,
          dateOfBirth: validDob,
          socialCategory: data.socialCategory ?? null,
          isPwd: Boolean(data.isPwd),
          pwdCategory: data.isPwd ? data.pwdCategory || 'Declared' : null,
          fatherName: data.fatherName || null,
          motherName: data.motherName || null,
          guardianName: data.guardianName || null,
          addressLine: data.addressLine || null,
          stateId: data.stateId || null,
          districtId: data.districtId || null,
          blockId: data.blockId || null,
          pinCode: data.pinCode || null,
          courseLevel: data.courseLevel ?? 'SECONDARY_X',
          lastQualification: data.lastQualification || null,
          preferredMedium: data.preferredMedium ?? 'or',
          homeLanguage: data.preferredMedium ?? 'or',
          ...(data.customFields || data.preferredSchoolId
            ? {
                customFields: {
                  ...(data.customFields ?? {}),
                  ...(data.preferredSchoolId ? { _preferredSchoolId: data.preferredSchoolId } : {}),
                } as Prisma.InputJsonValue,
              }
            : {}),
          status: 'DRAFT',
        },
      })

      if (docs.length > 0) {
        await tx.studentIdentityDocument.createMany({
          data: docs.map((doc) => {
            const num = doc.idNumber.trim().toUpperCase()
            return {
              studentId: studentProfile!.id,
              docCategory: doc.docCategory,
              docType: doc.docType,
              idNumberEncrypted: num ? encryptPii(num) : null,
              idNumberMasked: num ? (doc.docType === 'AADHAAR' ? maskPii(num) : num) : null,
              idNumberHash: num ? hashPii(`${doc.docType}:${num}`) : null,
              fileKey: doc.fileKey ?? null,
              fileName: doc.fileName ?? null,
              mimeType: doc.mimeType ?? null,
              fileSize: doc.fileSize ?? null,
            }
          }),
        })
      }

      if (data.gradeId || (data.subjectIds && data.subjectIds.length > 0)) {
        const targetGradeId = data.gradeId || 'grade-10'
        const gradeMappings = await tx.classSubjectMapping.findMany({
          where: { gradeId: targetGradeId, status: 'ACTIVE', subject: { status: 'ACTIVE' } },
          include: { subject: { include: { subjectType: { select: { code: true } } } } },
        })
        const compulsorySet = new Set(
          gradeMappings.filter((m) => m.subject.subjectType?.code === 'COMPULSORY').map((m) => m.subjectId),
        )
        const allSubjectIds = Array.from(new Set([...compulsorySet, ...(data.subjectIds ?? [])]))
        if (allSubjectIds.length > 0) {
          await tx.studentSubjectMapping.createMany({
            data: allSubjectIds.map((subjectId) => ({
              studentId: studentProfile!.id,
              gradeId: targetGradeId,
              subjectId,
              isCompulsory: compulsorySet.has(subjectId),
            })),
            skipDuplicates: true,
          })
        }
      }
    }

    if (data.dpdpConsent) {
      await tx.consentRecord.create({
        data: {
          userId: user.id,
          consentType: 'DPDP_2023_ENROLMENT',
          granted: true,
          policyVersion: '2026.1',
        },
      })
    }

    await tx.securityEvent.create({
      data: {
        userId: user.id,
        eventType: 'USER_REGISTERED',
        ipAddress: req.ip ?? null,
        metadata: { severity: 'INFO', roleCode: roleMeta.code },
      },
    })

    return { user, orgId: org.id, roleCode: roleMeta.code, studentProfile, isPendingStudent }
  })

  const resolvedRole = ROLE_TO_CODE[data.roleId] ? data.roleId : 'student'
  if (created.isPendingStudent) {
    res.status(201).json({
      ok: true,
      pendingApproval: true,
      student: created.studentProfile
        ? {
            id: created.studentProfile.id,
            studentCode: created.studentProfile.studentCode,
            usid: created.studentProfile.usid,
          }
        : null,
    })
    return
  }

  await createSessionCookie(created.user.id, req, res)
  const accessToken = signAccessToken({
    sub: created.user.id,
    email: created.user.email,
    orgId: created.orgId,
    role: created.roleCode,
  })
  res.status(201).json({
    ok: true,
    pendingApproval: false,
    accessToken,
    user: serializeUser(created.user, resolvedRole),
    student: null,
  })
})

authRouter.post('/login', authLimiter, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Please enter a valid email and password.' })
    return
  }

  const { email, password } = parsed.data
  const user = await prisma.user.findUnique({
    where: { email },
    include: { profile: true },
  })

  if (!user) {
    res.status(401).json({ ok: false, error: 'Invalid email or password.' })
    return
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    const mins = Math.max(1, Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60_000))
    res.status(423).json({
      ok: false,
      error: `Account temporarily locked due to repeated failed attempts. Try again in ${mins} minute(s).`,
      lockedUntil: user.lockedUntil.toISOString(),
    })
    return
  }

  if (user.status === 'PENDING_VERIFICATION') {
    res.status(403).json({
      ok: false,
      error: 'Your registration is pending approval. You can sign in once verified by SIOS Odisha.',
    })
    return
  }

  if (user.status === 'SUSPENDED') {
    res.status(403).json({ ok: false, error: 'This account is suspended. Contact SIOS administrator.' })
    return
  }

  const valid = await verify(user.passwordHash, password)
  if (!valid) {
    const nextAttempts = user.failedLoginAttempts + 1
    const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS
    const lockedUntil = shouldLock ? new Date(Date.now() + LOCKOUT_MS) : null

    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: shouldLock ? 0 : nextAttempts,
        lockedUntil,
      },
    })

    await prisma.securityEvent.create({
      data: {
        userId: user.id,
        eventType: shouldLock ? 'LOGIN_LOCKED' : 'LOGIN_FAILED',
        ipAddress: req.ip ?? null,
        metadata: { severity: shouldLock ? 'HIGH' : 'WARN', attempts: nextAttempts },
      },
    })

    const failMeta = extractClientSessionMeta(req)
    await prisma.userLoginHistory
      .create({
        data: {
          userId: user.id,
          loginStatus: shouldLock ? 'LOCKED' : 'FAILED',
          failureReason: shouldLock ? 'ACCOUNT_LOCKED' : 'INVALID_PASSWORD',
          authMethod: 'PASSWORD',
          ipAddress: failMeta.ipAddress,
          forwardedFor: failMeta.forwardedFor,
          userAgent: failMeta.userAgent,
          deviceType: failMeta.deviceType,
          osName: failMeta.osName,
          osVersion: failMeta.osVersion,
          browserName: failMeta.browserName,
          browserVersion: failMeta.browserVersion,
          deviceFingerprint: failMeta.deviceFingerprint,
          isActive: false,
          createdBy: user.id,
        },
      })
      .catch(() => null)

    res.status(shouldLock ? 423 : 401).json({
      ok: false,
      error: shouldLock
        ? 'Too many failed login attempts. Account locked for 15 minutes.'
        : `Invalid email or password (${MAX_FAILED_ATTEMPTS - nextAttempts} attempt(s) remaining before lockout).`,
    })
    return
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastLoginAt: new Date(),
    },
    include: { profile: true },
  })

  const smsCfg = await getSmsConfig()
  if (smsCfg.enabled && smsCfg.twoFactorEnabled && updated.profile?.phone) {
    const code = String(randomInt(100000, 999999))
    const challengeId = randomUUID()
    loginOtpChallenges.set(challengeId, {
      userId: updated.id,
      code,
      expiresAt: Date.now() + 10 * 60 * 1000,
    })
    await sendTransactionalSms(updated.profile.phone, 'LOGIN_OTP', {
      otp: code,
      purpose: 'Login',
      minutes: '10',
    }).catch(() => null)
    res.json({
      ok: true,
      requiresOtp: true,
      challengeId,
      maskedPhone: maskMobile(updated.profile.phone),
    })
    return
  }

  const roleId = await resolveUserRole(updated.id)
  const assignments = await prisma.userRoleAssignment.findMany({
    where: { userId: updated.id, status: 'ACTIVE' },
    include: { role: { include: { permissions: { include: { permission: true } } } } },
  })
  const roleCodes = assignments.map((a) => a.role.code)
  await createSessionCookie(updated.id, req, res, {
    roleCode: roleCodes[0] ?? 'SIOS_LEARNER',
    organizationId: assignments[0]?.organizationId ?? DEFAULT_ORG_ID,
    authMethod: 'PASSWORD',
  })
  const permSet = new Set(assignments.flatMap((a) => a.role.permissions.map((rp) => rp.permission.code)))
  await applyUserPermissionOverrides(updated.id, permSet)
  const permissions = Array.from(permSet)
  const accessToken = signAccessToken({
    sub: updated.id,
    email: updated.email,
    orgId: assignments[0]?.organizationId ?? DEFAULT_ORG_ID,
    role: roleCodes[0] ?? 'SIOS_LEARNER',
  })
  res.json({
    ok: true,
    accessToken,
    user: {
      ...serializeUser(updated, roleId),
      roleCodes,
      permissions,
    },
  })
})

authRouter.post('/verify-login-otp', authLimiter, async (req, res) => {
  const schema = z.object({
    challengeId: z.string().trim().min(1),
    otp: z.string().trim().regex(/^[0-9]{6}$/, 'Enter a valid 6-digit OTP.'),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid OTP payload.' })
    return
  }

  const entry = loginOtpChallenges.get(parsed.data.challengeId)
  if (!entry || entry.expiresAt < Date.now()) {
    loginOtpChallenges.delete(parsed.data.challengeId)
    res.status(401).json({ ok: false, error: 'OTP expired. Please sign in again.' })
    return
  }
  if (entry.code !== parsed.data.otp) {
    res.status(401).json({ ok: false, error: 'Incorrect OTP code.' })
    return
  }

  loginOtpChallenges.delete(parsed.data.challengeId)
  const user = await prisma.user.findUnique({ where: { id: entry.userId }, include: { profile: true } })
  if (!user || user.status !== 'ACTIVE') {
    res.status(401).json({ ok: false, error: 'Account unavailable.' })
    return
  }

  await createSessionCookie(user.id, req, res)
  const roleId = await resolveUserRole(user.id)
  const assignments = await prisma.userRoleAssignment.findMany({
    where: { userId: user.id, status: 'ACTIVE' },
    include: { role: { include: { permissions: { include: { permission: true } } } } },
  })
  const roleCodes = assignments.map((a) => a.role.code)
  const permSet = new Set(assignments.flatMap((a) => a.role.permissions.map((rp) => rp.permission.code)))
  await applyUserPermissionOverrides(user.id, permSet)
  const permissions = Array.from(permSet)
  const accessToken = signAccessToken({
    sub: user.id,
    email: user.email,
    orgId: assignments[0]?.organizationId ?? DEFAULT_ORG_ID,
    role: roleCodes[0] ?? 'SIOS_LEARNER',
  })
  res.json({
    ok: true,
    accessToken,
    user: {
      ...serializeUser(user, roleId),
      roleCodes,
      permissions,
    },
  })
})

authRouter.get('/me', async (req, res) => {
  const auth = await resolveSessionAuth(req).catch(() => null)
  const token = req.cookies?.[SESSION_COOKIE]
  let user = null

  if (auth) {
    user = await prisma.user.findUnique({ where: { id: auth.userId }, include: { profile: true } })
  } else if (typeof token === 'string' && token.length >= 20) {
    const session = await prisma.refreshSession.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: { include: { profile: true } } },
    })
    if (session && !session.revokedAt && session.expiresAt > new Date()) {
      user = session.user
    }
  }

  if (!user) {
    res.status(401).json({ ok: false, error: 'Not signed in' })
    return
  }

  const roleId = await resolveUserRole(user.id)
  const accessToken = signAccessToken({
    sub: user.id,
    email: user.email,
    orgId: auth?.organizationId ?? DEFAULT_ORG_ID,
    role: auth?.activeRoleCode ?? 'SIOS_LEARNER',
  })
  res.json({
    ok: true,
    accessToken,
    user: {
      ...serializeUser(user, roleId),
      roleCodes: auth?.roleCodes ?? [],
      permissions: auth ? Array.from(auth.permissions) : [],
      scopes: auth?.scopes ?? [],
    },
  })
})

/**
 * POST /api/auth/refresh - Rotates the HTTP-only refresh session and issues a fresh JWT access token.
 */
authRouter.post('/refresh', async (req, res) => {
  const rawToken = req.cookies?.[SESSION_COOKIE]
  if (typeof rawToken !== 'string' || rawToken.length < 20) {
    res.status(401).json({ ok: false, error: 'Refresh session missing' })
    return
  }

  const currentHash = hashToken(rawToken)
  const session = await prisma.refreshSession.findUnique({
    where: { tokenHash: currentHash },
    include: { user: { include: { profile: true } } },
  })

  if (!session) {
    res.status(401).json({ ok: false, error: 'Invalid refresh session' })
    return
  }

  // Reuse detection: revoke entire token family if a revoked token is replayed
  if (session.revokedAt) {
    await prisma.refreshSession.updateMany({
      where: { familyId: session.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    })
    await prisma.userLoginHistory
      .updateMany({
        where: { sessionFamilyId: session.familyId, isActive: true },
        data: {
          isActive: false,
          loginStatus: 'REVOKED',
          loggedOutAt: new Date(),
          logoutReason: 'REFRESH_REUSE',
          updatedBy: session.userId,
        },
      })
      .catch(() => null)
    await prisma.securityEvent.create({
      data: {
        userId: session.userId,
        eventType: 'REFRESH_REUSE_DETECTED',
        ipAddress: req.ip ?? null,
        metadata: { severity: 'HIGH', familyId: session.familyId },
      },
    })
    res.clearCookie(SESSION_COOKIE, { path: '/' }).status(401).json({ ok: false, error: 'Session revoked due to reuse detection' })
    return
  }

  if (session.expiresAt <= new Date() || session.user.status !== 'ACTIVE') {
    await prisma.userLoginHistory
      .updateMany({
        where: { sessionFamilyId: session.familyId, isActive: true },
        data: {
          isActive: false,
          loggedOutAt: new Date(),
          logoutReason: 'TOKEN_EXPIRED',
          updatedBy: session.userId,
        },
      })
      .catch(() => null)
    res.clearCookie(SESSION_COOKIE, { path: '/' }).status(401).json({ ok: false, error: 'Session expired' })
    return
  }

  const nextToken = randomBytes(32).toString('base64url')
  const nextHash = hashToken(nextToken)
  const refreshMeta = extractClientSessionMeta(req)

  await prisma.$transaction([
    prisma.refreshSession.update({
      where: { id: session.id },
      data: { revokedAt: new Date(), replacedByHash: nextHash },
    }),
    prisma.refreshSession.create({
      data: {
        userId: session.userId,
        familyId: session.familyId,
        tokenHash: nextHash,
        userAgent: refreshMeta.userAgent,
        ipAddress: refreshMeta.ipAddress,
        deviceType: refreshMeta.deviceType,
        osName: refreshMeta.osName,
        browserName: refreshMeta.browserName,
        lastActivityAt: new Date(),
        expiresAt: new Date(Date.now() + SESSION_MS),
        createdBy: session.userId,
      },
    }),
    prisma.userLoginHistory.updateMany({
      where: { sessionFamilyId: session.familyId, isActive: true },
      data: { lastActivityAt: new Date(), updatedBy: session.userId },
    }),
  ])

  res.cookie(SESSION_COOKIE, nextToken, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: Boolean(req.secure || process.env.NODE_ENV === 'production'),
    maxAge: SESSION_MS,
  })

  const roleId = await resolveUserRole(session.userId)
  const roleMeta = ROLE_TO_CODE[roleId] ?? ROLE_TO_CODE.student
  const accessToken = signAccessToken({
    sub: session.userId,
    email: session.user.email,
    orgId: DEFAULT_ORG_ID,
    role: roleMeta.code,
  })

  res.json({
    ok: true,
    accessToken,
    user: serializeUser(session.user, roleId),
  })
})

authRouter.post('/change-password', async (req, res) => {
  const token = req.cookies?.[SESSION_COOKIE]
  if (typeof token !== 'string' || token.length < 20) {
    res.status(401).json({ ok: false, error: 'Sign in required' })
    return
  }
  const session = await prisma.refreshSession.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { include: { profile: true } } },
  })
  if (!session || session.revokedAt || session.expiresAt <= new Date()) {
    res.status(401).json({ ok: false, error: 'Session expired' })
    return
  }

  const parsed = changePasswordSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid password payload' })
    return
  }

  const { currentPassword, newPassword } = parsed.data
  const currentValid = await verify(session.user.passwordHash, currentPassword)
  if (!currentValid) {
    res.status(401).json({ ok: false, error: 'Current password is incorrect.' })
    return
  }

  const recentHashes = [session.user.passwordHash, ...session.user.passwordHistory].slice(0, PASSWORD_HISTORY_LIMIT)
  for (const oldHash of recentHashes) {
    if (await verify(oldHash, newPassword)) {
      res.status(400).json({ ok: false, error: `Cannot reuse your last ${PASSWORD_HISTORY_LIMIT} passwords.` })
      return
    }
  }

  const nextHash = await hash(newPassword)
  const nextHistory = [nextHash, ...recentHashes].slice(0, PASSWORD_HISTORY_LIMIT)

  const updated = await prisma.user.update({
    where: { id: session.userId },
    data: {
      passwordHash: nextHash,
      passwordChangedAt: new Date(),
      mustChangePassword: false,
      passwordHistory: nextHistory,
    },
    include: { profile: true },
  })

  await prisma.securityEvent.create({
    data: {
      userId: updated.id,
      eventType: 'PASSWORD_CHANGED',
      ipAddress: req.ip ?? null,
      metadata: { severity: 'INFO' },
    },
  })

  const roleId = await resolveUserRole(updated.id)
  const assignments = await prisma.userRoleAssignment.findMany({
    where: { userId: updated.id, status: 'ACTIVE' },
    include: { role: { include: { permissions: { include: { permission: true } } } } },
  })
  const roleCodes = assignments.map((a) => a.role.code)
  const permissions = Array.from(
    new Set(assignments.flatMap((a) => a.role.permissions.map((rp) => rp.permission.code))),
  )
  const accessToken = signAccessToken({
    sub: updated.id,
    email: updated.email,
    orgId: assignments[0]?.organizationId ?? DEFAULT_ORG_ID,
    role: roleCodes[0] ?? 'SIOS_LEARNER',
  })
  res.json({
    ok: true,
    accessToken,
    user: {
      ...serializeUser(updated, roleId),
      roleCodes,
      permissions,
    },
  })
})

authRouter.post('/logout', async (req, res) => {
  const token = req.cookies?.[SESSION_COOKIE]
  if (typeof token === 'string' && token.length >= 20) {
    const tokenHash = hashToken(token)
    const session = await prisma.refreshSession.findUnique({
      where: { tokenHash },
      select: { familyId: true, userId: true },
    })
    await prisma.refreshSession.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    })
    if (session) {
      await prisma.userLoginHistory
        .updateMany({
          where: { sessionFamilyId: session.familyId, isActive: true },
          data: {
            isActive: false,
            loginStatus: 'LOGOUT',
            loggedOutAt: new Date(),
            logoutReason: 'USER_LOGOUT',
            updatedBy: session.userId,
          },
        })
        .catch(() => null)
    }
  }
  res.clearCookie(SESSION_COOKIE, { path: '/' }).json({ ok: true })
})

/**
 * POST /api/auth/upload-document - Uploads a student ID or eligibility proof document (PDF/JPG/PNG/WebP, max 5 MB).
 */
authRouter.post('/upload-document', authLimiter, (req, res) => {
  docUpload.single('file')(req, res, async (err) => {
    if (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'File upload failed (max 5 MB).' })
      return
    }
    const file = req.file
    if (!file) {
      res.status(400).json({ ok: false, error: 'Please select a file to upload.' })
      return
    }
    if (hasDoubleExtension(file.originalname)) {
      res.status(400).json({ ok: false, error: 'Double file extensions are not allowed (e.g. photo.jpg.png).' })
      return
    }
    const isImageOnly = req.body?.mode === 'image' || req.query?.mode === 'image'
    const ext = file.originalname.split('.').pop()?.toLowerCase() ?? ''
    if (isImageOnly) {
      if (!ALLOWED_IMAGE_MIMES.has(file.mimetype) || !ALLOWED_IMAGE_EXTS.has(ext)) {
        res.status(400).json({ ok: false, error: 'Only JPG, JPEG, PNG, or WebP image files are allowed.' })
        return
      }
    } else if (!ALLOWED_DOC_MIMES.has(file.mimetype) || !ALLOWED_DOC_EXTS.has(ext)) {
      res.status(400).json({ ok: false, error: 'Only PDF, JPG, JPEG, PNG, or WebP files are allowed.' })
      return
    }
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100)
    const key = `student-docs/${new Date().toISOString().slice(0, 10)}/${randomUUID()}-${safeName}`
    const stored = await putObject(key, file.buffer, file.mimetype)
    res.status(201).json({
      ok: true,
      fileKey: stored.key,
      fileName: file.originalname,
      mimeType: file.mimetype,
      fileSize: stored.sizeBytes,
    })
  })
})

/**
 * POST /api/auth/student-identity/decrypt - Authorized & DPDP-audited decryption of a student's encrypted Govt ID.
 */
authRouter.post('/student-identity/decrypt', requireAuth, requirePermission('enrolment:view'), async (req, res) => {
  const schema = z.object({
    documentId: z.string().min(1),
    purpose: z.string().trim().min(3).max(160),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'documentId and purpose are required.' })
    return
  }

  const doc = await prisma.studentIdentityDocument.findUnique({
    where: { id: parsed.data.documentId },
  })
  if (!doc || !doc.idNumberEncrypted) {
    res.status(404).json({ ok: false, error: 'Identity document not found.' })
    return
  }

  const plaintext = await decryptPiiWithAudit(prisma, {
    ciphertext: doc.idNumberEncrypted,
    actorUserId: req.auth!.userId,
    targetStudentId: doc.studentId,
    purpose: parsed.data.purpose,
    dataCategory: doc.docType,
  })

  res.json({ ok: true, id: doc.id, docType: doc.docType, idNumber: plaintext })
})

/**
 * GET /api/auth/sessions - List active sessions for the current user.
 */
authRouter.get('/sessions', requireAuth, async (req, res) => {
  const auth = req.auth!
  const currentToken = req.cookies?.[SESSION_COOKIE]
  const currentHash = typeof currentToken === 'string' ? hashToken(currentToken) : ''

  const sessions = await prisma.refreshSession.findMany({
    where: { userId: auth.userId, revokedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      tokenHash: true,
      userAgent: true,
      ipAddress: true,
      deviceType: true,
      osName: true,
      browserName: true,
      lastActivityAt: true,
      createdAt: true,
      expiresAt: true,
    },
  })

  res.json({
    ok: true,
    items: sessions.map((s) => ({
      id: s.id,
      userAgent: s.userAgent ?? 'Web Browser',
      ipAddress: s.ipAddress ?? 'Unknown',
      deviceType: s.deviceType ?? 'Desktop',
      osName: s.osName ?? 'Unknown OS',
      browserName: s.browserName ?? 'Web Browser',
      lastActivityAt: s.lastActivityAt,
      createdAt: s.createdAt,
      expiresAt: s.expiresAt,
      isCurrent: s.tokenHash === currentHash,
    })),
  })
})

/**
 * GET /api/auth/login-history - Paginated login & session audit history for the current user.
 */
authRouter.get('/login-history', requireAuth, async (req, res) => {
  const auth = req.auth!
  const page = Math.max(1, Number(req.query.page ?? 1) || 1)
  const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize ?? 10) || 10))
  const loginStatus = typeof req.query.loginStatus === 'string' ? req.query.loginStatus.trim() : ''

  const where: Prisma.UserLoginHistoryWhereInput = {
    userId: auth.userId,
    ...(loginStatus ? { loginStatus } : {}),
  }

  const [total, items] = await Promise.all([
    prisma.userLoginHistory.count({ where }),
    prisma.userLoginHistory.findMany({
      where,
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: { loggedInAt: 'desc' },
      select: {
        id: true,
        roleCode: true,
        loginStatus: true,
        failureReason: true,
        authMethod: true,
        ipAddress: true,
        deviceType: true,
        osName: true,
        osVersion: true,
        browserName: true,
        browserVersion: true,
        isActive: true,
        loggedInAt: true,
        lastActivityAt: true,
        loggedOutAt: true,
        logoutReason: true,
      },
    }),
  ])

  res.json({ ok: true, total, page, pageSize, items })
})

/**
 * GET /api/auth/login-history/admin - Paginated login & session audit history across users (Admin/Audit).
 */
authRouter.get('/login-history/admin', requirePermission('audit:view'), async (req, res) => {
  const page = Math.max(1, Number(req.query.page ?? 1) || 1)
  const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize ?? 10) || 10))
  const userId = typeof req.query.userId === 'string' ? req.query.userId.trim() : ''
  const loginStatus = typeof req.query.loginStatus === 'string' ? req.query.loginStatus.trim() : ''

  const where: Prisma.UserLoginHistoryWhereInput = {
    ...(userId ? { userId } : {}),
    ...(loginStatus ? { loginStatus } : {}),
  }

  const [total, items] = await Promise.all([
    prisma.userLoginHistory.count({ where }),
    prisma.userLoginHistory.findMany({
      where,
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: { loggedInAt: 'desc' },
      include: {
        user: { select: { email: true, profile: { select: { displayName: true } } } },
      },
    }),
  ])

  res.json({ ok: true, total, page, pageSize, items })
})

/**
 * DELETE /api/auth/sessions/:sessionId - Revoke an active session.
 */
authRouter.delete('/sessions/:sessionId', requireAuth, async (req, res) => {
  const auth = req.auth!
  const sessionId = String(req.params.sessionId)
  const target = await prisma.refreshSession.findFirst({
    where: { id: sessionId, userId: auth.userId, revokedAt: null },
  })
  if (!target) {
    res.status(404).json({ ok: false, error: 'Active session not found.' })
    return
  }

  await prisma.refreshSession.update({
    where: { id: sessionId },
    data: { revokedAt: new Date() },
  })

  await prisma.userLoginHistory
    .updateMany({
      where: { sessionFamilyId: target.familyId, isActive: true },
      data: {
        isActive: false,
        loginStatus: 'REVOKED',
        loggedOutAt: new Date(),
        logoutReason: 'SESSION_REVOKED',
        updatedBy: auth.userId,
      },
    })
    .catch(() => null)

  await recordAuditEvent({
    req,
    module: 'auth',
    action: 'REVOKE_SESSION',
    recordId: sessionId,
  })

  res.json({ ok: true, sessionId })
})

/**
 * PATCH /api/auth/profile - Update display name & preferred language (en / or / hi).
 */
const profileUpdateSchema = z.object({
  firstName: z.string().trim().min(1).max(80).optional(),
  lastName: z.string().trim().min(1).max(80).optional(),
  language: z.enum(['en', 'or', 'hi']).optional(),
})

authRouter.patch('/profile', requireAuth, async (req, res) => {
  const auth = req.auth!
  const parsed = profileUpdateSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid profile payload.' })
    return
  }

  const existing = await prisma.user.findUnique({ where: { id: auth.userId }, include: { profile: true } })
  if (!existing) {
    res.status(404).json({ ok: false, error: 'User not found.' })
    return
  }

  const nextFirst = parsed.data.firstName ?? existing.profile?.firstName ?? 'SIOS'
  const nextLast = parsed.data.lastName ?? existing.profile?.lastName ?? 'User'
  const nextLang = parsed.data.language ?? existing.profile?.language ?? 'en'

  const updated = await prisma.user.update({
    where: { id: auth.userId },
    data: {
      profile: {
        upsert: {
          create: {
            firstName: nextFirst,
            lastName: nextLast,
            displayName: `${nextFirst} ${nextLast}`.trim(),
            language: nextLang,
          },
          update: {
            firstName: nextFirst,
            lastName: nextLast,
            displayName: `${nextFirst} ${nextLast}`.trim(),
            language: nextLang,
          },
        },
      },
    },
    include: { profile: true },
  })

  const roleId = await resolveUserRole(updated.id)
  const assignments = await prisma.userRoleAssignment.findMany({
    where: { userId: updated.id, status: 'ACTIVE' },
    include: { role: { include: { permissions: { include: { permission: true } } } } },
  })
  const roleCodes = assignments.map((a) => a.role.code)
  const permissions = Array.from(
    new Set(assignments.flatMap((a) => a.role.permissions.map((rp) => rp.permission.code))),
  )
  const accessToken = signAccessToken({
    sub: updated.id,
    email: updated.email,
    orgId: assignments[0]?.organizationId ?? DEFAULT_ORG_ID,
    role: roleCodes[0] ?? 'SIOS_LEARNER',
  })
  res.json({
    ok: true,
    accessToken,
    user: {
      ...serializeUser(updated, roleId),
      roleCodes,
      permissions,
    },
  })
})

/**
 * POST /api/auth/forgot-password - Generate a 6-digit OTP token for password reset.
 */
authRouter.post('/forgot-password', authLimiter, async (req, res) => {
  const parsed = z.object({ email: z.string().trim().toLowerCase().email().max(254) }).safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Please enter a valid email address.' })
    return
  }

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } })
  if (!user) {
    res.json({ ok: true, message: 'If an account exists for that email, a reset OTP has been issued.' })
    return
  }

  const otp = String(randomInt(100000, 999999))
  await prisma.verificationToken.create({
    data: {
      userId: user.id,
      purpose: 'PASSWORD_RESET',
      tokenHash: hashToken(`${user.email}:${otp}`),
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    },
  })

  res.json({
    ok: true,
    message: 'Password reset OTP generated (valid for 10 minutes).',
    ...(process.env.NODE_ENV !== 'production' ? { devOtp: otp } : {}),
  })
})

/**
 * POST /api/auth/reset-password - Verify OTP and set a new strong password.
 */
authRouter.post('/reset-password', authLimiter, async (req, res) => {
  const parsed = z
    .object({
      email: z.string().trim().toLowerCase().email().max(254),
      otp: z.string().trim().regex(/^[0-9]{6}$/),
      newPassword: z.string().min(8).max(128).refine(isStrongPassword, passwordPolicyMessage),
    })
    .safeParse(req.body)

  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid reset payload.' })
    return
  }

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } })
  if (!user) {
    res.status(400).json({ ok: false, error: 'Invalid email or OTP.' })
    return
  }

  const token = await prisma.verificationToken.findFirst({
    where: {
      userId: user.id,
      purpose: 'PASSWORD_RESET',
      tokenHash: hashToken(`${user.email}:${parsed.data.otp}`),
      usedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: 'desc' },
  })

  if (!token) {
    res.status(400).json({ ok: false, error: 'Invalid or expired reset OTP.' })
    return
  }

  const recentHashes = [user.passwordHash, ...user.passwordHistory].slice(0, PASSWORD_HISTORY_LIMIT)
  for (const oldHash of recentHashes) {
    if (await verify(oldHash, parsed.data.newPassword)) {
      res.status(400).json({ ok: false, error: `Cannot reuse your last ${PASSWORD_HISTORY_LIMIT} passwords.` })
      return
    }
  }

  const nextHash = await hash(parsed.data.newPassword)
  await prisma.$transaction([
    prisma.verificationToken.update({ where: { id: token.id }, data: { usedAt: new Date() } }),
    prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: nextHash,
        passwordChangedAt: new Date(),
        mustChangePassword: false,
        failedLoginAttempts: 0,
        lockedUntil: null,
        passwordHistory: [nextHash, ...recentHashes].slice(0, PASSWORD_HISTORY_LIMIT),
      },
    }),
    prisma.refreshSession.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } }),
  ])

  res.json({ ok: true, message: 'Password reset successful. Please sign in with your new password.' })
})

/**
 * POST /api/auth/check-centre-availability - Checks UDISE+ code, official email, or mobile uniqueness inline.
 */
authRouter.post('/check-centre-availability', authLimiter, async (req, res) => {
  const schema = z.object({
    udiseCode: z.string().trim().optional(),
    email: z.string().trim().email().optional(),
    phone: z.string().trim().optional(),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid availability check payload.' })
    return
  }

  const conflicts: Record<string, string> = {}
  if (parsed.data.udiseCode) {
    const existingUdise = await prisma.school.findUnique({
      where: { udiseCode: parsed.data.udiseCode },
      select: { id: true },
    })
    if (existingUdise) conflicts.udiseCode = 'A Study Centre with this UDISE+ Code is already registered.'
  }
  if (parsed.data.email) {
    const existingEmail = await prisma.user.findUnique({
      where: { email: parsed.data.email.toLowerCase() },
      select: { id: true },
    })
    if (existingEmail) conflicts.principalEmail = 'An account with this official email already exists.'
  }
  if (parsed.data.phone) {
    const digits = parsed.data.phone.replace(/\D/g, '').slice(-10)
    if (digits.length === 10) {
      const existingPhone = await prisma.userProfile.findUnique({
        where: { mobilePhoneHash: hashPii(digits) },
        select: { id: true },
      })
      if (existingPhone) conflicts.principalPhone = 'This mobile number is already registered in SIOS.'
    }
  }

  res.json({ ok: Object.keys(conflicts).length === 0, conflicts })
})

const registerCentreSchema = z.object({
  // Step 1
  name: z.string().trim().min(3, 'Centre / School Name must be at least 3 characters.').max(150),
  udiseCode: z.string().trim().regex(/^\d{11}$/, 'UDISE+ Code must be exactly 11 digits.'),
  bseCode: z
    .string()
    .trim()
    .optional()
    .default('')
    .refine((v) => !v || /^[A-Z0-9-]{4,12}$/i.test(v), 'BSE Code must be 4–12 letters, digits, or hyphens.'),
  categoryId: z.string().trim().min(1, 'Please select a school category.'),
  managementType: z.enum(['STATE_GOVT', 'SSD_TRIBAL', 'GOVT_AIDED', 'PRIVATE_UNAIDED']),
  mediums: z.array(z.string().trim().min(1)).min(1, 'Select at least one medium of instruction.'),
  affiliationDocKey: z.string().trim().min(1, 'Please upload the Affiliation / Recognition Certificate.'),
  affiliationDocName: z.string().trim().optional(),

  // Step 2
  addressLine: z.string().trim().min(5, 'Campus address must be at least 5 characters.').max(200),
  stateId: z.string().trim().min(1, 'Please select a State / UT.'),
  districtId: z.string().trim().min(1, 'Please select a District.'),
  blockId: z.string().trim().min(1, 'Please select a Block / ULB.'),
  pinCode: z.string().trim().regex(/^[1-9][0-9]{5}$/, 'PIN Code must be exactly 6 digits.'),

  // Step 3
  principalName: z
    .string()
    .trim()
    .min(2, 'Principal name must be at least 2 characters.')
    .max(100)
    .regex(/^[A-Za-z.\s]+$/, 'Principal name may contain letters, spaces, and dots only.'),
  principalPhone: z.string().trim().regex(/^[6-9][0-9]{9}$/, 'Principal mobile must be 10 digits starting with 6–9.'),
  principalEmail: z.string().trim().email('Please enter a valid official email address.'),
  coordinatorName: z
    .string()
    .trim()
    .max(100)
    .optional()
    .default('')
    .refine((v) => !v || /^[A-Za-z.\s]{2,100}$/.test(v), 'Coordinator name must be 2–100 letters & spaces.'),
  coordinatorPhone: z
    .string()
    .trim()
    .optional()
    .default('')
    .refine((v) => !v || /^[6-9][0-9]{9}$/.test(v), 'Coordinator mobile must be 10 digits starting with 6–9.'),
  headGovtIdType: z.enum(['', 'AADHAAR', 'PAN', 'VOTER_ID']).optional().default(''),
  headGovtIdNumber: z.string().trim().max(30).optional().default(''),
  authLetterKey: z.string().trim().optional(),

  // Step 4
  classroomsCount: z.number().int().min(1, 'At least 1 classroom is required.').max(50),
  seatingCapacity: z.number().int().min(10, 'Minimum seating capacity is 10 learners.').max(1000),
  hasComputerLab: z.boolean().default(false),
  computersCount: z.number().int().min(0).max(200).default(0),
  internetType: z.enum(['BROADBAND_FIBER', 'MOBILE_4G_5G', 'INTERMITTENT', 'NONE']),
  powerBackup: z.enum(['SOLAR_INVERTER', 'GENERATOR_INVERTER', 'GRID_ONLY']),
  buildingPhotoKey: z.string().trim().min(1, 'Please upload a Study Centre building / classroom photo.'),
  offeredGradeIds: z.array(z.string().min(1)).optional().default([]),
  offeredSubjectIds: z.array(z.string().min(1)).optional().default([]),

  // Step 5
  dpdpConsent: z.literal(true, { errorMap: () => ({ message: 'DPDP Act 2023 consent is required.' }) }),
  language: z.enum(['en', 'hi', 'or']).optional().default('en'),
  customFields: z.record(z.string(), z.unknown()).optional(),
})

/**
 * GET /api/auth/academic-catalog - Public active Grades & Subjects for Centre & Student registration.
 */
authRouter.get('/academic-catalog', async (_req, res) => {
  const [grades, subjects] = await Promise.all([
    prisma.grade.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { displayOrder: 'asc' },
      select: { id: true, code: true, name: true, displayOrder: true },
    }),
    prisma.subject.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { code: 'asc' },
      include: {
        category: { select: { id: true, name: true } },
        subjectType: { select: { id: true, code: true, name: true } },
        classMappings: { where: { status: 'ACTIVE' }, select: { gradeId: true } },
      },
    }),
  ])

  res.json({
    ok: true,
    grades,
    subjects: subjects.map((s) => ({
      id: s.id,
      code: s.code,
      name: s.name,
      categoryName: s.category?.name ?? null,
      subjectTypeName: s.subjectType?.name ?? null,
      subjectTypeCode: s.subjectType?.code ?? null,
      gradeIds: Array.from(new Set(s.classMappings.map((m) => m.gradeId))),
    })),
  })
})

/**
 * POST /api/auth/register-centre - Registers a new SIOS Study Centre in PENDING_VERIFICATION state.
 */
authRouter.post('/register-centre', authLimiter, async (req, res) => {
  const parsed = registerCentreSchema.safeParse(req.body)
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {}
    for (const issue of parsed.error.issues) {
      const key = issue.path.join('.')
      if (key && !fieldErrors[key]) fieldErrors[key] = issue.message
    }
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid Study Centre registration data.',
      fieldErrors,
    })
    return
  }

  const data = parsed.data
  const normalizedEmail = data.principalEmail.toLowerCase()

  // Optional Head Govt ID format check
  const rawGovtId = data.headGovtIdNumber.trim().toUpperCase()
  if (data.headGovtIdType && rawGovtId) {
    if (data.headGovtIdType === 'AADHAAR' && !/^[2-9][0-9]{11}$/.test(rawGovtId)) {
      res.status(400).json({ ok: false, error: 'Aadhaar must be 12 digits and cannot start with 0 or 1.', fieldErrors: { headGovtIdNumber: 'Aadhaar must be 12 digits and cannot start with 0 or 1.' } })
      return
    }
    if (data.headGovtIdType === 'PAN' && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(rawGovtId)) {
      res.status(400).json({ ok: false, error: 'PAN must follow format ABCDE1234F.', fieldErrors: { headGovtIdNumber: 'PAN must follow format ABCDE1234F.' } })
      return
    }
    if (data.headGovtIdType === 'VOTER_ID' && !/^[A-Z]{3}[0-9]{7}$/.test(rawGovtId)) {
      res.status(400).json({ ok: false, error: 'Voter ID must be 3 letters followed by 7 digits.', fieldErrors: { headGovtIdNumber: 'Voter ID must be 3 letters followed by 7 digits.' } })
      return
    }
  }

  const phoneHash = hashPii(data.principalPhone)
  const [existingUdise, existingEmail, existingPhone] = await Promise.all([
    prisma.school.findUnique({ where: { udiseCode: data.udiseCode }, select: { id: true } }),
    prisma.user.findUnique({ where: { email: normalizedEmail }, select: { id: true } }),
    prisma.userProfile.findUnique({ where: { mobilePhoneHash: phoneHash }, select: { id: true } }),
  ])

  const dupErrors: Record<string, string> = {}
  if (existingUdise) dupErrors.udiseCode = 'A Study Centre with this UDISE+ Code is already registered.'
  if (existingEmail) dupErrors.principalEmail = 'An account with this official email already exists.'
  if (existingPhone) dupErrors.principalPhone = 'This mobile number is already registered in SIOS.'
  if (Object.keys(dupErrors).length > 0) {
    res.status(409).json({ ok: false, error: Object.values(dupErrors)[0], fieldErrors: dupErrors })
    return
  }

  const nameParts = data.principalName.trim().split(/\s+/)
  const firstName = nameParts[0] || data.principalName
  const lastName = nameParts.slice(1).join(' ') || 'Principal'

  const org = await prisma.organization.upsert({
    where: { id: DEFAULT_ORG_ID },
    update: {},
    create: {
      id: DEFAULT_ORG_ID,
      code: 'SIOS-ODISHA',
      name: 'State Institute of Open Schooling, Odisha',
      orgType: 'STATE_DEPT',
      stateCode: 'OD',
      status: 'ACTIVE',
    },
  })

  const centreRole = await prisma.role.upsert({
    where: { code: 'SIOS_CENTRE' },
    update: {},
    create: {
      code: 'SIOS_CENTRE',
      name: 'SIOS Centre Administrator',
      category: 'CENTRE',
      description: 'Study centre operator verifying student documents, issuing USID & managing centre profile.',
      isSystem: true,
      status: 'ACTIVE',
    },
  })

  const schoolType = await prisma.schoolType.findFirst({ orderBy: { id: 'asc' } })
  if (!schoolType) {
    res.status(500).json({ ok: false, error: 'School type master is not configured in SIOS.' })
    return
  }

  const pendingPasswordHash = await hash(randomBytes(24).toString('hex'))

  const created = await prisma.$transaction(async (tx) => {
    const now = new Date()
    const yy = String(now.getFullYear()).slice(-2)
    const mm = String(now.getMonth() + 1).padStart(2, '0')
    const centrePrefix = `C${yy}${mm}`

    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`sios_centre_${centrePrefix}`}))`
    const latest = await tx.school.findFirst({
      where: { centreCode: { startsWith: centrePrefix } },
      orderBy: { centreCode: 'desc' },
      select: { centreCode: true },
    })
    const lastSeq = latest?.centreCode ? Number.parseInt(latest.centreCode.slice(centrePrefix.length), 10) : 0
    const nextSeq = Number.isFinite(lastSeq) ? lastSeq + 1 : 1
    const centreCode = `${centrePrefix}${String(nextSeq).padStart(5, '0')}`

    const user = await tx.user.create({
      data: {
        email: normalizedEmail,
        username: centreCode.toLowerCase(),
        passwordHash: pendingPasswordHash,
        status: 'PENDING_VERIFICATION',
        mustChangePassword: true,
        profile: {
          create: {
            firstName,
            lastName,
            displayName: data.principalName.trim(),
            designation: 'SIOS Centre Administrator',
            phone: data.principalPhone,
            phoneEncrypted: encryptPii(data.principalPhone),
            mobilePhoneHash: phoneHash,
            language: data.language,
          },
        },
        memberships: {
          create: {
            organizationId: org.id,
            isPrimary: true,
            status: 'ACTIVE',
          },
        },
        roleAssignments: {
          create: {
            organizationId: org.id,
            roleId: centreRole.id,
            status: 'ACTIVE',
            scopes: {
              create: {
                geographicLevel: 'BLOCK',
                stateId: data.stateId,
                districtId: data.districtId,
                blockId: data.blockId,
              },
            },
          },
        },
      },
    })

    const school = await tx.school.create({
      data: {
        organizationId: org.id,
        udiseCode: data.udiseCode,
        centreCode,
        bseCode: data.bseCode ? data.bseCode.toUpperCase() : null,
        name: data.name,
        categoryId: data.categoryId,
        schoolTypeId: schoolType.id,
        managementType: data.managementType,
        stateId: data.stateId,
        districtId: data.districtId,
        blockId: data.blockId,
        addressLine: data.addressLine,
        pinCode: data.pinCode,
        principalName: data.principalName,
        principalPhone: data.principalPhone,
        principalEmail: normalizedEmail,
        coordinatorName: data.coordinatorName || null,
        coordinatorPhone: data.coordinatorPhone || null,
        headGovtIdType: data.headGovtIdType && rawGovtId ? data.headGovtIdType : null,
        headGovtIdMasked:
          data.headGovtIdType && rawGovtId
            ? data.headGovtIdType === 'AADHAAR'
              ? maskPii(rawGovtId)
              : rawGovtId
            : null,
        headGovtIdEncrypted: data.headGovtIdType && rawGovtId ? encryptPii(rawGovtId) : null,
        headGovtIdHash: data.headGovtIdType && rawGovtId ? hashPii(rawGovtId) : null,
        mediums: data.mediums,
        supportedGrades: data.offeredGradeIds.length > 0 ? data.offeredGradeIds : ['Grade 10'],
        readinessDetails: {
          classroomsCount: data.classroomsCount,
          seatingCapacity: data.seatingCapacity,
          hasComputerLab: data.hasComputerLab,
          computersCount: data.hasComputerLab ? data.computersCount : 0,
          internetType: data.internetType,
          powerBackup: data.powerBackup,
          offeredGradeIds: data.offeredGradeIds,
          offeredSubjectIds: data.offeredSubjectIds,
        } as Prisma.InputJsonValue,
        documents: {
          affiliationDocKey: data.affiliationDocKey,
          affiliationDocName: data.affiliationDocName || null,
          authLetterKey: data.authLetterKey || null,
          buildingPhotoKey: data.buildingPhotoKey,
        } as Prisma.InputJsonValue,
        customFields: (data.customFields ?? {}) as Prisma.InputJsonValue,
        readinessStatus: 'PARTIALLY_READY',
        status: 'DRAFT',
        createdBy: user.id,
      },
    })

    await tx.consentRecord.create({
      data: {
        userId: user.id,
        consentType: 'DPDP_2023_CENTRE_REGISTRATION',
        granted: true,
        policyVersion: '2026.1',
      },
    })

    return { user, school, centreCode }
  })

  await recordAuditEvent({
    req,
    module: 'auth',
    action: 'CENTRE_REGISTRATION_SUBMITTED',
    recordId: created.school.id,
    updatedValue: {
      centreCode: created.centreCode,
      udiseCode: data.udiseCode,
      name: data.name,
      districtId: data.districtId,
    },
  })

  res.status(201).json({
    ok: true,
    centreCode: created.centreCode,
    schoolId: created.school.id,
    status: 'PENDING_VERIFICATION',
    message: 'Study Centre application submitted for SIOS verification.',
  })
})

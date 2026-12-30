import { randomInt } from 'node:crypto'
import type { Prisma } from '@prisma/client'
import { hash } from 'argon2'
import { Router } from 'express'
import { z } from 'zod'
import { getObject } from '../lib/objectStorage.js'
import { decryptPii, decryptPiiWithAudit } from '../lib/piiCrypto.js'
import { prisma } from '../lib/prisma.js'
import { recordAuditEvent, requireAuth, requirePermission } from '../middleware/rbac.js'
import { sendTransactionalSms } from '../services/smsService.js'

export const approvalRouter = Router()

function mapApprovalStatus(studentStatus: string): 'PENDING' | 'APPROVED' | 'REJECTED' {
  if (studentStatus === 'ACTIVE') return 'APPROVED'
  if (studentStatus === 'ARCHIVED' || studentStatus === 'INACTIVE') return 'REJECTED'
  return 'PENDING'
}

function mapStudentApprovalStatus(
  studentStatus: string,
  customFields: unknown,
): 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED' {
  if (studentStatus === 'DRAFT') {
    const obj = (customFields && typeof customFields === 'object' ? customFields : {}) as Record<string, unknown>
    if (obj._isDraft === true) return 'DRAFT'
  }
  return mapApprovalStatus(studentStatus)
}

function mapCentreApprovalStatus(
  recordStatus: string,
  customFields?: unknown,
): 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED' {
  return mapStudentApprovalStatus(recordStatus, customFields)
}

const DEFAULT_ORG_ID = 'sios-odisha-default-org'

/**
 * GET /api/approvals/students - Paginated, sortable, filterable list of student applications.
 */
approvalRouter.get('/students', requireAuth, requirePermission('enrolment:view'), async (req, res) => {
  const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1)
  const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit ?? '10'), 10) || 10))
  const sortBy = String(req.query.sortBy ?? 'createdAt')
  const sortOrder: 'asc' | 'desc' = String(req.query.sortOrder ?? 'desc').toLowerCase() === 'asc' ? 'asc' : 'desc'
  const search = String(req.query.search ?? '').trim()
  const statusFilter = String(req.query.status ?? 'PENDING').toUpperCase()
  const includeDrafts = String(req.query.includeDrafts ?? '').toLowerCase() === 'true'
  const stateId = String(req.query.stateId ?? '').trim()
  const districtId = String(req.query.districtId ?? '').trim()
  const blockId = String(req.query.blockId ?? '').trim()
  const socialCategory = String(req.query.socialCategory ?? '').trim()

  const baseWhere: Prisma.StudentProfileWhereInput = {}
  if (stateId) baseWhere.stateId = stateId
  if (districtId) baseWhere.districtId = districtId
  if (blockId) baseWhere.blockId = blockId
  if (socialCategory) baseWhere.socialCategory = socialCategory

  if (search) {
    const matchingUsers = await prisma.user.findMany({
      where: {
        OR: [
          { email: { contains: search, mode: 'insensitive' } },
          {
            profile: {
              OR: [
                { firstName: { contains: search, mode: 'insensitive' } },
                { lastName: { contains: search, mode: 'insensitive' } },
                { displayName: { contains: search, mode: 'insensitive' } },
                { phone: { contains: search, mode: 'insensitive' } },
              ],
            },
          },
        ],
      },
      select: { id: true },
      take: 200,
    })
    const matchedUserIds = matchingUsers.map((u) => u.id)

    baseWhere.OR = [
      { usid: { contains: search, mode: 'insensitive' } },
      { studentCode: { contains: search, mode: 'insensitive' } },
      { cohortLabel: { contains: search, mode: 'insensitive' } },
      ...(matchedUserIds.length > 0 ? [{ userId: { in: matchedUserIds } }] : []),
    ]
  }

  const draftRows = await prisma.studentProfile.findMany({
    where: { ...baseWhere, status: 'DRAFT', customFields: { path: ['_isDraft'], equals: true } },
    select: { id: true },
  })
  const draftIds = draftRows.map((d) => d.id)

  const where: Prisma.StudentProfileWhereInput = { ...baseWhere }
  if (statusFilter === 'DRAFT') {
    where.id = { in: draftIds }
  } else if (statusFilter === 'PENDING') {
    where.status = 'DRAFT'
    if (draftIds.length > 0) where.id = { notIn: draftIds }
  } else if (statusFilter === 'APPROVED') {
    where.status = 'ACTIVE'
  } else if (statusFilter === 'REJECTED') {
    where.status = { in: ['ARCHIVED', 'INACTIVE'] }
  } else if (!includeDrafts && draftIds.length > 0) {
    where.id = { notIn: draftIds }
  }

  let orderBy: Prisma.StudentProfileOrderByWithRelationInput = { createdAt: sortOrder }
  if (sortBy === 'usid') {
    orderBy = { usid: sortOrder }
  } else if (sortBy === 'firstName') {
    orderBy = { cohortLabel: sortOrder }
  } else if (sortBy === 'district') {
    orderBy = { district: { name: sortOrder } }
  } else if (sortBy === 'status') {
    orderBy = { status: sortOrder }
  }

  const draftCount = draftIds.length
  const [total, pendingCount, approvedCount, rejectedCount, students] = await Promise.all([
    prisma.studentProfile.count({ where }),
    prisma.studentProfile.count({
      where: { ...baseWhere, status: 'DRAFT', ...(draftIds.length > 0 ? { id: { notIn: draftIds } } : {}) },
    }),
    prisma.studentProfile.count({ where: { ...baseWhere, status: 'ACTIVE' } }),
    prisma.studentProfile.count({ where: { ...baseWhere, status: { in: ['ARCHIVED', 'INACTIVE'] } } }),
    prisma.studentProfile.findMany({
      where,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
      include: {
        state: { select: { id: true, name: true } },
        district: { select: { id: true, name: true } },
        block: { select: { id: true, name: true } },
        identityDocuments: {
          select: {
            id: true,
            docCategory: true,
            docType: true,
            idNumberMasked: true,
            fileKey: true,
            fileName: true,
            verified: true,
          },
        },
        enrollments: {
          take: 1,
          orderBy: { createdAt: 'desc' },
          include: { school: { select: { id: true, name: true, udiseCode: true } } },
        },
      },
    }),
  ])

  const userIds = students.map((s) => s.userId).filter((id): id is string => Boolean(id))
  const users = userIds.length
    ? await prisma.user.findMany({
        where: { id: { in: userIds } },
        select: {
          id: true,
          email: true,
          status: true,
          profile: {
            select: {
              firstName: true,
              middleName: true,
              lastName: true,
              displayName: true,
              phone: true,
              avatarUrl: true,
            },
          },
        },
      })
    : []
  const userMap = new Map(users.map((u) => [u.id, u]))

  const items = students.map((s) => {
    const user = s.userId ? userMap.get(s.userId) : undefined
    const profile = user?.profile
    const fullName =
      profile?.displayName ||
      [profile?.firstName, profile?.middleName, profile?.lastName].filter(Boolean).join(' ') ||
      s.cohortLabel
    const customObj = (s.customFields && typeof s.customFields === 'object' ? s.customFields : {}) as Record<string, unknown>
    const approvalMeta = (customObj._approval && typeof customObj._approval === 'object' ? customObj._approval : null) as Record<string, unknown> | null

    return {
      id: s.id,
      userId: s.userId,
      usid: s.usid ?? s.studentCode,
      studentCode: s.studentCode,
      fullName,
      firstName: profile?.firstName ?? '',
      middleName: profile?.middleName ?? '',
      lastName: profile?.lastName ?? '',
      email: user?.email ?? '',
      phone: profile?.phone ?? '',
      avatarUrl: profile?.avatarUrl ?? null,
      gender: s.gender,
      dateOfBirth: s.dateOfBirth,
      socialCategory: s.socialCategory,
      isPwd: s.isPwd,
      pwdCategory: s.pwdCategory,
      fatherName: s.fatherName,
      motherName: s.motherName,
      guardianName: s.guardianName,
      addressLine: s.addressLine,
      state: s.state,
      district: s.district,
      block: s.block,
      pinCode: s.pinCode,
      courseLevel: s.courseLevel,
      lastQualification: s.lastQualification,
      preferredMedium: s.preferredMedium,
      approvalStatus: mapStudentApprovalStatus(s.status, s.customFields),
      recordStatus: s.status,
      userStatus: user?.status ?? null,
      assignedSchool: s.enrollments[0]?.school ?? null,
      approvalMeta,
      documentsCount: s.identityDocuments.length + (profile?.avatarUrl ? 1 : 0),
      documentTypes: [
        ...(profile?.avatarUrl ? ['PHOTO'] : []),
        ...s.identityDocuments.map((d) => d.docType),
      ],
      createdAt: s.createdAt,
    }
  })

  res.json({
    ok: true,
    items,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    counts: {
      draft: draftCount,
      pending: pendingCount,
      approved: approvedCount,
      rejected: rejectedCount,
      total: (includeDrafts ? draftCount : 0) + pendingCount + approvedCount + rejectedCount,
    },
  })
})

/**
 * POST /api/approvals/students/save - Save as Draft or update/submit a student application from internal portal.
 */
approvalRouter.post('/students/save', requireAuth, async (req, res) => {
  const schema = z.object({
    id: z.string().optional(),
    isDraft: z.boolean().default(true),
    firstName: z.string().trim().min(1, 'First name is required').max(80),
    middleName: z.string().trim().max(80).optional(),
    lastName: z.string().trim().max(80).optional().default(''),
    email: z.string().trim().optional().default(''),
    phone: z.string().trim().optional().default(''),
    dateOfBirth: z.string().trim().optional(),
    gender: z.string().trim().optional(),
    socialCategory: z.string().trim().optional(),
    isPwd: z.boolean().optional().default(false),
    pwdCategory: z.string().trim().optional(),
    fatherName: z.string().trim().optional(),
    motherName: z.string().trim().optional(),
    guardianName: z.string().trim().optional(),
    addressLine: z.string().trim().optional(),
    stateId: z.string().trim().optional(),
    districtId: z.string().trim().optional(),
    blockId: z.string().trim().optional(),
    pinCode: z.string().trim().optional(),
    courseLevel: z.string().trim().optional(),
    gradeId: z.string().trim().optional(),
    subjectIds: z.array(z.string().min(1)).max(30).optional(),
    lastQualification: z.string().trim().optional(),
    preferredMedium: z.string().trim().optional(),
    preferredSchoolId: z.string().trim().optional(),
    photoFileKey: z.string().trim().optional(),
    dpdpConsent: z.boolean().optional().default(false),
    customFields: z.record(z.unknown()).optional(),
  })

  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid student payload.' })
    return
  }

  const d = parsed.data
  const displayName = [d.firstName, d.middleName, d.lastName].filter(Boolean).join(' ')
  const authUserId = req.auth!.userId

  if (d.id) {
    const existing = await prisma.studentProfile.findUnique({ where: { id: d.id } })
    if (!existing) {
      res.status(404).json({ ok: false, error: 'Student application not found.' })
      return
    }
    if (existing.status === 'ACTIVE') {
      res.status(400).json({ ok: false, error: 'Approved students cannot be edited.' })
      return
    }

    const prevCustom = (existing.customFields && typeof existing.customFields === 'object'
      ? existing.customFields
      : {}) as Record<string, unknown>

    await prisma.$transaction(async (tx) => {
      if (existing.userId) {
        const updateEmail = d.email && d.email.includes('@') ? d.email.toLowerCase() : undefined
        if (updateEmail) {
          await tx.user.update({
            where: { id: existing.userId },
            data: { email: updateEmail },
          }).catch(() => null)
        }
        await tx.userProfile.upsert({
          where: { userId: existing.userId },
          update: {
            firstName: d.firstName,
            middleName: d.middleName || null,
            lastName: d.lastName || '',
            displayName,
            phone: d.phone || null,
            ...(d.photoFileKey ? { avatarUrl: d.photoFileKey } : {}),
          },
          create: {
            userId: existing.userId,
            firstName: d.firstName,
            middleName: d.middleName || null,
            lastName: d.lastName || '',
            displayName,
            phone: d.phone || null,
            avatarUrl: d.photoFileKey || null,
          },
        })
      }

      await tx.studentProfile.update({
        where: { id: existing.id },
        data: {
          cohortLabel: displayName,
          gender: d.gender || existing.gender,
          dateOfBirth: d.dateOfBirth ? new Date(d.dateOfBirth) : existing.dateOfBirth,
          socialCategory: d.socialCategory || existing.socialCategory,
          isPwd: d.isPwd,
          pwdCategory: d.isPwd ? d.pwdCategory || null : null,
          fatherName: d.fatherName ?? existing.fatherName,
          motherName: d.motherName ?? existing.motherName,
          guardianName: d.guardianName || null,
          addressLine: d.addressLine ?? existing.addressLine,
          stateId: d.stateId || existing.stateId,
          districtId: d.districtId || existing.districtId,
          blockId: d.blockId || existing.blockId,
          pinCode: d.pinCode || existing.pinCode,
          courseLevel: d.courseLevel || existing.courseLevel,
          lastQualification: d.lastQualification || existing.lastQualification,
          preferredMedium: d.preferredMedium || existing.preferredMedium,
          status: 'DRAFT',
          customFields: {
            ...prevCustom,
            ...(d.customFields ?? {}),
            ...(d.preferredSchoolId ? { _preferredSchoolId: d.preferredSchoolId } : {}),
            dpdpConsent: d.dpdpConsent,
            _isDraft: d.isDraft,
          } as Prisma.InputJsonValue,
        },
      })

      if (d.gradeId || d.subjectIds) {
        const targetGradeId = d.gradeId || 'grade-10'
        const gradeMappings = await tx.classSubjectMapping.findMany({
          where: { gradeId: targetGradeId, status: 'ACTIVE', subject: { status: 'ACTIVE' } },
          include: { subject: { include: { subjectType: { select: { code: true } } } } },
        })
        const compulsorySet = new Set(
          gradeMappings.filter((m) => m.subject.subjectType?.code === 'COMPULSORY').map((m) => m.subjectId),
        )
        const allSubjectIds = Array.from(new Set([...compulsorySet, ...(d.subjectIds ?? [])]))
        await tx.studentSubjectMapping.deleteMany({ where: { studentId: existing.id } })
        if (allSubjectIds.length > 0) {
          await tx.studentSubjectMapping.createMany({
            data: allSubjectIds.map((subjectId) => ({
              studentId: existing.id,
              gradeId: targetGradeId,
              subjectId,
              isCompulsory: compulsorySet.has(subjectId),
            })),
            skipDuplicates: true,
          })
        }
      }
    })

    await recordAuditEvent({
      req,
      module: 'student-enrolment',
      action: d.isDraft ? 'UPDATE_STUDENT_DRAFT' : 'UPDATE_STUDENT_APPLICATION',
      recordId: existing.id,
      updatedValue: { name: displayName, isDraft: d.isDraft },
    })

    res.json({
      ok: true,
      student: { id: existing.id, studentCode: existing.studentCode, usid: existing.usid },
      approvalStatus: d.isDraft ? 'DRAFT' : 'PENDING',
    })
    return
  }

  const studentRole = await prisma.role.findFirst({ where: { code: 'SIOS_LEARNER' } })
  const draftCode = `SIOS-DRF-${randomInt(100000, 999999)}`
  const safeEmail =
    d.email && d.email.includes('@')
      ? d.email.toLowerCase()
      : `draft.${Date.now()}.${randomInt(100, 999)}@sios.draft.local`
  const pwHash = await hash(`SiosDraft@${randomInt(1000, 9999)}`)

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: safeEmail,
        passwordHash: pwHash,
        status: 'PENDING_VERIFICATION',
        mustChangePassword: true,
        profile: {
          create: {
            firstName: d.firstName,
            middleName: d.middleName || null,
            lastName: d.lastName || '',
            displayName,
            phone: d.phone || null,
            avatarUrl: d.photoFileKey || null,
          },
        },
        ...(studentRole
          ? {
              roleAssignments: {
                create: {
                  roleId: studentRole.id,
                  organizationId: DEFAULT_ORG_ID,
                },
              },
            }
          : {}),
      },
    })
    const createdProfile = await tx.studentProfile.create({
      data: {
        userId: user.id,
        studentCode: draftCode,
        cohortLabel: displayName,
        gender: d.gender || null,
        dateOfBirth: d.dateOfBirth ? new Date(d.dateOfBirth) : null,
        socialCategory: d.socialCategory || null,
        isPwd: d.isPwd,
        pwdCategory: d.isPwd ? d.pwdCategory || null : null,
        fatherName: d.fatherName || null,
        motherName: d.motherName || null,
        guardianName: d.guardianName || null,
        addressLine: d.addressLine || null,
        stateId: d.stateId || null,
        districtId: d.districtId || null,
        blockId: d.blockId || null,
        pinCode: d.pinCode || null,
        courseLevel: d.courseLevel || 'SECONDARY_X',
        lastQualification: d.lastQualification || null,
        preferredMedium: d.preferredMedium || 'or',
        status: 'DRAFT',
        customFields: {
          ...(d.customFields ?? {}),
          ...(d.preferredSchoolId ? { _preferredSchoolId: d.preferredSchoolId } : {}),
          dpdpConsent: d.dpdpConsent,
          _isDraft: d.isDraft,
        } as Prisma.InputJsonValue,
      },
    })
    if (d.gradeId || (d.subjectIds && d.subjectIds.length > 0)) {
      const targetGradeId = d.gradeId || 'grade-10'
      const gradeMappings = await tx.classSubjectMapping.findMany({
        where: { gradeId: targetGradeId, status: 'ACTIVE', subject: { status: 'ACTIVE' } },
        include: { subject: { include: { subjectType: { select: { code: true } } } } },
      })
      const compulsorySet = new Set(
        gradeMappings.filter((m) => m.subject.subjectType?.code === 'COMPULSORY').map((m) => m.subjectId),
      )
      const allSubjectIds = Array.from(new Set([...compulsorySet, ...(d.subjectIds ?? [])]))
      if (allSubjectIds.length > 0) {
        await tx.studentSubjectMapping.createMany({
          data: allSubjectIds.map((subjectId) => ({
            studentId: createdProfile.id,
            gradeId: targetGradeId,
            subjectId,
            isCompulsory: compulsorySet.has(subjectId),
          })),
          skipDuplicates: true,
        })
      }
    }
    return createdProfile
  })

  await recordAuditEvent({
    req,
    module: 'student-enrolment',
    action: d.isDraft ? 'CREATE_STUDENT_DRAFT' : 'CREATE_STUDENT_APPLICATION',
    recordId: created.id,
    updatedValue: { name: displayName, studentCode: created.studentCode, isDraft: d.isDraft },
  })

  res.status(201).json({
    ok: true,
    student: { id: created.id, studentCode: created.studentCode, usid: created.usid },
    approvalStatus: d.isDraft ? 'DRAFT' : 'PENDING',
  })
})

/**
 * GET /api/approvals/students/:id - Detailed student application for verification drawer.
 */
approvalRouter.get('/students/:id', requireAuth, requirePermission('enrolment:view'), async (req, res) => {
  const id = String(req.params.id)
  const student = await prisma.studentProfile.findUnique({
    where: { id },
    include: {
      state: { select: { id: true, name: true, code: true } },
      district: { select: { id: true, name: true, code: true } },
      block: { select: { id: true, name: true, code: true } },
      identityDocuments: {
        orderBy: { createdAt: 'asc' },
      },
      enrollments: {
        take: 1,
        orderBy: { createdAt: 'desc' },
        include: { school: { select: { id: true, name: true, udiseCode: true } } },
      },
      subjectMappings: {
        include: {
          grade: { select: { id: true, code: true, name: true } },
          subject: {
            include: {
              category: { select: { name: true } },
              subjectType: { select: { code: true, name: true } },
            },
          },
        },
        orderBy: [{ isCompulsory: 'desc' }, { createdAt: 'asc' }],
      },
    },
  })

  if (!student) {
    res.status(404).json({ ok: false, error: 'Student application not found.' })
    return
  }

  const user = student.userId
    ? await prisma.user.findUnique({
        where: { id: student.userId },
        select: {
          id: true,
          email: true,
          status: true,
          createdAt: true,
          profile: true,
        },
      })
    : null

  const rawStudyCentres = await prisma.school.findMany({
    where: {
      status: 'ACTIVE',
      ...(student.stateId ? { stateId: student.stateId } : {}),
    },
    select: {
      id: true,
      name: true,
      udiseCode: true,
      districtId: true,
      blockId: true,
    },
    orderBy: { name: 'asc' },
    take: 200,
  })
  const studyCentres = rawStudyCentres
    .slice()
    .sort((a, b) => {
      const aMatch = student.districtId && a.districtId === student.districtId ? 0 : 1
      const bMatch = student.districtId && b.districtId === student.districtId ? 0 : 1
      return aMatch - bMatch || a.name.localeCompare(b.name)
    })
    .map(({ id, name, udiseCode, blockId }) => ({ id, name, udiseCode, blockId }))

  const customObj = (student.customFields && typeof student.customFields === 'object' ? student.customFields : {}) as Record<string, unknown>
  const { _approval, _preferredSchoolId, ...userCustomFields } = customObj
  const preferredSchool =
    !student.enrollments[0]?.school && typeof _preferredSchoolId === 'string' && _preferredSchoolId
      ? await prisma.school.findUnique({
          where: { id: _preferredSchoolId },
          select: { id: true, name: true, udiseCode: true },
        })
      : null

  let fullPhone = user?.profile?.phone ?? ''
  if (user?.profile?.phoneEncrypted) {
    try {
      fullPhone = decryptPii(user.profile.phoneEncrypted)
    } catch {
      // Fallback to stored phone field if decryption fails
    }
  }

  res.json({
    ok: true,
    student: {
      id: student.id,
      userId: student.userId,
      usid: student.usid ?? student.studentCode,
      studentCode: student.studentCode,
      fullName:
        user?.profile?.displayName ||
        [user?.profile?.firstName, user?.profile?.middleName, user?.profile?.lastName].filter(Boolean).join(' ') ||
        student.cohortLabel,
      firstName: user?.profile?.firstName ?? '',
      middleName: user?.profile?.middleName ?? '',
      lastName: user?.profile?.lastName ?? '',
      email: user?.email ?? '',
      phone: fullPhone,
      avatarUrl: user?.profile?.avatarUrl ?? null,
      gender: student.gender,
      dateOfBirth: student.dateOfBirth,
      socialCategory: student.socialCategory,
      isPwd: student.isPwd,
      pwdCategory: student.pwdCategory,
      fatherName: student.fatherName,
      motherName: student.motherName,
      guardianName: student.guardianName,
      addressLine: student.addressLine,
      state: student.state,
      district: student.district,
      block: student.block,
      pinCode: student.pinCode,
      courseLevel: student.courseLevel,
      lastQualification: student.lastQualification,
      preferredMedium: student.preferredMedium,
      customFields: userCustomFields,
      approvalMeta: _approval ?? null,
      approvalStatus: mapStudentApprovalStatus(student.status, student.customFields),
      assignedSchool: student.enrollments[0]?.school ?? preferredSchool ?? null,
      grade: student.subjectMappings[0]?.grade ?? null,
      subjects: student.subjectMappings.map((m) => ({
        id: m.subject.id,
        code: m.subject.code,
        name: m.subject.name,
        categoryName: m.subject.category?.name ?? null,
        subjectTypeName: m.subject.subjectType?.name ?? null,
        isCompulsory: m.isCompulsory,
      })),
      createdAt: student.createdAt,
      identityDocuments: student.identityDocuments.map((doc) => {
        const isAadhaar = doc.docType === 'AADHAAR'
        let displayNumber = doc.idNumberMasked
        if (!isAadhaar && doc.idNumberEncrypted) {
          try {
            displayNumber = decryptPii(doc.idNumberEncrypted)
          } catch {
            displayNumber = doc.idNumberMasked
          }
        }
        return {
          id: doc.id,
          docCategory: doc.docCategory,
          docType: doc.docType,
          idNumberMasked: displayNumber,
          hasEncryptedNumber: isAadhaar && Boolean(doc.idNumberEncrypted),
          fileKey: doc.fileKey,
          fileName: doc.fileName,
          mimeType: doc.mimeType,
          fileSize: doc.fileSize,
          verified: doc.verified,
          createdAt: doc.createdAt,
        }
      }),
    },
    studyCentres,
  })
})

/**
 * GET /api/approvals/document?key=... - Securely streams an uploaded student or centre document.
 */
approvalRouter.get('/document', requireAuth, async (req, res) => {
  const auth = req.auth!
  if (
    !auth.roleCodes.includes('SUPER_ADMIN') &&
    !auth.permissions.has('enrolment:view') &&
    !auth.permissions.has('schools:view')
  ) {
    res.status(403).json({ ok: false, error: 'Missing permission to view approval documents.' })
    return
  }
  const key = String(req.query.key ?? '').trim()
  if (!key || !key.startsWith('student-docs/')) {
    res.status(400).json({ ok: false, error: 'Invalid document key.' })
    return
  }

  try {
    const buffer = await getObject(key)
    const ext = key.split('.').pop()?.toLowerCase() ?? ''
    const mime =
      ext === 'pdf'
        ? 'application/pdf'
        : ext === 'png'
          ? 'image/png'
          : ext === 'webp'
            ? 'image/webp'
            : 'image/jpeg'
    res.setHeader('Content-Type', mime)
    res.setHeader('Content-Disposition', 'inline')
    res.setHeader('Cache-Control', 'private, max-age=300')
    res.send(buffer)
  } catch {
    res.status(404).json({ ok: false, error: 'Document file not found in storage.' })
  }
})

/**
 * POST /api/approvals/students/:id/decision - Approve or reject a pending student application.
 */
approvalRouter.post('/students/:id/decision', requireAuth, async (req, res) => {
  const auth = req.auth!
  const schema = z.object({
    decision: z.enum(['APPROVE', 'REJECT']),
    schoolId: z.string().trim().optional(),
    remark: z.string().trim().max(500).optional(),
  })

  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid decision payload.' })
    return
  }

  const { decision, schoolId, remark } = parsed.data
  const isSuperAdmin = auth.roleCodes.includes('SUPER_ADMIN')
  const requiredPerm = decision === 'APPROVE' ? 'enrolment:approve' : 'enrolment:reject'
  if (!isSuperAdmin && !auth.permissions.has(requiredPerm) && !auth.permissions.has('enrolment:approve')) {
    res.status(403).json({ ok: false, error: `Missing permission: ${requiredPerm}` })
    return
  }

  if (decision === 'REJECT' && (!remark || remark.trim().length < 3)) {
    res.status(400).json({ ok: false, error: 'Please provide a rejection or revision reason (at least 3 characters).' })
    return
  }

  const studentId = String(req.params.id)
  const student = await prisma.studentProfile.findUnique({
    where: { id: studentId },
  })
  if (!student) {
    res.status(404).json({ ok: false, error: 'Student application not found.' })
    return
  }

  const existingCustom = (student.customFields && typeof student.customFields === 'object' ? student.customFields : {}) as Record<string, unknown>

  if (decision === 'APPROVE') {
    const tempPassword = `Sios@${randomInt(100000, 999999)}`
    const passwordHash = await hash(tempPassword)

    let assignedSchoolName: string | null = null
    if (schoolId) {
      const school = await prisma.school.findUnique({ where: { id: schoolId }, select: { id: true, name: true } })
      if (!school) {
        res.status(400).json({ ok: false, error: 'Selected SIOS Study Centre does not exist.' })
        return
      }
      assignedSchoolName = school.name
    }

    await prisma.$transaction(async (tx) => {
      if (student.userId) {
        await tx.user.update({
          where: { id: student.userId },
          data: {
            status: 'ACTIVE',
            passwordHash,
            mustChangePassword: true,
            emailVerifiedAt: new Date(),
            passwordChangedAt: new Date(),
          },
        })
      }

      await tx.studentProfile.update({
        where: { id: student.id },
        data: {
          status: 'ACTIVE',
          customFields: {
            ...existingCustom,
            _approval: {
              status: 'APPROVED',
              remark: remark || 'Verified and approved by SIOS officer.',
              reviewedBy: auth.userId,
              reviewedAt: new Date().toISOString(),
              schoolId: schoolId || null,
              schoolName: assignedSchoolName,
            },
          } as Prisma.InputJsonValue,
        },
      })

      await tx.studentIdentityDocument.updateMany({
        where: { studentId: student.id },
        data: { verified: true },
      })

      if (schoolId) {
        const expectedGradeCode =
          student.courseLevel === 'SECONDARY_X'
            ? 'G10'
            : student.courseLevel === 'PREPARATORY'
              ? 'G9'
              : null
        const [activeSession, grade] = await Promise.all([
          tx.academicSession.findFirst({ where: { isCurrent: true }, orderBy: { startDate: 'desc' } }),
          (expectedGradeCode
            ? tx.grade.findFirst({ where: { code: expectedGradeCode } })
            : null) ?? tx.grade.findFirst({ orderBy: { displayOrder: 'desc' } }),
        ])
        if (activeSession && grade) {
          const existingEnroll = await tx.studentEnrollment.findFirst({
            where: { studentId: student.id, academicSessionId: activeSession.id },
          })
          if (!existingEnroll) {
            await tx.studentEnrollment.create({
              data: {
                studentId: student.id,
                schoolId,
                academicSessionId: activeSession.id,
                gradeId: grade.id,
                status: 'ACTIVE',
              },
            })
          } else if (existingEnroll.gradeId !== grade.id || existingEnroll.schoolId !== schoolId) {
            await tx.studentEnrollment.update({
              where: { id: existingEnroll.id },
              data: { gradeId: grade.id, schoolId, status: 'ACTIVE' },
            })
          }
        }
      }
    })

    await recordAuditEvent({
      req,
      module: 'student-approvals',
      action: 'STUDENT_APPROVAL_APPROVED',
      recordId: student.id,
      updatedValue: { usid: student.usid, schoolId: schoolId || null, remark: remark || null },
    })

    const studentUser = student.userId
      ? await prisma.user.findUnique({
          where: { id: student.userId },
          include: { profile: { select: { phone: true } } },
        })
      : null
    const usidFinal = student.usid ?? student.studentCode
    const studentPhone = studentUser?.profile?.phone?.trim()
    const smsResult = studentPhone
      ? await sendTransactionalSms(studentPhone, 'USID_ISSUED', {
          usid: usidFinal,
          password: tempPassword,
        }).catch(() => null)
      : null

    res.json({
      ok: true,
      status: 'APPROVED',
      usid: usidFinal,
      loginEmail: studentUser?.email ?? '',
      temporaryPassword: tempPassword,
      assignedSchoolName,
      smsResult,
    })
    return
  }

  // REJECT flow
  await prisma.$transaction(async (tx) => {
    if (student.userId) {
      await tx.user.update({
        where: { id: student.userId },
        data: { status: 'SUSPENDED' },
      })
    }
    await tx.studentProfile.update({
      where: { id: student.id },
      data: {
        status: 'ARCHIVED',
        customFields: {
          ...existingCustom,
          _approval: {
            status: 'REJECTED',
            remark: remark!.trim(),
            reviewedBy: auth.userId,
            reviewedAt: new Date().toISOString(),
          },
        } as Prisma.InputJsonValue,
      },
    })
  })

  await recordAuditEvent({
    req,
    module: 'student-approvals',
    action: 'STUDENT_APPROVAL_REJECTED',
    recordId: student.id,
    updatedValue: { usid: student.usid, remark: remark!.trim() },
  })

  res.json({
    ok: true,
    status: 'REJECTED',
    usid: student.usid ?? student.studentCode,
  })
})

/**
 * GET /api/approvals/centres - Paginated, sortable, filterable list of SIOS Study Centre applications.
 */
approvalRouter.get('/centres', requireAuth, requirePermission('schools:view'), async (req, res) => {
  const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1)
  const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit ?? '10'), 10) || 10))
  const sortBy = String(req.query.sortBy ?? 'createdAt')
  const sortOrder: 'asc' | 'desc' = String(req.query.sortOrder ?? 'desc').toLowerCase() === 'asc' ? 'asc' : 'desc'
  const search = String(req.query.search ?? '').trim()
  const statusFilter = String(req.query.status ?? 'PENDING').toUpperCase()
  const includeDrafts = String(req.query.includeDrafts ?? '').toLowerCase() === 'true'
  const stateId = String(req.query.stateId ?? '').trim()
  const districtId = String(req.query.districtId ?? '').trim()
  const blockId = String(req.query.blockId ?? '').trim()
  const managementType = String(req.query.managementType ?? '').trim()

  const baseWhere: Prisma.SchoolWhereInput = {
    centreCode: { not: null },
  }
  if (stateId) baseWhere.stateId = stateId
  if (districtId) baseWhere.districtId = districtId
  if (blockId) baseWhere.blockId = blockId
  if (managementType) baseWhere.managementType = managementType

  if (search) {
    baseWhere.OR = [
      { centreCode: { contains: search, mode: 'insensitive' } },
      { udiseCode: { contains: search, mode: 'insensitive' } },
      { name: { contains: search, mode: 'insensitive' } },
      { principalName: { contains: search, mode: 'insensitive' } },
      { principalEmail: { contains: search, mode: 'insensitive' } },
    ]
  }

  const draftRows = await prisma.school.findMany({
    where: { ...baseWhere, status: 'DRAFT', customFields: { path: ['_isDraft'], equals: true } },
    select: { id: true },
  })
  const draftIds = draftRows.map((d) => d.id)

  const where: Prisma.SchoolWhereInput = { ...baseWhere }
  if (statusFilter === 'DRAFT') {
    where.id = { in: draftIds }
  } else if (statusFilter === 'PENDING') {
    where.status = 'DRAFT'
    if (draftIds.length > 0) where.id = { notIn: draftIds }
  } else if (statusFilter === 'APPROVED') {
    where.status = 'ACTIVE'
  } else if (statusFilter === 'REJECTED') {
    where.status = { in: ['ARCHIVED', 'INACTIVE'] }
  } else if (!includeDrafts && draftIds.length > 0) {
    where.id = { notIn: draftIds }
  }

  let orderBy: Prisma.SchoolOrderByWithRelationInput = { createdAt: sortOrder }
  if (sortBy === 'name') {
    orderBy = { name: sortOrder }
  } else if (sortBy === 'udiseCode') {
    orderBy = { udiseCode: sortOrder }
  } else if (sortBy === 'district') {
    orderBy = { district: { name: sortOrder } }
  } else if (sortBy === 'status') {
    orderBy = { status: sortOrder }
  }

  const draftCount = draftIds.length
  const [total, pendingCount, approvedCount, rejectedCount, centres] = await Promise.all([
    prisma.school.count({ where }),
    prisma.school.count({
      where: { ...baseWhere, status: 'DRAFT', ...(draftIds.length > 0 ? { id: { notIn: draftIds } } : {}) },
    }),
    prisma.school.count({ where: { ...baseWhere, status: 'ACTIVE' } }),
    prisma.school.count({ where: { ...baseWhere, status: { in: ['ARCHIVED', 'INACTIVE'] } } }),
    prisma.school.findMany({
      where,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
      include: {
        category: { select: { id: true, name: true } },
        state: { select: { id: true, name: true } },
        district: { select: { id: true, name: true } },
        block: { select: { id: true, name: true } },
      },
    }),
  ])

  const items = centres.map((c) => {
    const readiness = (c.readinessDetails && typeof c.readinessDetails === 'object' ? c.readinessDetails : {}) as Record<string, unknown>
    return {
      id: c.id,
      centreCode: c.centreCode ?? c.udiseCode,
      udiseCode: c.udiseCode,
      bseCode: c.bseCode,
      name: c.name,
      category: c.category,
      managementType: c.managementType,
      mediums: c.mediums,
      principalName: c.principalName,
      principalPhone: c.principalPhone,
      principalEmail: c.principalEmail,
      state: c.state,
      district: c.district,
      block: c.block,
      pinCode: c.pinCode,
      classroomsCount: Number(readiness.classroomsCount ?? 0),
      seatingCapacity: Number(readiness.seatingCapacity ?? 0),
      approvalStatus: mapCentreApprovalStatus(c.status, c.customFields),
      recordStatus: c.status,
      createdAt: c.createdAt,
    }
  })

  res.json({
    ok: true,
    items,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    counts: {
      draft: draftCount,
      pending: pendingCount,
      approved: approvedCount,
      rejected: rejectedCount,
      total: (includeDrafts ? draftCount : 0) + pendingCount + approvedCount + rejectedCount,
    },
  })
})

/**
 * POST /api/approvals/centres/save - Save as Draft or update/submit a Study Centre from internal portal.
 */
approvalRouter.post('/centres/save', requireAuth, async (req, res) => {
  const schema = z.object({
    id: z.string().optional(),
    isDraft: z.boolean().default(true),
    name: z.string().trim().min(1, 'Centre / School name is required').max(180),
    udiseCode: z.string().trim().optional().default(''),
    bseCode: z.string().trim().optional(),
    categoryId: z.string().trim().optional(),
    managementType: z.string().trim().optional(),
    mediums: z.array(z.string()).optional().default(['Odia']),
    addressLine: z.string().trim().optional(),
    stateId: z.string().trim().optional(),
    districtId: z.string().trim().optional(),
    blockId: z.string().trim().optional(),
    pinCode: z.string().trim().optional(),
    principalName: z.string().trim().optional().default(''),
    principalPhone: z.string().trim().optional(),
    principalEmail: z.string().trim().optional(),
    coordinatorName: z.string().trim().optional(),
    coordinatorPhone: z.string().trim().optional(),
    classroomsCount: z.number().int().nonnegative().optional().default(0),
    seatingCapacity: z.number().int().nonnegative().optional().default(0),
    hasSmartBoard: z.boolean().optional().default(false),
    hasComputerLab: z.boolean().optional().default(false),
    hasInternet: z.boolean().optional().default(false),
    hasScienceLab: z.boolean().optional().default(false),
    hasLibrary: z.boolean().optional().default(false),
    offeredGradeIds: z.array(z.string().min(1)).optional().default([]),
    offeredSubjectIds: z.array(z.string().min(1)).optional().default([]),
  })

  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid centre payload.' })
    return
  }

  const d = parsed.data
  const authUserId = req.auth!.userId
  const readinessDetails = {
    classroomsCount: d.classroomsCount,
    seatingCapacity: d.seatingCapacity,
    hasSmartBoard: d.hasSmartBoard,
    hasComputerLab: d.hasComputerLab,
    hasInternet: d.hasInternet,
    hasScienceLab: d.hasScienceLab,
    hasLibrary: d.hasLibrary,
    coordinatorName: d.coordinatorName || null,
    coordinatorPhone: d.coordinatorPhone || null,
    offeredGradeIds: d.offeredGradeIds,
    offeredSubjectIds: d.offeredSubjectIds,
  }

  if (d.id) {
    const existing = await prisma.school.findUnique({ where: { id: d.id } })
    if (!existing) {
      res.status(404).json({ ok: false, error: 'Study Centre not found.' })
      return
    }
    if (existing.status === 'ACTIVE') {
      res.status(400).json({ ok: false, error: 'Approved Study Centres cannot be edited.' })
      return
    }

    const prevCustom = (existing.customFields && typeof existing.customFields === 'object'
      ? existing.customFields
      : {}) as Record<string, unknown>

    const updated = await prisma.school.update({
      where: { id: existing.id },
      data: {
        name: d.name,
        udiseCode: d.udiseCode || existing.udiseCode,
        bseCode: d.bseCode || null,
        categoryId: d.categoryId || existing.categoryId,
        managementType: d.managementType || existing.managementType,
        mediums: d.mediums.length > 0 ? d.mediums : existing.mediums,
        addressLine: d.addressLine ?? existing.addressLine,
        stateId: d.stateId || existing.stateId,
        districtId: d.districtId || existing.districtId,
        blockId: d.blockId || existing.blockId,
        pinCode: d.pinCode || existing.pinCode,
        principalName: d.principalName || existing.principalName,
        principalPhone: d.principalPhone || null,
        principalEmail: d.principalEmail || null,
        status: 'DRAFT',
        customFields: {
          ...prevCustom,
          _isDraft: d.isDraft,
        } as Prisma.InputJsonValue,
        readinessDetails: readinessDetails as Prisma.InputJsonValue,
        updatedBy: authUserId,
      },
    })

    await recordAuditEvent({
      req,
      module: 'school-registry',
      action: d.isDraft ? 'UPDATE_CENTRE_DRAFT' : 'UPDATE_CENTRE_APPLICATION',
      recordId: existing.id,
      updatedValue: { name: d.name, isDraft: d.isDraft },
    })

    res.json({
      ok: true,
      centre: { id: updated.id, centreCode: updated.centreCode ?? updated.udiseCode },
      approvalStatus: d.isDraft ? 'DRAFT' : 'PENDING',
    })
    return
  }

  const defaultState = await prisma.state.findFirst({ where: { code: 'OD' } })
  const fallbackDist = defaultState
    ? await prisma.district.findFirst({ where: { stateId: defaultState.id } })
    : null
  const fallbackBlock = fallbackDist
    ? await prisma.block.findFirst({ where: { districtId: fallbackDist.id } })
    : null
  const fallbackCategory = await prisma.schoolCategory.findFirst()
  const fallbackType = await prisma.schoolType.findFirst()

  const resolvedStateId = d.stateId || defaultState?.id
  const resolvedDistId = d.districtId || fallbackDist?.id
  const resolvedBlockId = d.blockId || fallbackBlock?.id
  const resolvedCatId = d.categoryId || fallbackCategory?.id
  const resolvedTypeId = fallbackType?.id

  if (!resolvedStateId || !resolvedDistId || !resolvedBlockId || !resolvedCatId || !resolvedTypeId) {
    res.status(400).json({ ok: false, error: 'Geographic state/district/block and category are required.' })
    return
  }

  const tempUdise = d.udiseCode || `21${randomInt(100000000, 999999999)}`
  const centreCode = `SIOS-CTR-${randomInt(100000, 999999)}`

  const created = await prisma.school.create({
    data: {
      organizationId: DEFAULT_ORG_ID,
      udiseCode: tempUdise,
      centreCode,
      bseCode: d.bseCode || null,
      name: d.name,
      categoryId: resolvedCatId,
      schoolTypeId: resolvedTypeId,
      managementType: d.managementType || 'STATE_GOVT',
      mediums: d.mediums.length > 0 ? d.mediums : ['Odia'],
      addressLine: d.addressLine || null,
      stateId: resolvedStateId,
      districtId: resolvedDistId,
      blockId: resolvedBlockId,
      pinCode: d.pinCode || null,
      principalName: d.principalName || 'To be assigned',
      principalPhone: d.principalPhone || null,
      principalEmail: d.principalEmail || null,
      status: 'DRAFT',
      customFields: {
        _isDraft: d.isDraft,
      } as Prisma.InputJsonValue,
      readinessDetails: readinessDetails as Prisma.InputJsonValue,
      createdBy: authUserId,
      updatedBy: authUserId,
    },
  })

  await recordAuditEvent({
    req,
    module: 'school-registry',
    action: d.isDraft ? 'CREATE_CENTRE_DRAFT' : 'CREATE_CENTRE_APPLICATION',
    recordId: created.id,
    updatedValue: { name: d.name, centreCode: created.centreCode, isDraft: d.isDraft },
  })

  res.status(201).json({
    ok: true,
    centre: { id: created.id, centreCode: created.centreCode ?? created.udiseCode },
    approvalStatus: d.isDraft ? 'DRAFT' : 'PENDING',
  })
})

/**
 * GET /api/approvals/centres/:id - Detailed Study Centre application for verification drawer.
 */
approvalRouter.get('/centres/:id', requireAuth, requirePermission('schools:view'), async (req, res) => {
  const id = String(req.params.id)
  const centre = await prisma.school.findUnique({
    where: { id },
    include: {
      category: { select: { id: true, name: true } },
      schoolType: { select: { id: true, name: true } },
      state: { select: { id: true, name: true } },
      district: { select: { id: true, name: true } },
      block: { select: { id: true, name: true } },
    },
  })

  if (!centre) {
    res.status(404).json({ ok: false, error: 'Study Centre application not found.' })
    return
  }

  const customObj = (centre.customFields && typeof centre.customFields === 'object' ? centre.customFields : {}) as Record<string, unknown>
  const { _approval, ...userCustomFields } = customObj

  const rdObj = (centre.readinessDetails && typeof centre.readinessDetails === 'object' ? centre.readinessDetails : {}) as Record<string, unknown>
  const offeredGradeIds = Array.isArray(rdObj.offeredGradeIds) ? rdObj.offeredGradeIds.filter((x): x is string => typeof x === 'string') : []
  const offeredSubjectIds = Array.isArray(rdObj.offeredSubjectIds) ? rdObj.offeredSubjectIds.filter((x): x is string => typeof x === 'string') : []
  const [offeredGrades, offeredSubjects] = await Promise.all([
    offeredGradeIds.length > 0
      ? prisma.grade.findMany({ where: { id: { in: offeredGradeIds } }, select: { id: true, code: true, name: true }, orderBy: { displayOrder: 'asc' } })
      : [],
    offeredSubjectIds.length > 0
      ? prisma.subject.findMany({
          where: { id: { in: offeredSubjectIds } },
          select: {
            id: true,
            code: true,
            name: true,
            category: { select: { name: true } },
            subjectType: { select: { code: true, name: true } },
            classMappings: {
              select: { grade: { select: { id: true, code: true, name: true } } },
            },
          },
          orderBy: { code: 'asc' },
        })
      : [],
  ])

  res.json({
    ok: true,
    centre: {
      id: centre.id,
      centreCode: centre.centreCode ?? centre.udiseCode,
      udiseCode: centre.udiseCode,
      bseCode: centre.bseCode,
      name: centre.name,
      category: centre.category,
      schoolType: centre.schoolType,
      managementType: centre.managementType,
      mediums: centre.mediums,
      addressLine: centre.addressLine,
      state: centre.state,
      district: centre.district,
      block: centre.block,
      pinCode: centre.pinCode,
      principalName: centre.principalName,
      principalPhone: centre.principalPhone,
      principalEmail: centre.principalEmail,
      coordinatorName: centre.coordinatorName,
      coordinatorPhone: centre.coordinatorPhone,
      headGovtIdType: centre.headGovtIdType,
      headGovtIdMasked: (() => {
        if (centre.headGovtIdType && centre.headGovtIdType !== 'AADHAAR' && centre.headGovtIdEncrypted) {
          try {
            return decryptPii(centre.headGovtIdEncrypted)
          } catch {
            // fallback to stored value
          }
        }
        return centre.headGovtIdMasked
      })(),
      hasEncryptedHeadId: Boolean(centre.headGovtIdEncrypted && centre.headGovtIdType === 'AADHAAR'),
      readinessDetails: centre.readinessDetails,
      offeredGrades,
      offeredSubjects: offeredSubjects.map((s) => ({
        id: s.id,
        code: s.code,
        name: s.name,
        categoryName: s.category?.name ?? null,
        subjectTypeCode: s.subjectType?.code ?? null,
        subjectTypeName: s.subjectType?.name ?? null,
        gradeNames: s.classMappings.map((m) => `${m.grade.name} (${m.grade.code})`),
      })),
      documents: centre.documents,
      customFields: userCustomFields,
      approvalMeta: _approval ?? null,
      approvalStatus: mapCentreApprovalStatus(centre.status, centre.customFields),
      createdAt: centre.createdAt,
    },
  })
})

/**
 * POST /api/approvals/centres/:id/decrypt - DPDP-audited decryption of Head/Coordinator Govt ID.
 */
approvalRouter.post('/centres/:id/decrypt', requireAuth, requirePermission('schools:view'), async (req, res) => {
  const id = String(req.params.id)
  const centre = await prisma.school.findUnique({ where: { id } })
  if (!centre || !centre.headGovtIdEncrypted) {
    res.status(404).json({ ok: false, error: 'Encrypted Head Govt ID not found.' })
    return
  }

  const plaintext = await decryptPiiWithAudit(prisma, {
    ciphertext: centre.headGovtIdEncrypted,
    actorUserId: req.auth!.userId,
    purpose: 'Study Centre approval verification by authorized SIOS officer',
    dataCategory: centre.headGovtIdType || 'HEAD_GOVT_ID',
  })

  res.json({ ok: true, id: centre.id, idType: centre.headGovtIdType, idNumber: plaintext })
})

/**
 * POST /api/approvals/centres/:id/decision - Approve or reject a pending Study Centre application.
 */
approvalRouter.post('/centres/:id/decision', requireAuth, async (req, res) => {
  const auth = req.auth!
  const isSuperAdmin = auth.roleCodes.includes('SUPER_ADMIN')
  if (!isSuperAdmin && !auth.permissions.has('schools:manage') && !auth.permissions.has('schools:edit')) {
    res.status(403).json({ ok: false, error: 'Missing permission: schools:manage' })
    return
  }

  const schema = z.object({
    decision: z.enum(['APPROVE', 'REJECT']),
    remark: z.string().trim().max(500).optional(),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid decision payload.' })
    return
  }

  const { decision, remark } = parsed.data
  if (decision === 'REJECT' && (!remark || remark.trim().length < 3)) {
    res.status(400).json({ ok: false, error: 'Please provide a rejection or revision reason (at least 3 characters).' })
    return
  }

  const centreId = String(req.params.id)
  const centre = await prisma.school.findUnique({ where: { id: centreId } })
  if (!centre) {
    res.status(404).json({ ok: false, error: 'Study Centre application not found.' })
    return
  }

  const existingCustom = (centre.customFields && typeof centre.customFields === 'object' ? centre.customFields : {}) as Record<string, unknown>

  const targetUser = centre.createdBy
    ? await prisma.user.findUnique({ where: { id: centre.createdBy }, select: { id: true, email: true } })
    : centre.principalEmail
      ? await prisma.user.findUnique({ where: { email: centre.principalEmail }, select: { id: true, email: true } })
      : null

  if (decision === 'APPROVE') {
    const tempPassword = `Sios@${randomInt(100000, 999999)}`
    const passwordHash = await hash(tempPassword)

    await prisma.$transaction(async (tx) => {
      if (targetUser) {
        await tx.user.update({
          where: { id: targetUser.id },
          data: {
            status: 'ACTIVE',
            passwordHash,
            mustChangePassword: true,
            emailVerifiedAt: new Date(),
            passwordChangedAt: new Date(),
          },
        })
      }

      await tx.school.update({
        where: { id: centre.id },
        data: {
          status: 'ACTIVE',
          readinessStatus: 'READY',
          updatedBy: auth.userId,
          customFields: {
            ...existingCustom,
            _approval: {
              status: 'APPROVED',
              remark: remark || 'Verified and approved by SIOS officer.',
              reviewedBy: auth.userId,
              reviewedAt: new Date().toISOString(),
            },
          } as Prisma.InputJsonValue,
        },
      })
    })

    await recordAuditEvent({
      req,
      module: 'centre-approvals',
      action: 'CENTRE_APPROVAL_APPROVED',
      recordId: centre.id,
      updatedValue: { centreCode: centre.centreCode, udiseCode: centre.udiseCode, remark: remark || null },
    })

    const centreCodeFinal = centre.centreCode ?? centre.udiseCode
    const loginEmailFinal = targetUser?.email ?? centre.principalEmail ?? ''
    const centrePhone = centre.principalPhone?.trim()
    const smsResult = centrePhone
      ? await sendTransactionalSms(centrePhone, 'CENTRE_APPROVED', {
          centreCode: centreCodeFinal,
          email: loginEmailFinal,
          password: tempPassword,
        }).catch(() => null)
      : null

    res.json({
      ok: true,
      status: 'APPROVED',
      centreCode: centreCodeFinal,
      loginEmail: loginEmailFinal,
      temporaryPassword: tempPassword,
      smsResult,
    })
    return
  }

  await prisma.$transaction(async (tx) => {
    if (targetUser) {
      await tx.user.update({
        where: { id: targetUser.id },
        data: { status: 'SUSPENDED' },
      })
    }

    await tx.school.update({
      where: { id: centre.id },
      data: {
        status: 'ARCHIVED',
        updatedBy: auth.userId,
        customFields: {
          ...existingCustom,
          _approval: {
            status: 'REJECTED',
            remark: remark!.trim(),
            reviewedBy: auth.userId,
            reviewedAt: new Date().toISOString(),
          },
        } as Prisma.InputJsonValue,
      },
    })
  })

  await recordAuditEvent({
    req,
    module: 'centre-approvals',
    action: 'CENTRE_APPROVAL_REJECTED',
    recordId: centre.id,
    updatedValue: { centreCode: centre.centreCode, udiseCode: centre.udiseCode, remark: remark!.trim() },
  })

  res.json({
    ok: true,
    status: 'REJECTED',
    centreCode: centre.centreCode ?? centre.udiseCode,
  })
})

import 'dotenv/config'
import { randomBytes } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import path from 'node:path'
import { hash } from 'argon2'
import { pilotIds as ids, unit } from '../src/sios/pilotContent.js'
import { openPilotDatabase } from '../src/sios/pilotDb.js'

const url = process.env.DATABASE_URL || process.env.SIOS_DATABASE_URL
if (!url) {
  throw new Error('Set DATABASE_URL in backend/.env to seed SIOS data.')
}
const db = openPilotDatabase(url)
const accounts = [
  { email: 'learner@sios.example', role: 'LEARNER', schoolId: ids.centreA },
  { email: 'centre@sios.example', role: 'CENTRE', schoolId: ids.centreA },
  { email: 'other-centre@sios.example', role: 'CENTRE', schoolId: ids.centreB },
  { email: 'teacher@sios.example', role: 'TEACHER', schoolId: ids.centreA },
  { email: 'reviewer@sios.example', role: 'STATE', schoolId: undefined },
]
const credentialPath = process.env.SIOS_CREDENTIALS_PATH ?? path.join(homedir(), 'learniq-sios-pilot-logins.txt')

try {
  const credentials = await Promise.all(accounts.map(async (account) => {
    const password = randomBytes(18).toString('base64url')
    return { ...account, password, passwordHash: await hash(password) }
  }))
  await db.$transaction(async (tx) => {
    const org = { id: ids.organization, code: 'SIOS-PILOT-OD', name: 'Odisha SIOS Pilot', orgType: 'STATE_DEPT' }
    await tx.organization.upsert({ where: { id: org.id }, create: org, update: {} })
    const country = await tx.country.upsert({ where: { code: 'IN' }, create: { code: 'IN', name: 'India' }, update: {} })
    const state = await tx.state.upsert({ where: { code: 'OD' }, create: { code: 'OD', name: 'Odisha', countryId: country.id }, update: {} })
    const district = await tx.district.upsert({ where: { code: 'SIOS-PILOT-DISTRICT' }, create: { code: 'SIOS-PILOT-DISTRICT', name: 'Synthetic pilot district', stateId: state.id }, update: {} })
    const block = await tx.block.upsert({ where: { code: 'SIOS-PILOT-BLOCK' }, create: { code: 'SIOS-PILOT-BLOCK', name: 'Synthetic pilot block', districtId: district.id }, update: {} })
    const category = await tx.schoolCategory.upsert({ where: { code: 'SIOS' }, create: { code: 'SIOS', name: 'Open Schooling Centre' }, update: {} })
    const type = await tx.schoolType.upsert({ where: { code: 'SIOS' }, create: { code: 'SIOS', name: 'Open Schooling Centre' }, update: {} })
    for (const [id, label] of [[ids.centreA, 'A'], [ids.centreB, 'B']]) {
      await tx.school.upsert({ where: { id }, update: {}, create: {
        id, name: `Synthetic Centre ${label}`, udiseCode: `SYNTHETIC-SIOS-${label}`, organizationId: org.id,
        stateId: state.id, districtId: district.id, blockId: block.id, categoryId: category.id,
        schoolTypeId: type.id, principalName: 'Synthetic operator', mediums: ['or'], supportedGrades: ['10'],
      } })
    }
    await tx.academicSession.upsert({ where: { id: ids.session }, update: {}, create: {
      id: ids.session, organizationId: org.id, code: 'PILOT-2026', name: 'Pilot 2026–27', isCurrent: true,
      startDate: new Date('2026-04-01'), endDate: new Date('2027-03-31'),
    } })
    await tx.grade.upsert({ where: { id: ids.grade }, update: {}, create: { id: ids.grade, code: 'SIOS-PILOT-10', name: 'Grade 10', displayOrder: 10, stage: 'SECONDARY' } })
    const subject = await tx.subject.upsert({ where: { code: 'SIOS-PILOT-MATH' }, create: { code: 'SIOS-PILOT-MATH', name: 'Mathematics' }, update: {} })
    await tx.course.upsert({ where: { id: ids.course }, update: {}, create: { id: ids.course, code: 'SIOS-PILOT-MATH10', title: 'Grade 10 Mathematics', subjectId: subject.id } })
    const section = await tx.courseSection.upsert({ where: { id: 'sios-pilot-section' }, update: {}, create: { id: 'sios-pilot-section', courseId: ids.course, sectionOrder: 1, title: 'ସରଳ ସମୀକରଣ' } })
    await tx.lesson.upsert({ where: { id: ids.lesson }, update: {}, create: { id: ids.lesson, courseSectionId: section.id, title: unit.title, lessonOrder: 1 } })
    await tx.assessment.upsert({ where: { id: ids.assessment }, update: {}, create: { id: ids.assessment, code: 'SIOS-PILOT-MATH10-U1', title: 'ସମୀକରଣ ଅଭ୍ୟାସ', assessmentType: 'FORMATIVE' } })
    await tx.siosUnit.upsert({ where: { lessonId: ids.lesson }, update: {}, create: { lessonId: ids.lesson, assessmentId: ids.assessment, language: 'or' } })
    for (const { email, role, schoolId, passwordHash } of credentials) {
      const user = await tx.user.upsert({ where: { email }, update: { passwordHash }, create: { email, passwordHash, status: 'ACTIVE' } })
      const code = `SIOS_${role}`
      const permission = await tx.role.upsert({ where: { code }, update: {}, create: { code, name: role, category: 'SIOS', organizationId: org.id } })
      const assignmentId = `sios-pilot-${user.id}`
      await tx.userRoleAssignment.upsert({ where: { id: assignmentId }, update: {}, create: {
        id: assignmentId, userId: user.id, organizationId: org.id, roleId: permission.id, scopes: {
          create: { schoolId, stateId: state.id, geographicLevel: schoolId ? 'SCHOOL' : 'STATE', gradeIds: [ids.grade], subjectIds: [subject.id], institutionalTypes: ['SIOS'] },
        },
      } })
      await tx.refreshSession.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } })
      if (role === 'LEARNER') {
        await tx.studentProfile.upsert({ where: { userId: user.id }, update: {}, create: {
          userId: user.id, studentCode: 'SYNTHETIC-SIOS-LEARNER-01', cohortLabel: 'Synthetic Learner 01', homeLanguage: 'or',
        } })
      }
    }
  })
  await writeFile(credentialPath, credentials.map(({ email, password }) => `${email} ${password}\n`).join(''), { mode: 0o600 })
  console.log(`Synthetic pilot accounts saved to ${credentialPath}`)
} finally {
  await db.$disconnect()
}

import { describe, expect, it } from 'vitest'
import { RFP_PERMISSIONS, RFP_ROLES } from '../src/config/rbacCatalog.js'
import { validateAttendanceDateAgainstSession } from '../src/routes/manualAttendanceRoutes.js'

describe('Manual Attendance RBAC & Date Validation', () => {
  it('defines attendance:view, attendance:create, attendance:edit, attendance:export permissions', () => {
    const codes = RFP_PERMISSIONS.filter((p) => p.module === 'attendance').map((p) => p.code)
    expect(codes).toEqual(['attendance:view', 'attendance:create', 'attendance:edit', 'attendance:export'])
  })

  it('grants attendance marking permissions to centre/admin/teacher roles and not students', () => {
    for (const id of ['super-admin', 'department', 'district-nodal', 'block-nodal', 'school', 'teacher']) {
      const role = RFP_ROLES.find((r) => r.id === id)
      expect(role, `Missing role ${id}`).toBeDefined()
      expect(role!.permissions).toContain('attendance:create')
      expect(role!.permissions).toContain('attendance:edit')
    }
    const student = RFP_ROLES.find((r) => r.id === 'student')!
    expect(student.permissions).not.toContain('attendance:create')
    expect(student.permissions).not.toContain('attendance:edit')
  })

  it('validates attendance date against future dates and academic session bounds', () => {
    const session = {
      startDate: new Date('2026-04-01T00:00:00.000Z'),
      endDate: new Date('2027-03-31T00:00:00.000Z'),
    }

    expect(validateAttendanceDateAgainstSession('2026-12-30', session)).toBeNull()
    expect(validateAttendanceDateAgainstSession('2026-03-15', session)).toContain('before academic session start date')
    expect(validateAttendanceDateAgainstSession('2099-01-01', session)).toContain('future')
    expect(
      validateAttendanceDateAgainstSession('2026-12-30', {
        startDate: new Date('2026-04-01T00:00:00.000Z'),
        endDate: new Date('2026-12-20T00:00:00.000Z'),
      }),
    ).toContain('after academic session end date')
  })
})

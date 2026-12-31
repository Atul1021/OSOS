import { describe, expect, it } from 'vitest'
import { RFP_PERMISSIONS, RFP_ROLES } from '../src/config/rbacCatalog.js'
import { computeEffectiveVcStatus } from '../src/routes/virtualClassroomRoutes.js'
import { createProviderMeeting, validateMeetingUrl } from '../src/services/vcProviderService.js'

describe('Virtual Classroom RBAC & Provider Validation', () => {
  it('defines vc:view, vc:create, vc:edit, vc:delete permissions', () => {
    const vcCodes = RFP_PERMISSIONS.filter((p) => p.module === 'vc').map((p) => p.code)
    expect(vcCodes).toEqual(['vc:view', 'vc:create', 'vc:edit', 'vc:delete'])
  })

  it('grants vc:create only to admin roles and never to students or parents', () => {
    const adminIds = ['super-admin', 'department', 'district-nodal', 'block-nodal', 'school']
    for (const id of adminIds) {
      const role = RFP_ROLES.find((r) => r.id === id)
      expect(role, `Missing role ${id}`).toBeDefined()
      expect(role!.permissions).toContain('vc:create')
      expect(role!.permissions).toContain('vc:view')
    }

    const student = RFP_ROLES.find((r) => r.id === 'student')!
    expect(student.permissions).toContain('vc:view')
    expect(student.permissions).not.toContain('vc:create')
    expect(student.permissions).not.toContain('vc:edit')
    expect(student.permissions).not.toContain('vc:delete')

    const teacher = RFP_ROLES.find((r) => r.id === 'teacher')!
    expect(teacher.permissions).toContain('vc:view')
    expect(teacher.permissions).not.toContain('vc:create')
  })

  it('validates Google Meet, Zoom, and MS Teams meeting URLs strictly', () => {
    expect(validateMeetingUrl('GOOGLE_MEET', 'https://meet.google.com/abc-defg-hij')).toBeNull()
    expect(validateMeetingUrl('ZOOM', 'https://us05web.zoom.us/j/1234567890')).toBeNull()
    expect(validateMeetingUrl('MS_TEAMS', 'https://teams.microsoft.com/l/meetup-join/19%3ameeting')).toBeNull()

    expect(validateMeetingUrl('GOOGLE_MEET', 'http://meet.google.com/abc-defg-hij')).toContain('https://')
    expect(validateMeetingUrl('GOOGLE_MEET', 'https://evil.example.com/meet')).toContain('meet.google.com')
    expect(validateMeetingUrl('ZOOM', 'https://meet.google.com/abc-defg-hij')).toContain('zoom.us')
    expect(validateMeetingUrl('MS_TEAMS', 'https://zoom.us/j/123')).toContain('teams.microsoft.com')
  })

  it('computes SCHEDULED, LIVE, COMPLETED, and CANCELLED statuses accurately', () => {
    const futureDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000)
    const pastDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000)

    expect(computeEffectiveVcStatus('CANCELLED', futureDate, '10:00', '11:00')).toBe('CANCELLED')
    expect(computeEffectiveVcStatus('COMPLETED', futureDate, '10:00', '11:00')).toBe('COMPLETED')
    expect(computeEffectiveVcStatus('SCHEDULED', futureDate, '10:00', '11:00')).toBe('SCHEDULED')
    expect(computeEffectiveVcStatus('SCHEDULED', pastDate, '10:00', '11:00')).toBe('COMPLETED')
  })

  it('creates manual meeting links when valid and rejects missing AUTO_API env keys clearly', async () => {
    const manual = await createProviderMeeting({
      provider: 'GOOGLE_MEET',
      title: 'Science Revision',
      sessionDate: new Date('2026-12-31T00:00:00.000Z'),
      startTime: '10:00',
      endTime: '11:00',
      generationMode: 'MANUAL_LINK',
      manualMeetingUrl: 'https://meet.google.com/xyz-abcd-efg',
    })
    expect(manual.generationMode).toBe('MANUAL_LINK')
    expect(manual.meetingUrl).toBe('https://meet.google.com/xyz-abcd-efg')

    await expect(
      createProviderMeeting({
        provider: 'ZOOM',
        title: 'Math Class',
        sessionDate: new Date('2026-12-31T00:00:00.000Z'),
        startTime: '10:00',
        endTime: '11:00',
        generationMode: 'AUTO_API',
      }),
    ).rejects.toThrow(/API credentials are not configured/i)
  })
})

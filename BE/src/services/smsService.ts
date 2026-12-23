import { prisma } from '../lib/prisma.js'

export type SmsTemplateId =
  | 'OTP'
  | 'LOGIN_OTP'
  | 'FORGOT_PASSWORD_OTP'
  | 'USID_ISSUED'
  | 'STUDENT_REGISTERED'
  | 'CENTRE_REGISTERED'
  | 'CENTRE_APPROVED'
  | 'ACTION_PENDING'
  | 'TICKET_UPDATE'

export interface SmsTemplateConfig {
  id: SmsTemplateId
  title: string
  description: string
  active: boolean
  dltTemplateId: string
  gatewayTemplateName: string
  text: string
  variablesHint: string
}

export interface SmsGatewayConfig {
  enabled: boolean
  provider: 'sandbox' | 'custom_http' | 'nic_dlt'
  gatewayUsername: string
  senderId: string
  apiKey: string
  endpointUrl: string
  serviceType: string
  entityId: string
  twoFactorEnabled: boolean
  templates: SmsTemplateConfig[]
}

export const DEFAULT_SMS_TEMPLATES: SmsTemplateConfig[] = [
  {
    id: 'USID_ISSUED',
    title: 'Student Approved & USID Issued',
    description: 'Sent to learner when application is approved with USID & temporary password',
    active: true,
    dltTemplateId: '1107168923400001',
    gatewayTemplateName: 'SIOS_USID_ISSUED',
    text: '[SIOS Odisha] Congratulations! Your enrolment is approved. USID: {#var#}, Temp Password: {#var#}. Login at sios.odisha.gov.in.',
    variablesHint: '{#var#} = USID, {#var#} = Temporary Password',
  },
  {
    id: 'CENTRE_APPROVED',
    title: 'Study Centre Approved & Activated',
    description: 'Sent to Principal / Head when Study Centre is approved with Centre Code & login credentials',
    active: true,
    dltTemplateId: '1107168923400002',
    gatewayTemplateName: 'SIOS_CENTRE_APPROVED',
    text: '[SIOS Odisha] Study Centre {#var#} approved. Login Email: {#var#}, Temp Password: {#var#}.',
    variablesHint: '{#var#} = Centre Code, {#var#} = Login Email, {#var#} = Temporary Password',
  },
  {
    id: 'LOGIN_OTP',
    title: 'Login OTP (2FA)',
    description: 'Sent when a user signs in with Two-Factor Authentication enabled',
    active: true,
    dltTemplateId: '1477179488982931497',
    gatewayTemplateName: 'SIOS_LOGIN_OTP',
    text: '{#var#} is your OTP for {#var#} on SIOS Odisha Portal. Valid for {#var#} minutes. Do not share it with anyone.',
    variablesHint: '{#var#} = OTP Code (6 digits), {#var#} = Purpose (e.g. Login), {#var#} = Validity in Minutes',
  },
  {
    id: 'STUDENT_REGISTERED',
    title: 'Student Application Received',
    description: 'Sent to learner upon submitting SIOS Open School registration',
    active: true,
    dltTemplateId: '1107168923400003',
    gatewayTemplateName: 'SIOS_STUDENT_REG',
    text: '[SIOS Odisha] Application {#var#} received for {#var#}. Pending SIOS verification.',
    variablesHint: '{#var#} = Application Code, {#var#} = Learner Name',
  },
  {
    id: 'CENTRE_REGISTERED',
    title: 'Study Centre Registration Received',
    description: 'Sent to Principal when a new Study Centre application is submitted',
    active: true,
    dltTemplateId: '1107168923400004',
    gatewayTemplateName: 'SIOS_CENTRE_REG',
    text: '[SIOS Odisha] Study Centre application {#var#} received for {#var#}. Pending Directorate verification.',
    variablesHint: '{#var#} = Centre Ref, {#var#} = Centre Name',
  },
  {
    id: 'FORGOT_PASSWORD_OTP',
    title: 'Forgot Password OTP',
    description: 'Sent when user requests password recovery',
    active: true,
    dltTemplateId: '1107168923400005',
    gatewayTemplateName: 'SIOS_RESET_OTP',
    text: '[SIOS Odisha] Your password reset OTP is {#var#}. Valid for 10 minutes.',
    variablesHint: '{#var#} = OTP Code (6 digits)',
  },
  {
    id: 'TICKET_UPDATE',
    title: 'Helpdesk Ticket Update',
    description: 'Sent when a grievance / helpdesk ticket status changes',
    active: false,
    dltTemplateId: '',
    gatewayTemplateName: 'SIOS_TICKET_UPDATE',
    text: '[SIOS Helpdesk] Ticket {#var#} status updated to {#var#}.',
    variablesHint: '{#var#} = Ticket Number, {#var#} = Status',
  },
]

export const DEFAULT_SMS_CONFIG: SmsGatewayConfig = {
  enabled: true,
  provider: 'sandbox',
  gatewayUsername: 'sios-odisha-sms',
  senderId: 'SIOSOD',
  apiKey: '',
  endpointUrl: process.env.SMS_GATEWAY_URL?.trim() || 'https://smsgw.odisha.gov.in/api/v1/sendmsg',
  serviceType: 'singlemsg',
  entityId: '1101598760000045123',
  twoFactorEnabled: false,
  templates: DEFAULT_SMS_TEMPLATES,
}

export interface SmsDispatchResult {
  ok: boolean
  skipped?: boolean
  messageId: string
  template: SmsTemplateId
  mobileMasked: string
  dndBypass: true
  provider: 'gateway-rest' | 'sandbox-log'
  dispatchedAt: string
  messagePreview?: string
}

export function maskMobile(mobile: string): string {
  const digits = mobile.replace(/\D/g, '')
  if (digits.length < 4) return '****'
  return `${'*'.repeat(Math.max(0, digits.length - 4))}${digits.slice(-4)}`
}

export async function getSmsConfig(): Promise<SmsGatewayConfig> {
  try {
    const rec = await prisma.registrationFormConfig.findUnique({ where: { formType: 'SMS' } })
    if (rec?.fields && typeof rec.fields === 'object' && !Array.isArray(rec.fields)) {
      const raw = rec.fields as Partial<SmsGatewayConfig>
      const savedTemplates = Array.isArray(raw.templates) ? raw.templates : []
      const mergedTemplates = DEFAULT_SMS_TEMPLATES.map((def) => {
        const match = savedTemplates.find((t) => t.id === def.id)
        return match ? { ...def, ...match } : def
      })
      return {
        ...DEFAULT_SMS_CONFIG,
        ...raw,
        templates: mergedTemplates,
      }
    }
  } catch {
    // Fall back to defaults if DB unavailable
  }
  return DEFAULT_SMS_CONFIG
}

function renderTemplateText(template: SmsTemplateConfig, variables: Record<string, string>): string {
  const orderedValues = Object.values(variables)
  let idx = 0
  let text = template.text.replace(/\{#var#\}/g, () => {
    const val = orderedValues[idx] ?? ''
    idx += 1
    return val
  })
  for (const [k, v] of Object.entries(variables)) {
    text = text.replaceAll(`{{${k}}}`, v ?? '')
  }
  return text
}

/**
 * Sends a transactional SMS (DND-bypass route) using configured SIOS templates.
 * Respects SMS Gateway & template active flags stored in RegistrationFormConfig ('SMS').
 */
export async function sendTransactionalSms(
  mobile: string,
  template: SmsTemplateId,
  variables: Record<string, string>,
): Promise<SmsDispatchResult> {
  const cfg = await getSmsConfig()
  const tpl = cfg.templates.find((t) => t.id === template) ?? DEFAULT_SMS_TEMPLATES[0]
  const mobileMasked = maskMobile(mobile)
  const dispatchedAt = new Date().toISOString()

  if (!cfg.enabled || !tpl.active) {
    return {
      ok: true,
      skipped: true,
      messageId: `skip-sms-${Date.now()}`,
      template,
      mobileMasked,
      dndBypass: true,
      provider: 'sandbox-log',
      dispatchedAt,
    }
  }

  const body = renderTemplateText(tpl, variables)
  const gatewayUrl = cfg.endpointUrl?.trim() || process.env.SMS_GATEWAY_URL?.trim()
  const gatewayKey = cfg.apiKey?.trim() || process.env.SMS_GATEWAY_KEY?.trim()

  let provider: 'gateway-rest' | 'sandbox-log' = 'sandbox-log'
  let messageId = `sim-sms-${Date.now()}`

  if (cfg.provider !== 'sandbox' && gatewayUrl && gatewayKey) {
    const res = await fetch(gatewayUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${gatewayKey}`,
      },
      body: JSON.stringify({
        to: mobile,
        senderId: cfg.senderId,
        entityId: cfg.entityId,
        dltTemplateId: tpl.dltTemplateId,
        templateId: tpl.gatewayTemplateName || template,
        serviceType: cfg.serviceType,
        message: body,
        route: 'TRANSACTIONAL_DND_BYPASS',
      }),
    })
    if (!res.ok) {
      throw new Error(`SMS gateway responded with ${res.status}`)
    }
    provider = 'gateway-rest'
    messageId = `sms-${Date.now()}`
  }

  try {
    await prisma.auditLog.create({
      data: {
        activeRole: 'SYSTEM',
        module: 'sms',
        action: `SMS_${template}`,
        recordId: messageId,
        updatedValue: {
          template,
          mobileMasked,
          provider,
          senderId: cfg.senderId,
          dltTemplateId: tpl.dltTemplateId,
          messagePreview: body,
          dispatchedAt,
        },
      },
    })
  } catch {
    // Non-blocking audit log
  }

  return {
    ok: true,
    messageId,
    template,
    mobileMasked,
    dndBypass: true,
    provider,
    dispatchedAt,
    messagePreview: body,
  }
}

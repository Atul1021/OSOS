export type EmailTemplateId = 'USID_ISSUED' | 'TICKET_UPDATE' | 'PASSWORD_ALERT' | 'GENERAL_NOTICE'

export interface EmailDispatchResult {
  ok: boolean
  messageId: string
  template: EmailTemplateId
  recipientMasked: string
  provider: 'smtp-webhook' | 'sandbox-log'
  dispatchedAt: string
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@')
  if (!local || !domain) return '***'
  const visible = local.slice(0, 2)
  return `${visible}${'*'.repeat(Math.max(2, local.length - 2))}@${domain}`
}

/**
 * Sends a transactional email for SIOS Odisha notifications.
 * Uses EMAIL_WEBHOOK_URL + EMAIL_API_KEY when configured, or logs locally in sandbox mode.
 */
export async function sendTransactionalEmail(
  to: string,
  subject: string,
  body: string,
  template: EmailTemplateId = 'GENERAL_NOTICE',
): Promise<EmailDispatchResult> {
  const webhookUrl = process.env.EMAIL_WEBHOOK_URL?.trim()
  const apiKey = process.env.EMAIL_API_KEY?.trim()

  if (webhookUrl && apiKey) {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM ?? 'noreply@sios.odisha.gov.in',
        to,
        subject: `[SIOS Odisha] ${subject}`,
        text: body,
        template,
      }),
    })
    if (!res.ok) {
      throw new Error(`Email gateway responded with ${res.status}`)
    }
    return {
      ok: true,
      messageId: `email-${Date.now()}`,
      template,
      recipientMasked: maskEmail(to),
      provider: 'smtp-webhook',
      dispatchedAt: new Date().toISOString(),
    }
  }

  return {
    ok: true,
    messageId: `sim-email-${Date.now()}`,
    template,
    recipientMasked: maskEmail(to),
    provider: 'sandbox-log',
    dispatchedAt: new Date().toISOString(),
  }
}

import { createHash } from 'node:crypto'
import nodemailer from 'nodemailer'
import WebsiteSettings, { initializeWebsiteSettings } from '../models/WebsiteSettings.js'
import { decryptSettingSecret } from '../utils/settingsCrypto.js'
import { createHttpError } from '../utils/adminRequest.js'

let cachedTransporter
let cachedTransporterKey

function getEnvironmentSmtpConfig() {
  const host = process.env.SMTP_HOST || process.env.MAIL_HOST
  const port = Number(process.env.SMTP_PORT || process.env.MAIL_PORT)
  const username = process.env.SMTP_USER || process.env.MAIL_USERNAME
  const password = process.env.SMTP_PASS || process.env.MAIL_PASSWORD
  const encryption = (process.env.SMTP_ENCRYPTION || process.env.MAIL_ENCRYPTION || 'tls').toLowerCase()

  if (!host || !Number.isInteger(port) || port < 1 || port > 65535 || !username || !password) {
    throw createHttpError(503, 'Configure a valid SMTP host, port, username, and password before requesting email.')
  }

  return {
    host,
    port,
    username,
    password,
    encryption: ['tls', 'ssl', 'none'].includes(encryption) ? encryption : 'tls',
    fromEmail: process.env.SMTP_FROM || process.env.MAIL_FROM || username,
    fromName: 'Kiya Learning',
  }
}

export async function getSmtpConfig({ requireStored = false } = {}) {
  const settings = await initializeWebsiteSettings()
  const email = settings.email
  const hasStoredSmtpSettings = Boolean(
    email.smtpHost || email.smtpUsername || email.smtpPasswordEncrypted,
  )

  if (!hasStoredSmtpSettings) {
    if (requireStored) {
      throw createHttpError(400, 'Save the SMTP connection settings before sending a test email.')
    }
    return getEnvironmentSmtpConfig()
  }

  const password = decryptSettingSecret(email.smtpPasswordEncrypted)
  if (!email.smtpHost || !email.smtpUsername || !password) {
    throw createHttpError(400, 'Complete the SMTP host, username, and password before sending email.')
  }

  return {
    host: email.smtpHost,
    port: email.smtpPort,
    username: email.smtpUsername,
    password,
    encryption: email.encryptionType,
    fromEmail: email.fromEmail || email.smtpUsername,
    fromName: email.fromName || 'Kiya Learning',
  }
}

function getTransporter(config) {
  const cacheKey = createHash('sha256')
    .update([
      config.host,
      config.port,
      config.username,
      config.password,
      config.encryption,
    ].join('\0'))
    .digest('hex')

  if (!cachedTransporter || cachedTransporterKey !== cacheKey) {
    if (cachedTransporter) cachedTransporter.close()
    cachedTransporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.encryption === 'ssl' || config.port === 465,
      requireTLS: config.encryption === 'tls',
      auth: { user: config.username, pass: config.password },
    })
    cachedTransporterKey = cacheKey
  }

  return cachedTransporter
}

function getFromAddress(config) {
  return config.fromEmail.includes('<')
    ? config.fromEmail
    : { name: config.fromName, address: config.fromEmail }
}

export async function sendVerificationCode(email, code) {
  const config = await getSmtpConfig()
  await getTransporter(config).sendMail({
    from: getFromAddress(config),
    to: email,
    subject: 'Your Kiya Learning verification code',
    text: `Your email verification code is ${code}. It expires in 10 minutes. If you did not request this, you can ignore this email.`,
    html: `<div style="font-family:Arial,sans-serif;color:#202124;max-width:520px;margin:0 auto;padding:32px"><h1 style="font-size:22px">Verify your email</h1><p>Enter this code to finish creating your Kiya Learning account:</p><p style="font-size:32px;font-weight:700;letter-spacing:8px;color:#df252b">${code}</p><p>This code expires in 10 minutes. If you did not request it, you can ignore this email.</p></div>`,
  })
}

export async function sendSettingsTestEmail(recipient) {
  const config = await getSmtpConfig({ requireStored: true })
  const transporter = getTransporter(config)
  try {
    await transporter.verify()
    await transporter.sendMail({
      from: getFromAddress(config),
      to: recipient,
      subject: 'Kiya Learning SMTP test',
      text: 'Your Website Settings SMTP connection is working.',
    })
  } catch {
    throw createHttpError(
      502,
      'SMTP verification or test delivery failed. Check the saved server, port, encryption, credentials, and network access.',
    )
  }
}

export async function sendAdminSettingsNotification(kind, { subject, text }) {
  const settings = await WebsiteSettings.findOne({ singletonKey: 'website' })
  if (!settings?.notifications.emailNotifications) return false
  if (kind === 'registration' && !settings.notifications.newStudentRegistrationNotification) return false
  if (kind === 'testSubmission' && !settings.notifications.testSubmissionNotification) return false

  const recipient = settings.notifications.adminNotificationEmail
  if (!recipient) return false

  const config = await getSmtpConfig()
  await getTransporter(config).sendMail({
    from: getFromAddress(config),
    to: recipient,
    subject,
    text,
  })
  return true
}

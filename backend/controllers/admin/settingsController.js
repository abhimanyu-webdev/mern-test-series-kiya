import { createHttpError } from '../../utils/adminRequest.js'
import { initializeWebsiteSettings } from '../../models/WebsiteSettings.js'
import { encryptSettingSecret } from '../../utils/settingsCrypto.js'
import {
  getVerifiedImageExtension,
  removeSettingsImage,
  saveSettingsImage,
} from '../../utils/settingsUploads.js'
import { sendSettingsTestEmail } from '../../services/emailService.js'

const sectionNames = new Set([
  'general',
  'branding',
  'contact',
  'seo',
  'social',
  'email',
  'payment',
  'legal',
  'notifications',
  'security',
])

const allowedFields = {
  general: ['websiteName', 'tagline', 'websiteUrl', 'description', 'defaultLanguage', 'defaultCountry', 'currency', 'timezone'],
  branding: ['logoUrl', 'faviconUrl', 'adminLogoUrl', 'primaryColor', 'secondaryColor'],
  contact: ['contactEmail', 'supportEmail', 'phoneNumber', 'whatsappNumber', 'officeAddress', 'googleMapsUrl'],
  seo: ['defaultMetaTitle', 'defaultMetaDescription', 'metaKeywords', 'googleAnalyticsId', 'searchConsoleVerificationCode', 'defaultOgImage'],
  social: ['facebookUrl', 'instagramUrl', 'linkedinUrl', 'youtubeUrl', 'xUrl'],
  email: ['smtpHost', 'smtpPort', 'smtpUsername', 'smtpPassword', 'clearSmtpPassword', 'encryptionType', 'fromEmail', 'fromName'],
  payment: ['onlinePaymentEnabled', 'gateway', 'mode', 'apiKey', 'apiSecret', 'clearApiKey', 'clearApiSecret'],
  legal: ['aboutUs', 'privacyPolicy', 'termsAndConditions', 'refundPolicy', 'footerDescription', 'copyrightText'],
  notifications: ['emailNotifications', 'newStudentRegistrationNotification', 'testSubmissionNotification', 'adminNotificationEmail'],
  security: ['websiteStatus', 'maintenanceMessage', 'allowAdminAccessDuringMaintenance', 'maximumLoginAttempts', 'sessionTimeoutMinutes'],
}

const booleanFields = new Set([
  'payment.onlinePaymentEnabled',
  'notifications.emailNotifications',
  'notifications.newStudentRegistrationNotification',
  'notifications.testSubmissionNotification',
  'security.allowAdminAccessDuringMaintenance',
])

const numericFields = new Set([
  'email.smtpPort',
  'security.maximumLoginAttempts',
  'security.sessionTimeoutMinutes',
])

const emailFields = new Set([
  'contact.contactEmail',
  'contact.supportEmail',
  'email.fromEmail',
  'notifications.adminNotificationEmail',
])

function assertSection(section) {
  if (!sectionNames.has(section)) throw createHttpError(404, 'Settings section not found.')
}

function assertBody(body, section) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createHttpError(400, 'Settings must be sent as an object.')
  }

  const allowed = new Set(allowedFields[section])
  const unknownFields = Object.keys(body).filter((field) => !allowed.has(field))
  if (unknownFields.length) {
    throw createHttpError(400, `Unsupported ${section} setting: ${unknownFields[0]}.`)
  }

  for (const [field, value] of Object.entries(body)) {
    if (field.startsWith('clear')) {
      if (typeof value !== 'boolean') throw createHttpError(400, `${field} must be true or false.`)
      continue
    }

    const fullPath = `${section}.${field}`
    if (booleanFields.has(fullPath)) {
      if (typeof value !== 'boolean') throw createHttpError(400, `${field} must be true or false.`)
    } else if (numericFields.has(fullPath)) {
      if (!Number.isInteger(value)) throw createHttpError(400, `${field} must be a whole number.`)
    } else if (typeof value !== 'string') {
      throw createHttpError(400, `${field} must be text.`)
    }

    if (['smtpPassword', 'apiKey', 'apiSecret'].includes(field) && value.length > 2000) {
      throw createHttpError(400, `${field} must be 2,000 characters or fewer.`)
    }

    if (emailFields.has(fullPath) && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      throw createHttpError(400, `${field} must be a valid email address.`)
    }
  }
}

function maskSecrets(settings) {
  const result = settings.toObject({ versionKey: false })
  const smtpPasswordConfigured = Boolean(result.email.smtpPasswordEncrypted)
  const apiKeyConfigured = Boolean(result.payment.apiKeyEncrypted)
  const apiSecretConfigured = Boolean(result.payment.apiSecretEncrypted)

  delete result.email.smtpPasswordEncrypted
  delete result.payment.apiKeyEncrypted
  delete result.payment.apiSecretEncrypted

  result.email.smtpPassword = ''
  result.email.smtpPasswordConfigured = smtpPasswordConfigured
  result.email.smtpPasswordMasked = smtpPasswordConfigured ? '••••••••' : ''
  result.payment.apiKey = ''
  result.payment.apiKeyConfigured = apiKeyConfigured
  result.payment.apiKeyMasked = apiKeyConfigured ? '••••••••' : ''
  result.payment.apiSecret = ''
  result.payment.apiSecretConfigured = apiSecretConfigured
  result.payment.apiSecretMasked = apiSecretConfigured ? '••••••••' : ''

  return result
}

export async function getAllSettings(_req, res) {
  const settings = await initializeWebsiteSettings()
  return res.status(200).json({ success: true, data: { settings: maskSecrets(settings) } })
}

export async function getSettingsSection(req, res) {
  assertSection(req.params.section)
  const settings = await initializeWebsiteSettings()
  const safeSettings = maskSecrets(settings)
  return res.status(200).json({
    success: true,
    data: { settings: safeSettings[req.params.section] },
  })
}

export async function updateSettingsSection(req, res) {
  const { section } = req.params
  assertSection(section)
  assertBody(req.body, section)
  const settings = await initializeWebsiteSettings()

  if (section === 'payment' && req.body.onlinePaymentEnabled === true) {
    throw createHttpError(409, 'Online payments cannot be enabled until a payment gateway integration is installed.')
  }

  for (const [field, value] of Object.entries(req.body)) {
    if (field === 'clearSmtpPassword') {
      if (value) settings.set('email.smtpPasswordEncrypted', '')
      continue
    }
    if (field === 'smtpPassword') {
      if (value) settings.set('email.smtpPasswordEncrypted', encryptSettingSecret(value))
      continue
    }
    if (field === 'clearApiKey') {
      if (value) settings.set('payment.apiKeyEncrypted', '')
      continue
    }
    if (field === 'clearApiSecret') {
      if (value) settings.set('payment.apiSecretEncrypted', '')
      continue
    }
    if (field === 'apiKey' || field === 'apiSecret') {
      if (value) {
        const path = field === 'apiKey' ? 'payment.apiKeyEncrypted' : 'payment.apiSecretEncrypted'
        settings.set(path, encryptSettingSecret(value))
      }
      continue
    }

    settings.set(`${section}.${field}`, value)
  }

  await settings.save()
  return res.status(200).json({
    success: true,
    message: 'Settings saved successfully.',
    data: { settings: maskSecrets(settings)[section] },
  })
}

export async function testSettingsEmail(req, res) {
  const recipient = typeof req.body?.recipient === 'string' ? req.body.recipient.trim() : ''
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient) || recipient.length > 254) {
    throw createHttpError(400, 'Enter a valid recipient email address.')
  }

  await sendSettingsTestEmail(recipient)
  return res.status(200).json({ success: true, message: 'Test email sent successfully.' })
}

export async function uploadSettingsAsset(req, res) {
  const assetFields = {
    logo: { section: 'branding', field: 'logoUrl' },
    favicon: { section: 'branding', field: 'faviconUrl' },
    adminLogo: { section: 'branding', field: 'adminLogoUrl' },
    ogImage: { section: 'seo', field: 'defaultOgImage' },
  }
  const asset = assetFields[req.body?.asset]
  if (!asset) throw createHttpError(400, 'Choose a supported settings image.')
  if (!req.file) throw createHttpError(400, 'Select an image to upload.')

  const extension = getVerifiedImageExtension(req.file)
  if (!extension) {
    throw createHttpError(400, 'Upload a valid PNG, JPEG, WebP, or ICO image.')
  }

  const settings = await initializeWebsiteSettings()
  const previousUrl = settings.get(`${asset.section}.${asset.field}`)
  const url = await saveSettingsImage(req.file, extension)
  settings.set(`${asset.section}.${asset.field}`, url)
  try {
    await settings.save()
  } catch (error) {
    await removeSettingsImage(url)
    throw error
  }

  if (previousUrl && previousUrl !== url) {
    try {
      await removeSettingsImage(previousUrl)
    } catch (error) {
      console.error('Unable to remove a previous Website Settings image.', error)
    }
  }

  return res.status(200).json({
    success: true,
    message: 'Image uploaded successfully.',
    data: { url, settings: maskSecrets(settings)[asset.section] },
  })
}

export async function getPublicSettings(_req, res) {
  const settings = await initializeWebsiteSettings()
  const { general, branding, contact, seo, social, legal, security } = settings
  return res.status(200).json({
    success: true,
    data: {
      general: {
        websiteName: general.websiteName,
        tagline: general.tagline,
        websiteUrl: general.websiteUrl,
        description: general.description,
        defaultLanguage: general.defaultLanguage,
        defaultCountry: general.defaultCountry,
        currency: general.currency,
        timezone: general.timezone,
      },
      branding: {
        logoUrl: branding.logoUrl,
        faviconUrl: branding.faviconUrl,
        adminLogoUrl: branding.adminLogoUrl,
        primaryColor: branding.primaryColor,
        secondaryColor: branding.secondaryColor,
      },
      contact: contact.toObject ? contact.toObject() : contact,
      seo: seo.toObject ? seo.toObject() : seo,
      social: social.toObject ? social.toObject() : social,
      legal: legal.toObject ? legal.toObject() : legal,
      security: {
        websiteStatus: security.websiteStatus,
        maintenanceMessage: security.maintenanceMessage,
      },
    },
  })
}

export { sectionNames }

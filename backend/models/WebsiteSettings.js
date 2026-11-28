import mongoose from 'mongoose'

const { Schema } = mongoose

const textField = (maxLength = 500) => ({
  type: String,
  trim: true,
  maxlength: maxLength,
  default: '',
})

const requiredTextField = (maxLength = 160) => ({
  ...textField(maxLength),
  required: true,
})

function isHttpUrl(value) {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol)
  } catch {
    return false
  }
}

function urlField(maxLength = 500) {
  return {
    ...textField(maxLength),
    validate: {
      validator: (value) => !value || isHttpUrl(value),
      message: 'Enter a valid HTTP or HTTPS URL.',
    },
  }
}

function imageUrlField(maxLength = 500) {
  return {
    ...textField(maxLength),
    validate: {
      validator: (value) => !value || isHttpUrl(value) || value.startsWith('/api/uploads/settings/'),
      message: 'Image URL must be an HTTP(S) URL or an uploaded image path.',
    },
  }
}

const defaultWebsiteSettings = {
  singletonKey: 'website',
  general: {
    websiteName: 'Kiya Learning',
    tagline: 'Learn Better, Achieve More',
    websiteUrl: 'https://kiyalearning.com',
    description: 'Online Learning and Test Series Platform',
    defaultLanguage: 'English',
    defaultCountry: 'India',
    currency: 'INR',
    timezone: 'Asia/Kolkata',
  },
  branding: {
    logoUrl: '',
    faviconUrl: '',
    adminLogoUrl: '',
    primaryColor: '#EF2B2B',
    secondaryColor: '#1F2937',
  },
  contact: {
    contactEmail: 'contact@kiyalearning.com',
    supportEmail: 'support@kiyalearning.com',
    phoneNumber: '+91 8527086909',
    whatsappNumber: '+91 9717294447',
    officeAddress: '',
    googleMapsUrl: '',
  },
  seo: {
    defaultMetaTitle: 'Kiya Learning | Online Learning & Test Series',
    defaultMetaDescription: 'Learn and practice with Kiya Learning through online courses, assessments and test series.',
    metaKeywords: 'Online Learning, Test Series, Online Courses, Exam Preparation',
    googleAnalyticsId: '',
    searchConsoleVerificationCode: '',
    defaultOgImage: '',
  },
  social: {
    facebookUrl: '',
    instagramUrl: '',
    linkedinUrl: '',
    youtubeUrl: '',
    xUrl: '',
  },
  email: {
    smtpHost: '',
    smtpPort: 587,
    smtpUsername: '',
    smtpPasswordEncrypted: '',
    encryptionType: 'tls',
    fromEmail: '',
    fromName: 'Kiya Learning',
  },
  payment: {
    onlinePaymentEnabled: false,
    gateway: 'razorpay',
    mode: 'test',
    apiKeyEncrypted: '',
    apiSecretEncrypted: '',
  },
  legal: {
    aboutUs: '',
    privacyPolicy: '',
    termsAndConditions: '',
    refundPolicy: '',
    footerDescription: '',
    copyrightText: '© 2026 Kiya Learning. All rights reserved.',
  },
  notifications: {
    emailNotifications: true,
    newStudentRegistrationNotification: true,
    testSubmissionNotification: true,
    adminNotificationEmail: 'contact@kiyalearning.com',
  },
  security: {
    websiteStatus: 'active',
    maintenanceMessage: 'Website is currently under maintenance. Please visit again shortly.',
    allowAdminAccessDuringMaintenance: true,
    maximumLoginAttempts: 5,
    sessionTimeoutMinutes: 30,
  },
}

const settingsSchema = new Schema(
  {
    singletonKey: {
      type: String,
      enum: ['website'],
      required: true,
      unique: true,
      default: 'website',
    },
    general: {
      websiteName: requiredTextField(100),
      tagline: textField(180),
      websiteUrl: {
        ...requiredTextField(500),
        validate: {
          validator: isHttpUrl,
          message: 'Website URL must be a valid HTTP or HTTPS URL.',
        },
      },
      description: textField(1000),
      defaultLanguage: requiredTextField(60),
      defaultCountry: requiredTextField(100),
      currency: requiredTextField(12),
      timezone: requiredTextField(100),
    },
    branding: {
      logoUrl: imageUrlField(),
      faviconUrl: imageUrlField(),
      adminLogoUrl: imageUrlField(),
      primaryColor: {
        type: String,
        required: true,
        match: /^#[0-9a-fA-F]{6}$/,
        default: '#EF2B2B',
      },
      secondaryColor: {
        type: String,
        required: true,
        match: /^#[0-9a-fA-F]{6}$/,
        default: '#1F2937',
      },
    },
    contact: {
      contactEmail: { ...textField(254), lowercase: true },
      supportEmail: { ...textField(254), lowercase: true },
      phoneNumber: textField(40),
      whatsappNumber: textField(40),
      officeAddress: textField(1000),
      googleMapsUrl: {
        ...textField(1000),
        validate: {
          validator: (value) => !value || /^https?:\/\//i.test(value),
          message: 'Google Maps URL must start with http:// or https://.',
        },
      },
    },
    seo: {
      defaultMetaTitle: textField(180),
      defaultMetaDescription: textField(500),
      metaKeywords: textField(1000),
      googleAnalyticsId: textField(100),
      searchConsoleVerificationCode: textField(500),
      defaultOgImage: imageUrlField(),
    },
    social: {
      facebookUrl: urlField(),
      instagramUrl: urlField(),
      linkedinUrl: urlField(),
      youtubeUrl: urlField(),
      xUrl: urlField(),
    },
    email: {
      smtpHost: textField(255),
      smtpPort: { type: Number, min: 1, max: 65535, default: 587 },
      smtpUsername: { ...textField(254), lowercase: true },
      smtpPasswordEncrypted: textField(8192),
      encryptionType: { type: String, enum: ['tls', 'ssl', 'none'], default: 'tls' },
      fromEmail: { ...textField(254), lowercase: true },
      fromName: { ...requiredTextField(120), default: 'Kiya Learning' },
    },
    payment: {
      onlinePaymentEnabled: { type: Boolean, default: false },
      gateway: { type: String, enum: ['razorpay', 'stripe'], default: 'razorpay' },
      mode: { type: String, enum: ['test', 'live'], default: 'test' },
      apiKeyEncrypted: textField(8192),
      apiSecretEncrypted: textField(8192),
    },
    legal: {
      aboutUs: textField(30000),
      privacyPolicy: textField(50000),
      termsAndConditions: textField(50000),
      refundPolicy: textField(30000),
      footerDescription: textField(2000),
      copyrightText: textField(300),
    },
    notifications: {
      emailNotifications: { type: Boolean, default: true },
      newStudentRegistrationNotification: { type: Boolean, default: true },
      testSubmissionNotification: { type: Boolean, default: true },
      adminNotificationEmail: { ...textField(254), lowercase: true },
    },
    security: {
      websiteStatus: { type: String, enum: ['active', 'maintenance'], default: 'active' },
      maintenanceMessage: requiredTextField(500),
      allowAdminAccessDuringMaintenance: { type: Boolean, default: true },
      maximumLoginAttempts: { type: Number, min: 3, max: 20, default: 5 },
      sessionTimeoutMinutes: { type: Number, min: 5, max: 1440, default: 30 },
    },
  },
  { timestamps: true, minimize: false },
)

const WebsiteSettings = mongoose.model('WebsiteSettings', settingsSchema)

export async function initializeWebsiteSettings() {
  try {
    return await WebsiteSettings.findOneAndUpdate(
      { singletonKey: 'website' },
      { $setOnInsert: defaultWebsiteSettings },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: false },
    )
  } catch (error) {
    if (error.code !== 11000) throw error
    const existing = await WebsiteSettings.findOne({ singletonKey: 'website' })
    if (!existing) throw error
    return existing
  }
}

export { defaultWebsiteSettings }
export default WebsiteSettings

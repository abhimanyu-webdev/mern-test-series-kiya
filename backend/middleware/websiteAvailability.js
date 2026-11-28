import { initializeWebsiteSettings } from '../models/WebsiteSettings.js'

function sendMaintenanceResponse(res, message) {
  return res.status(503).json({
    success: false,
    maintenance: true,
    message,
  })
}

export async function requireWebsiteActive(_req, res, next) {
  const settings = await initializeWebsiteSettings()
  if (settings.security.websiteStatus === 'maintenance') {
    return sendMaintenanceResponse(res, settings.security.maintenanceMessage)
  }
  return next()
}

export async function requireAdminAccessDuringMaintenance(_req, res, next) {
  const settings = await initializeWebsiteSettings()
  if (
    settings.security.websiteStatus === 'maintenance'
    && !settings.security.allowAdminAccessDuringMaintenance
  ) {
    return sendMaintenanceResponse(res, settings.security.maintenanceMessage)
  }
  return next()
}


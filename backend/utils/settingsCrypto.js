import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { createHttpError } from './adminRequest.js'

function getEncryptionKey() {
  const configuredKey = process.env.SETTINGS_ENCRYPTION_KEY
  if (!configuredKey) {
    throw createHttpError(503, 'Configure SETTINGS_ENCRYPTION_KEY before saving email or payment credentials.')
  }

  if (/^[\da-f]{64}$/i.test(configuredKey)) return Buffer.from(configuredKey, 'hex')

  const decoded = Buffer.from(configuredKey, 'base64')
  if (decoded.length !== 32) {
    throw createHttpError(503, 'SETTINGS_ENCRYPTION_KEY must be 32 bytes encoded as hexadecimal or base64.')
  }
  return decoded
}

export function encryptSettingSecret(value) {
  if (!value) return ''
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', getEncryptionKey(), iv)
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()])
  const authTag = cipher.getAuthTag()
  return [iv, authTag, encrypted].map((part) => part.toString('base64url')).join('.')
}

export function decryptSettingSecret(value) {
  if (!value) return ''
  const [encodedIv, encodedTag, encodedSecret, ...extra] = value.split('.')
  if (!encodedIv || !encodedTag || !encodedSecret || extra.length) {
    throw createHttpError(503, 'A saved credential cannot be decrypted. Check SETTINGS_ENCRYPTION_KEY.')
  }

  try {
    const decipher = createDecipheriv(
      'aes-256-gcm',
      getEncryptionKey(),
      Buffer.from(encodedIv, 'base64url'),
    )
    decipher.setAuthTag(Buffer.from(encodedTag, 'base64url'))
    return Buffer.concat([
      decipher.update(Buffer.from(encodedSecret, 'base64url')),
      decipher.final(),
    ]).toString('utf8')
  } catch (error) {
    if (error.statusCode) throw error
    throw createHttpError(503, 'A saved credential cannot be decrypted. Check SETTINGS_ENCRYPTION_KEY.')
  }
}

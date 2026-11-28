import { createHmac } from 'node:crypto'

export const MAX_OTP_ATTEMPTS = 5

export function hashOtp(email, code) {
  return createHmac('sha256', process.env.JWT_SECRET)
    .update(`${email}:${code}`)
    .digest('hex')
}

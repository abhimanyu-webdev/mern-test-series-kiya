import bcrypt from 'bcryptjs'
import dotenv from 'dotenv'
import User from '../models/User.js'
import { connectDB } from '../config/db.js'

dotenv.config()

async function createAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const password = process.env.ADMIN_PASSWORD

  if (!email || !password || password.length < 12) {
    throw new Error('Set ADMIN_EMAIL and an ADMIN_PASSWORD of at least 12 characters for this command.')
  }

  await connectDB()
  const existingUser = await User.findOne({ email })
  if (existingUser) {
    existingUser.role = 'admin'
    existingUser.emailVerified = true
    await existingUser.save()
    console.log(`Promoted the existing account ${email} to admin.`)
    return
  }

  await User.create({
    name: 'Kiya Learning Admin',
    email,
    password: await bcrypt.hash(password, 12),
    role: 'admin',
    emailVerified: true,
  })
  console.log(`Admin account ${email} created.`)
}

try {
  await createAdmin()
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
} finally {
  await User.db?.close()
}

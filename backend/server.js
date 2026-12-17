
import cors from 'cors'
import cookieParser from 'cookie-parser'
import dotenv from 'dotenv'
import express from 'express'
import { mkdir } from 'node:fs/promises'

import { connectDB } from './config/db.js'
import {
  errorHandler,
  notFoundHandler,
} from './middleware/errorHandler.js'

import adminRoutes from './routes/adminRoutes.js'
import authRoutes from './routes/authRoutes.js'
import studentRoutes from './routes/studentRoutes.js'
import publicRoutes from './routes/publicRoutes.js'

import { initializeWebsiteSettings } from './models/WebsiteSettings.js'
import { settingsUploadDirectory } from './utils/settingsUploads.js'
import { questionUploadDirectory } from './utils/questionUploads.js'

dotenv.config()

const app = express()
const port = Number(process.env.PORT) || 5000

// Allowed frontend origins
const allowedOrigins = [
  'https://kiyalearningtestseries.com',
  'https://www.kiyalearningtestseries.com',
  'https://kiya-test-series-dx11lgtjx-abhimanyu-webdev-projects.vercel.app',
  'http://localhost:5173',
]

// CORS configuration
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow server-to-server and tools without an Origin header
      if (!origin) {
        return callback(null, true)
      }

      // Allow explicitly configured frontend origins
      if (allowedOrigins.includes(origin)) {
        return callback(null, true)
      }

      // Allow additional origin from Hostinger environment
      if (origin === process.env.CLIENT_URL) {
        return callback(null, true)
      }

      return callback(
        new Error(`CORS blocked this origin: ${origin}`)
      )
    },
    credentials: true,
  })
)

app.use(express.json({ limit: '200kb' }))
app.use(cookieParser())

await mkdir(settingsUploadDirectory, { recursive: true })
await mkdir(questionUploadDirectory, { recursive: true })

// Settings uploads
app.use(
  '/api/uploads/settings',
  express.static(settingsUploadDirectory, {
    fallthrough: false,
    immutable: true,
    index: false,
    maxAge: '1y',
  })
)

// Question uploads
app.use(
  '/api/uploads/questions',
  express.static(questionUploadDirectory, {
    fallthrough: false,
    immutable: true,
    index: false,
    maxAge: '1y',
  })
)

// API health check
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'API is running.',
  })
})

// API routes
app.use('/api/auth', authRoutes)
app.use('/api/v1/public', publicRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/v1/admin', adminRoutes)
app.use('/api/v1/student', studentRoutes)

// Error handlers
app.use(notFoundHandler)
app.use(errorHandler)

// Start backend
async function startServer() {
  try {
    if (!process.env.JWT_SECRET) {
      throw new Error(
        'JWT_SECRET must be set in the backend environment.'
      )
    }

    await connectDB()
    await initializeWebsiteSettings()

    app.listen(port, '0.0.0.0', () => {
      console.log(`Testory API listening on port ${port}`)
    })
  } catch (error) {
    console.error('Backend startup failed.')
    console.error(error)
    process.exit(1)
  }
}

startServer()

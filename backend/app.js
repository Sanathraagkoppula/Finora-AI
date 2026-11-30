// Express app (kept separate from server.js so it can be tested without a database)
import express from 'express'
import cors from 'cors'
import authRoutes from './routes/authRoutes.js'
import transactionRoutes from './routes/transactionRoutes.js'
import budgetRoutes from './routes/budgetRoutes.js'
import importRoutes from './routes/importRoutes.js'
import { securityHeaders, rateLimit } from './middleware/security.js'

const app = express()

// Only the frontend(s) listed in CLIENT_URL (comma-separated) may call this API
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean)

app.disable('x-powered-by')
app.set('etag', false)
if (process.env.TRUST_PROXY) app.set('trust proxy', 1) // set when deployed behind Render/Heroku/Nginx

app.use(securityHeaders)
app.use(cors({ origin: allowedOrigins }))
// Small JSON bodies everywhere except the import routes, which parse their own (file upload / larger selections)
const smallJson = express.json({ limit: '20kb' })
app.use((req, res, next) => (req.path.startsWith('/api/imports') ? next() : smallJson(req, res, next)))

// Rate limits: strict on login/register (stops password guessing), looser elsewhere
app.use('/api/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, message: 'Too many login attempts. Try again in 15 minutes.' }))
app.use('/api/auth/register', rateLimit({ windowMs: 60 * 60 * 1000, limit: 10 }))
app.use('/api/imports/preview', rateLimit({ windowMs: 60 * 60 * 1000, limit: 30, message: 'Too many uploads. Try again in an hour.' }))
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 500 }))

// Routes
app.use('/api/auth', authRoutes)
app.use('/api/transactions', transactionRoutes)
app.use('/api/budgets', budgetRoutes)
app.use('/api/imports', importRoutes)

// Health check
app.get('/', (req, res) => {
  res.send('AI Finance Tracker API is running')
})

// Unknown routes
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Not found' })
})

// Central error handler: friendly messages for the client, details only in the server log
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: 'Invalid JSON' })
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ success: false, message: 'Request too large' })
  }
  if (err.name === 'ValidationError') {
    const message = Object.values(err.errors).map((e) => e.message).join(', ')
    return res.status(400).json({ success: false, message })
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ success: false, message: `Invalid value for ${err.path}` })
  }
  if (err.code === 11000) {
    return res.status(409).json({ success: false, message: 'That already exists' })
  }
  console.error(err)
  res.status(500).json({ success: false, message: 'Server error' })
})

export default app

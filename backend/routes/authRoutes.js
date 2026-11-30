import express from 'express'
import User from '../models/User.js'
import { hashPassword, verifyPassword, signToken, pick } from '../utils/auth.js'
import { requireAuth } from '../middleware/auth.js'

const router = express.Router()

const MIN_PASSWORD = 8

const issueToken = (user) => signToken({ sub: String(user._id), v: user.tokenVersion || 0 })

const validPassword = (pw) =>
  typeof pw === 'string' && pw.length >= MIN_PASSWORD && pw.length <= 128 && /[A-Za-z]/.test(pw) && /\d/.test(pw)

const passwordRule = `Password must be ${MIN_PASSWORD}-128 characters and include a letter and a number`


// POST /api/auth/register
router.post('/register', async (req, res, next) => {
  try {
    const { name, email } = pick(req.body, ['name', 'email'], 120)
    const password = typeof req.body?.password === 'string' ? req.body.password : ''

    if (!name || !email) {
      return res.status(400).json({ success: false, message: 'Name and email are required' })
    }
    if (!validPassword(password)) {
      return res.status(400).json({ success: false, message: passwordRule })
    }

    const exists = await User.findOne({ email: email.toLowerCase() })
    if (exists) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists' })
    }

    const user = await User.create({ name, email, passwordHash: await hashPassword(password) })
    res.status(201).json({ success: true, token: issueToken(user), user: user.toPublic() })
  } catch (error) {
    next(error)
  }
})


// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
    const password = typeof req.body?.password === 'string' ? req.body.password : ''

    const user = email ? await User.findOne({ email }).select('+passwordHash') : null
    const ok = user ? await verifyPassword(password, user.passwordHash) : false

    // Same message either way, so attackers can't tell which emails are registered
    if (!ok) {
      return res.status(401).json({ success: false, message: 'Incorrect email or password' })
    }

    res.status(200).json({ success: true, token: issueToken(user), user: user.toPublic() })
  } catch (error) {
    next(error)
  }
})


// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  res.status(200).json({ success: true, user: req.user.toPublic() })
})


// PUT /api/auth/me  - update profile & preferences
router.put('/me', requireAuth, async (req, res, next) => {
  try {
    const updates = pick(req.body, ['name', 'currency', 'monthlyIncomeGoal'], 60)
    const prefs = req.body?.preferences
    if (prefs && typeof prefs === 'object') {
      for (const key of ['budgetAlerts', 'weeklyReport', 'aiTips']) {
        if (typeof prefs[key] === 'boolean') updates[`preferences.${key}`] = prefs[key]
      }
    }

    const user = await User.findByIdAndUpdate(req.user._id, { $set: updates }, { new: true, runValidators: true })
    res.status(200).json({ success: true, user: user.toPublic() })
  } catch (error) {
    next(error)
  }
})


// PUT /api/auth/password - change password (logs out other sessions)
router.put('/password', requireAuth, async (req, res, next) => {
  try {
    const current = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : ''
    const next_ = typeof req.body?.newPassword === 'string' ? req.body.newPassword : ''

    const user = await User.findById(req.user._id).select('+passwordHash')
    if (!(await verifyPassword(current, user.passwordHash))) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect' })
    }
    if (!validPassword(next_)) {
      return res.status(400).json({ success: false, message: passwordRule })
    }

    user.passwordHash = await hashPassword(next_)
    user.tokenVersion = (user.tokenVersion || 0) + 1
    await user.save()

    res.status(200).json({ success: true, token: issueToken(user), message: 'Password updated' })
  } catch (error) {
    next(error)
  }
})


// POST /api/auth/logout-all - invalidate every token for this user
router.post('/logout-all', requireAuth, async (req, res, next) => {
  try {
    await User.findByIdAndUpdate(req.user._id, { $inc: { tokenVersion: 1 } })
    res.status(200).json({ success: true, message: 'Logged out of all devices' })
  } catch (error) {
    next(error)
  }
})


export default router

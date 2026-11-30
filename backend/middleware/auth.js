import { verifyToken } from '../utils/auth.js'
import User from '../models/User.js'

// Requires "Authorization: Bearer <token>". Sets req.user.
export const requireAuth = async (req, res, next) => {
  try {
    const header = req.headers.authorization || ''
    const token = header.startsWith('Bearer ') ? header.slice(7) : null
    const payload = verifyToken(token)
    if (!payload?.sub) {
      return res.status(401).json({ success: false, message: 'Please log in' })
    }

    const user = await User.findById(payload.sub)
    // tokenVersion lets "log out everywhere" / password change invalidate old tokens
    if (!user || (user.tokenVersion || 0) !== (payload.v || 0)) {
      return res.status(401).json({ success: false, message: 'Session expired, please log in again' })
    }

    req.user = user
    next()
  } catch (error) {
    next(error)
  }
}

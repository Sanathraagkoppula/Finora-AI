// Password hashing (scrypt) and JWT tokens (HS256) using only Node's built-in crypto.
import crypto from 'crypto'

const SCRYPT_KEYLEN = 64

export const hashPassword = (password) =>
  new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex')
    crypto.scrypt(password, salt, SCRYPT_KEYLEN, (err, key) => {
      if (err) return reject(err)
      resolve(`scrypt$${salt}$${key.toString('hex')}`)
    })
  })

export const verifyPassword = (password, stored) =>
  new Promise((resolve) => {
    const [scheme, salt, hash] = String(stored || '').split('$')
    if (scheme !== 'scrypt' || !salt || !hash) return resolve(false)
    crypto.scrypt(password, salt, SCRYPT_KEYLEN, (err, key) => {
      if (err) return resolve(false)
      const expected = Buffer.from(hash, 'hex')
      resolve(expected.length === key.length && crypto.timingSafeEqual(expected, key))
    })
  })

const b64url = (input) => Buffer.from(input).toString('base64url')

const getSecret = () => {
  const secret = process.env.JWT_SECRET
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET must be set in .env and be at least 32 characters')
  }
  return secret
}

export const signToken = (payload, expiresInSeconds = 7 * 24 * 60 * 60) => {
  const now = Math.floor(Date.now() / 1000)
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const body = b64url(JSON.stringify({ ...payload, iat: now, exp: now + expiresInSeconds }))
  const sig = crypto.createHmac('sha256', getSecret()).update(`${header}.${body}`).digest('base64url')
  return `${header}.${body}.${sig}`
}

// Returns the payload, or null if the token is invalid / expired
export const verifyToken = (token) => {
  try {
    const [header, body, sig] = String(token || '').split('.')
    if (!header || !body || !sig) return null

    const { alg } = JSON.parse(Buffer.from(header, 'base64url').toString())
    if (alg !== 'HS256') return null

    const expected = crypto.createHmac('sha256', getSecret()).update(`${header}.${body}`).digest()
    const given = Buffer.from(sig, 'base64url')
    if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null

    const payload = JSON.parse(Buffer.from(body, 'base64url').toString())
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null
    return payload
  } catch {
    return null
  }
}

// Copy only whitelisted, non-object fields from a request body
export const pick = (body = {}, fields = [], maxLen = 500) => {
  const clean = {}
  for (const key of fields) {
    const value = body?.[key]
    if (value === undefined) continue
    if (value !== null && typeof value === 'object') continue // blocks {"$gt": ...} etc.
    clean[key] = typeof value === 'string' ? value.trim().slice(0, maxLen) : value
  }
  return clean
}

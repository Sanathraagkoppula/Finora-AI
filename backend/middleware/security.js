// Small, dependency-free security middleware (security headers + rate limiting).

export const securityHeaders = (req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-site')
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")
  // Financial data is private: never let browsers or proxies cache API responses
  if (req.path.startsWith('/api')) res.setHeader('Cache-Control', 'no-store')
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains')
  }
  next()
}

// In-memory rate limiter: max `limit` requests per IP per `windowMs`.
// Good for a single server. For several servers, use a shared store (e.g. Redis).
export const rateLimit = ({ windowMs, limit, message = 'Too many requests, please try again later' }) => {
  const hits = new Map()

  setInterval(() => {
    const now = Date.now()
    for (const [key, entry] of hits) if (entry.reset <= now) hits.delete(key)
  }, windowMs).unref()

  return (req, res, next) => {
    const key = req.ip
    const now = Date.now()
    let entry = hits.get(key)
    if (!entry || entry.reset <= now) {
      entry = { count: 0, reset: now + windowMs }
      hits.set(key, entry)
    }
    entry.count++

    res.setHeader('RateLimit-Limit', limit)
    res.setHeader('RateLimit-Remaining', Math.max(0, limit - entry.count))

    if (entry.count > limit) {
      res.setHeader('Retry-After', Math.ceil((entry.reset - now) / 1000))
      return res.status(429).json({ success: false, message })
    }
    next()
  }
}

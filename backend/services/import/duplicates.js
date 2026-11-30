// Duplicate detection for imported transactions.
//
//  exact    – this bank transaction is already saved (same fingerprint, or same reference
//             with the same amount/type within 3 days). Can never be imported again.
//  possible – an existing transaction has the same type and amount within ±1 day
//             (e.g. you added it manually). Shown as a warning; the user decides.
import crypto from 'crypto'

const DAY = 24 * 60 * 60 * 1000
const dayKey = (d) => new Date(d).toISOString().slice(0, 10)
const normDesc = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '')
const hash = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 40)

/**
 * Adds `fingerprint` to each row and flags rows repeated inside the same file.
 * Rows without a reference get an occurrence number so two genuine identical
 * purchases on the same day (e.g. 2 × ₹20 chai) stay distinct.
 */
export function addFingerprints(rows) {
  const seen = new Map()
  for (const r of rows) {
    const base = `${dayKey(r.date)}|${r.type}|${r.amount.toFixed(2)}`
    if (r.referenceId) {
      const key = `${base}|r:${r.referenceId.toLowerCase()}`
      r.fingerprint = hash(key)
      if (seen.has(key)) {
        r.duplicate = 'exact'
        r.duplicateReason = 'Appears twice in this file (same reference)'
      }
      seen.set(key, true)
    } else {
      const key = `${base}|d:${normDesc(r.rawDescription || r.description)}`
      const n = (seen.get(key) || 0) + 1
      seen.set(key, n)
      r.fingerprint = hash(`${key}#${n}`)
    }
  }
  return rows
}

/** Compare rows with the user's saved transactions and mark duplicates */
export async function markDuplicates(Transaction, userId, rows) {
  if (!rows.length) return rows
  for (const r of rows) if (!r.duplicate) r.duplicate = 'none'

  // 1. Same fingerprint already stored
  const fps = rows.map((r) => r.fingerprint)
  const existingFp = await Transaction.find({ user: userId, fingerprint: { $in: fps } }).select('_id fingerprint').lean()
  const fpMap = new Map(existingFp.map((t) => [t.fingerprint, t._id]))

  // 2. Same bank reference already stored (statement downloaded in another format, or via UPI detection)
  const refs = [...new Set(rows.map((r) => r.referenceId).filter(Boolean))]
  const existingRef = refs.length
    ? await Transaction.find({ user: userId, referenceId: { $in: refs } }).select('_id referenceId amount type transactionDate').lean()
    : []

  // 3. Same amount/type around the same day (catches manual entries)
  const times = rows.map((r) => new Date(r.date).getTime())
  const from = new Date(Math.min(...times) - 2 * DAY)
  const to = new Date(Math.max(...times) + 2 * DAY)
  const nearby = await Transaction.find({ user: userId, transactionDate: { $gte: from, $lte: to } })
    .select('_id amount type transactionDate description fingerprint')
    .limit(20000)
    .lean()

  const claimed = new Set() // each existing transaction can only "explain" one imported row
  for (const r of rows) {
    if (r.duplicate === 'exact') continue
    const t = new Date(r.date).getTime()

    if (fpMap.has(r.fingerprint)) {
      r.duplicate = 'exact'
      r.duplicateOf = fpMap.get(r.fingerprint)
      r.duplicateReason = 'Already imported'
      claimed.add(String(r.duplicateOf))
      continue
    }

    if (r.referenceId) {
      const hit = existingRef.find((e) =>
        e.referenceId === r.referenceId && e.type === r.type && Math.abs(e.amount - r.amount) < 0.005 &&
        Math.abs(new Date(e.transactionDate).getTime() - t) <= 3 * DAY)
      if (hit) {
        r.duplicate = 'exact'
        r.duplicateOf = hit._id
        r.duplicateReason = `Already saved (reference ${r.referenceId})`
        claimed.add(String(hit._id))
        continue
      }
    }

    const near = nearby.find((e) =>
      !claimed.has(String(e._id)) && e.type === r.type && Math.abs(e.amount - r.amount) < 0.005 &&
      Math.abs(new Date(e.transactionDate).getTime() - t) <= 1.5 * DAY)
    if (near) {
      r.duplicate = 'possible'
      r.duplicateOf = near._id
      r.duplicateReason = `Looks like “${(near.description || 'an existing transaction').slice(0, 60)}” on ${dayKey(near.transactionDate)}`
      claimed.add(String(near._id))
    }
  }
  return rows
}

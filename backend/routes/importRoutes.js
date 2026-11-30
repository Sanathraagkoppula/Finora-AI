import express from 'express'
import mongoose from 'mongoose'
import Transaction from '../models/Transaction.js'
import ImportBatch from '../models/ImportBatch.js'
import CategoryRule from '../models/CategoryRule.js'
import { requireAuth } from '../middleware/auth.js'
import { readStatement, ImportError, MAX_FILE_BYTES } from '../services/import/readers.js'
import { extractTransactions, safeText } from '../services/import/statementParser.js'
import { categorize, CATEGORIES } from '../services/import/categorize.js'
import { addFingerprints, markDuplicates } from '../services/import/duplicates.js'
import { merchantKey } from '../services/import/narration.js'

const router = express.Router()
router.use(requireAuth)

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id)
const PREVIEW_TTL_MS = 60 * 60 * 1000 // unconfirmed previews auto-delete after 1 hour
const MAX_PREVIEW_ROWS = 3000

const cleanFileName = (name) =>
  safeText(decodeURIComponent(String(name || 'statement')).split(/[\\/]/).pop(), 120) || 'statement'

const summary = (b) => ({
  id: b._id,
  status: b.status,
  source: b.source,
  fileName: b.fileName,
  fileType: b.fileType,
  fileSize: b.fileSize,
  bank: b.bank,
  periodFrom: b.periodFrom,
  periodTo: b.periodTo,
  stats: b.stats,
  createdAt: b.createdAt,
  importedAt: b.importedAt,
  undoneAt: b.undoneAt,
  expiresAt: b.expiresAt,
})

const publicRow = (r) => ({
  rowId: r.rowId,
  date: r.date,
  amount: r.amount,
  type: r.type,
  description: r.description,
  rawDescription: r.rawDescription,
  paymentMethod: r.paymentMethod,
  referenceId: r.referenceId || null,
  category: r.category,
  categorySource: r.categorySource,
  confidence: r.confidence,
  duplicate: r.duplicate,
  duplicateOf: r.duplicateOf || null,
  duplicateReason: r.duplicateReason || null,
})


// GET /api/imports/categories – categories used by auto-categorisation
router.get('/categories', (req, res) => {
  res.json({ success: true, data: CATEGORIES })
})


// POST /api/imports/preview
// Body: the raw file bytes (Content-Type: application/octet-stream)
// Headers: X-File-Name (URL-encoded), X-Import-Consent: yes
router.post(
  '/preview',
  express.raw({ type: () => true, limit: MAX_FILE_BYTES }),
  async (req, res, next) => {
    try {
      if (String(req.get('x-import-consent') || '').toLowerCase() !== 'yes') {
        return res.status(400).json({ success: false, message: 'Please confirm that you consent to importing this statement.' })
      }
      if (!Buffer.isBuffer(req.body) || !req.body.length) {
        return res.status(400).json({ success: false, message: 'No file received' })
      }

      const fileName = cleanFileName(req.get('x-file-name'))
      const { type: fileType, rows: table } = await readStatement(req.body, fileName)
      const { bank, rows, skipped, warnings } = extractTransactions(table)
      if (rows.length > MAX_PREVIEW_ROWS) {
        throw new ImportError(`This statement has ${rows.length} transactions. Please import at most ${MAX_PREVIEW_ROWS} at a time.`)
      }

      // Categorise (user's learned rules first)
      const userRules = await CategoryRule.find({ user: req.user._id }).select('pattern category').lean()
      for (const r of rows) {
        const c = categorize(`${r.rawDescription} ${r.description}`, r.type, userRules)
        r.category = c.category
        r.categorySource = c.source
        r.confidence = c.confidence
      }

      // Duplicates
      addFingerprints(rows)
      await markDuplicates(Transaction, req.user._id, rows)

      const times = rows.map((r) => new Date(r.date).getTime())
      const stats = {
        found: rows.length,
        new: rows.filter((r) => r.duplicate === 'none').length,
        duplicates: rows.filter((r) => r.duplicate === 'exact').length,
        possibleDuplicates: rows.filter((r) => r.duplicate === 'possible').length,
        skippedRows: skipped,
        income: rows.filter((r) => r.type === 'income').reduce((s, r) => s + r.amount, 0),
        expense: rows.filter((r) => r.type === 'expense').reduce((s, r) => s + r.amount, 0),
      }

      // Only one open preview per user
      await ImportBatch.deleteMany({ user: req.user._id, status: 'preview' })

      const batch = await ImportBatch.create({
        user: req.user._id,
        source: 'statement',
        fileName,
        fileType,
        fileSize: req.body.length,
        bank,
        status: 'preview',
        periodFrom: new Date(Math.min(...times)),
        periodTo: new Date(Math.max(...times)),
        stats,
        rows,
        consentAt: new Date(),
        expiresAt: new Date(Date.now() + PREVIEW_TTL_MS),
      })

      res.status(201).json({
        success: true,
        batch: summary(batch),
        rows: rows.map(publicRow),
        warnings: warnings.slice(0, 10),
      })
    } catch (error) {
      if (error instanceof ImportError) {
        return res.status(error.status).json({ success: false, message: error.message })
      }
      next(error)
    }
  }
)


// GET /api/imports – import history
router.get('/', async (req, res, next) => {
  try {
    const batches = await ImportBatch.find({ user: req.user._id, status: { $in: ['completed', 'undone', 'preview'] } })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean()
    res.json({ success: true, data: batches.map(summary) })
  } catch (error) {
    next(error)
  }
})


// GET /api/imports/:id – one import (preview rows included while it is still a preview)
router.get('/:id', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid import ID' })
    const batch = await ImportBatch.findOne({ _id: req.params.id, user: req.user._id }).select('+rows').lean()
    if (!batch) return res.status(404).json({ success: false, message: 'Import not found' })
    res.json({ success: true, batch: summary(batch), rows: batch.status === 'preview' ? (batch.rows || []).map(publicRow) : [] })
  } catch (error) {
    next(error)
  }
})


// POST /api/imports/:id/commit – save the chosen rows
// Body: { rows: [{ rowId, category?, type? }], learn?: true }  or  { all: true }
router.post('/:id/commit', express.json({ limit: '512kb' }), async (req, res, next) => {
  let batch = null
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid import ID' })

    const all = req.body?.all === true
    const picks = Array.isArray(req.body?.rows) ? req.body.rows.slice(0, MAX_PREVIEW_ROWS) : []
    if (!all && !picks.length) return res.status(400).json({ success: false, message: 'Select at least one transaction to import' })

    // Lock the preview so a double-click can't import twice
    batch = await ImportBatch.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id, status: 'preview' },
      { $set: { status: 'importing' } },
      { new: true }
    ).select('+rows')
    if (!batch) {
      const exists = await ImportBatch.findOne({ _id: req.params.id, user: req.user._id }).lean()
      return res.status(exists ? 409 : 404).json({
        success: false,
        message: exists ? 'This import was already completed.' : 'Preview not found or expired. Please upload the file again.',
      })
    }

    const byId = new Map(batch.rows.map((r) => [r.rowId, r]))
    const chosen = []
    const seen = new Set()
    const source = all ? batch.rows.filter((r) => r.duplicate === 'none').map((r) => ({ rowId: r.rowId })) : picks
    for (const p of source) {
      const rowId = Number(p?.rowId)
      if (!Number.isInteger(rowId) || seen.has(rowId)) continue
      seen.add(rowId)
      const row = byId.get(rowId)
      if (!row || row.duplicate === 'exact') continue // exact duplicates can never be imported
      const category = typeof p.category === 'string' && safeText(p.category, 40) ? safeText(p.category, 40) : row.category
      const type = p.type === 'income' || p.type === 'expense' ? p.type : row.type
      chosen.push({ row, category, type })
    }
    if (!chosen.length) {
      await ImportBatch.updateOne({ _id: batch._id }, { $set: { status: 'preview' } })
      return res.status(400).json({ success: false, message: 'Nothing to import: the selected rows are already saved.' })
    }

    // Re-check at save time (another import may have finished in the meantime)
    const stillThere = await Transaction.find({ user: req.user._id, fingerprint: { $in: chosen.map((c) => c.row.fingerprint) } })
      .select('fingerprint').lean()
    const taken = new Set(stillThere.map((t) => t.fingerprint))

    const docs = chosen
      .filter((c) => !taken.has(c.row.fingerprint))
      .map(({ row, category, type }) => ({
        user: req.user._id,
        amount: row.amount,
        type,
        category,
        description: row.description,
        rawDescription: row.rawDescription,
        paymentMethod: row.paymentMethod,
        referenceId: row.referenceId || undefined,
        transactionDate: row.date,
        currency: 'INR',
        source: 'imported',
        // fingerprint identifies the bank line itself, so it stays the same even if the user flips the type
        fingerprint: row.fingerprint,
        importBatch: batch._id,
      }))

    if (docs.length) {
      try {
        await Transaction.insertMany(docs, { ordered: false })
      } catch (e) {
        // Duplicate-key errors mean "already saved" – everything else is a real error
        const dupOnly = e?.code === 11000 || (Array.isArray(e?.writeErrors) && e.writeErrors.every((w) => (w.code ?? w.err?.code) === 11000))
        if (!dupOnly) throw e
      }
    }
    const imported = await Transaction.countDocuments({ user: req.user._id, importBatch: batch._id })

    // Learn from the user's category corrections
    const corrections = chosen.filter((c) => c.category !== c.row.category).slice(0, 200)
    if (req.body?.learn !== false) {
      for (const c of corrections) {
        const pattern = merchantKey(c.row.rawDescription || c.row.description)
        if (pattern.length < 3) continue
        await CategoryRule.findOneAndUpdate(
          { user: req.user._id, pattern },
          { $set: { category: c.category }, $inc: { hits: 1 } },
          { upsert: true, new: true, runValidators: true }
        )
      }
    }

    batch.status = 'completed'
    batch.importedAt = new Date()
    batch.stats.imported = imported
    batch.stats.notImported = batch.stats.found - imported
    batch.rows = undefined // drop the preview copy – only the saved transactions remain
    batch.expiresAt = undefined
    await batch.save()

    res.json({
      success: true,
      imported,
      skipped: chosen.length - imported,
      learnedRules: req.body?.learn !== false ? corrections.length : 0,
      batch: summary(batch),
    })
  } catch (error) {
    if (batch?._id) await ImportBatch.updateOne({ _id: batch._id, status: 'importing' }, { $set: { status: 'preview' } }).catch(() => {})
    next(error)
  }
})


// DELETE /api/imports/:id – cancel a preview, or undo a completed import
router.delete('/:id', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid import ID' })
    const batch = await ImportBatch.findOne({ _id: req.params.id, user: req.user._id })
    if (!batch) return res.status(404).json({ success: false, message: 'Import not found' })

    if (batch.status === 'preview') {
      await ImportBatch.deleteOne({ _id: batch._id })
      return res.json({ success: true, message: 'Preview discarded' })
    }
    if (batch.status !== 'completed') {
      return res.status(409).json({ success: false, message: `This import is ${batch.status}` })
    }

    const { deletedCount } = await Transaction.deleteMany({ user: req.user._id, importBatch: batch._id })
    batch.status = 'undone'
    batch.undoneAt = new Date()
    batch.stats.removed = deletedCount || 0
    await batch.save()
    res.json({ success: true, removed: deletedCount || 0, batch: summary(batch) })
  } catch (error) {
    next(error)
  }
})


export default router

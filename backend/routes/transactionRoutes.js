import express from 'express'
import mongoose from 'mongoose'
import Transaction from '../models/Transaction.js'
import { requireAuth } from '../middleware/auth.js'
import { pick } from '../utils/auth.js'

const router = express.Router()

// Every route below needs a logged-in user
router.use(requireAuth)

// Helper: check for a valid MongoDB ObjectId
const isValidId = (id) => mongoose.Types.ObjectId.isValid(id)

// Only these fields may be set by the client
const FIELDS = ['amount', 'type', 'category', 'description', 'paymentMethod', 'transactionDate', 'currency']


// GET: Retrieve the user's transactions (newest first)
router.get('/', async (req, res, next) => {
  try {
    const transactions = await Transaction.find({ user: req.user._id })
      .sort({ transactionDate: -1 })
      .limit(2000)

    res.status(200).json({ success: true, count: transactions.length, data: transactions })
  } catch (error) {
    next(error)
  }
})


// GET: Financial summary
// NOTE: This must stay ABOVE '/:id', otherwise Express treats "summary" as an id.
router.get('/summary', async (req, res, next) => {
  try {
    const totals = await Transaction.aggregate([
      { $match: { user: req.user._id } },
      { $group: { _id: '$type', total: { $sum: '$amount' }, count: { $sum: 1 } } }
    ])

    const totalIncome = totals.find((t) => t._id === 'income')?.total || 0
    const totalExpenses = totals.find((t) => t._id === 'expense')?.total || 0

    res.status(200).json({
      success: true,
      summary: {
        totalIncome,
        totalExpenses,
        balance: totalIncome - totalExpenses,
        totalTransactions: totals.reduce((s, t) => s + t.count, 0)
      }
    })
  } catch (error) {
    next(error)
  }
})


// GET: One transaction
router.get('/:id', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid transaction ID' })
    }
    const transaction = await Transaction.findOne({ _id: req.params.id, user: req.user._id })
    if (!transaction) {
      return res.status(404).json({ success: false, message: 'Transaction not found' })
    }
    res.status(200).json({ success: true, data: transaction })
  } catch (error) {
    next(error)
  }
})


// POST: Create
router.post('/', async (req, res, next) => {
  try {
    const transaction = await Transaction.create({
      ...pick(req.body, FIELDS),
      user: req.user._id,
      source: 'manual'
    })
    res.status(201).json({ success: true, data: transaction })
  } catch (error) {
    next(error)
  }
})


// PUT: Update
router.put('/:id', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid transaction ID' })
    }
    const transaction = await Transaction.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { $set: pick(req.body, FIELDS) },
      { new: true, runValidators: true }
    )
    if (!transaction) {
      return res.status(404).json({ success: false, message: 'Transaction not found' })
    }
    res.status(200).json({ success: true, data: transaction })
  } catch (error) {
    next(error)
  }
})


// DELETE: Remove
router.delete('/:id', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid transaction ID' })
    }
    const transaction = await Transaction.findOneAndDelete({ _id: req.params.id, user: req.user._id })
    if (!transaction) {
      return res.status(404).json({ success: false, message: 'Transaction not found' })
    }
    res.status(200).json({ success: true, message: 'Transaction deleted' })
  } catch (error) {
    next(error)
  }
})


export default router

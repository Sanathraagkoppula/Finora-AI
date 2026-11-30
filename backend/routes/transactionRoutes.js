import express from 'express'
import mongoose from 'mongoose'
import Transaction from '../models/Transaction.js'

const router = express.Router()

// Helper: check for a valid MongoDB ObjectId
const isValidId = (id) => mongoose.Types.ObjectId.isValid(id)


// GET: Retrieve all transactions
router.get('/', async (req, res) => {
  try {
    const transactions = await Transaction.find()
      .sort({ transactionDate: -1 })

    res.status(200).json({
      success: true,
      count: transactions.length,
      data: transactions
    })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message })
  }
})


// GET: Calculate financial summary
// NOTE: This must stay ABOVE '/:id', otherwise Express treats "summary" as an id.
router.get('/summary', async (req, res) => {
  try {

    // Step 1: Get all transactions
    const transactions = await Transaction.find()

    // Step 2: Calculate total income
    const totalIncome = transactions
      .filter(transaction => transaction.type === 'income')
      .reduce((sum, transaction) => {
        return sum + transaction.amount
      }, 0)

    // Step 3: Calculate total expenses
    const totalExpenses = transactions
      .filter(transaction => transaction.type === 'expense')
      .reduce((sum, transaction) => {
        return sum + transaction.amount
      }, 0)

    // Step 4: Calculate remaining balance
    const balance = totalIncome - totalExpenses

    // Step 5: Send response
    res.status(200).json({
      success: true,
      summary: {
        totalIncome,
        totalExpenses,
        balance,
        totalTransactions: transactions.length
      }
    })

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    })
  }
})


// GET: Retrieve a single transaction by ID
router.get('/:id', async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid transaction ID' })
    }

    const transaction = await Transaction.findById(req.params.id)

    if (!transaction) {
      return res.status(404).json({ success: false, message: 'Transaction not found' })
    }

    res.status(200).json({ success: true, data: transaction })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message })
  }
})


// POST: Create a new transaction
router.post('/', async (req, res) => {
  try {
    const transaction = await Transaction.create(req.body)

    res.status(201).json({ success: true, data: transaction })
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: error.message })
    }
    res.status(500).json({ success: false, message: error.message })
  }
})


// PUT: Update a transaction
router.put('/:id', async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid transaction ID' })
    }

    const transaction = await Transaction.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    )

    if (!transaction) {
      return res.status(404).json({ success: false, message: 'Transaction not found' })
    }

    res.status(200).json({ success: true, data: transaction })
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: error.message })
    }
    res.status(500).json({ success: false, message: error.message })
  }
})


// DELETE: Remove a transaction
router.delete('/:id', async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid transaction ID' })
    }

    const transaction = await Transaction.findByIdAndDelete(req.params.id)

    if (!transaction) {
      return res.status(404).json({ success: false, message: 'Transaction not found' })
    }

    res.status(200).json({ success: true, message: 'Transaction deleted' })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message })
  }
})


export default router
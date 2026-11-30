
import express from 'express'
import Transaction from '../models/Transaction.js'

const router = express.Router()

// POST: Create a new transaction
router.post('/', async (req, res) => {
  try {

    // Get transaction details from frontend
    const {
      amount,
      type,
      category,
      description,
      paymentMethod,
      transactionDate,
      currency
    } = req.body

    // Validate required fields
    if (!amount || !type || !category) {
      return res.status(400).json({
        success: false,
        message: 'Amount, type and category are required'
      })
    }

    // Create transaction in MongoDB
    const newTransaction = await Transaction.create({
      amount,
      type,
      category,
      description,
      paymentMethod,
      transactionDate,
      currency
    })

    // Send response
    res.status(201).json({
      success: true,
      message: 'Transaction added successfully',
      data: newTransaction
    })

  } catch (error) {

    res.status(500).json({
      success: false,
      message: error.message
    })

  }
})

export default router

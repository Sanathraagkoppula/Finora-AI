
import mongoose from 'mongoose'

// Define transaction structure
const transactionSchema = new mongoose.Schema({

  amount: {
    type: Number,
    required: true,
    min: 0.01
  },

  type: {
    type: String,
    enum: ['income', 'expense'],
    required: true
  },

  category: {
    type: String,
    required: true
  },

  description: {
    type: String,
    default: ''
  },

  paymentMethod: {
    type: String,
    enum: [
      'UPI',
      'Cash',
      'Debit Card',
      'Credit Card',
      'Net Banking',
      'Other'
    ],
    default: 'Other'
  },

  transactionDate: {
    type: Date,
    default: Date.now
  },

  currency: {
    type: String,
    default: 'INR'
  },

  source: {
    type: String,
    enum: ['manual', 'imported', 'bank_sync'],
    default: 'manual'
  }

}, {
  timestamps: true
})

// Create Transaction model
const Transaction = mongoose.model(
  'Transaction',
  transactionSchema
)




// GET: Retrieve all transactions
router.get('/', async (req, res) => {
  try {

    // Fetch transactions from MongoDB
    const transactions = await Transaction.find()
      .sort({ transactionDate: -1 })

    // Send transactions to frontend
    res.status(200).json({
      success: true,
      count: transactions.length,
      data: transactions
    })

  } catch (error) {

    res.status(500).json({
      success: false,
      message: error.message
    })

  }
})


export default Transaction

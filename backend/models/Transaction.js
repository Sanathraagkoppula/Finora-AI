import mongoose from 'mongoose'

// Define transaction structure
const transactionSchema = new mongoose.Schema({

  // Owner of this transaction - every query is filtered by it
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },

  amount: {
    type: Number,
    required: true,
    min: 0.01,
    max: 1000000000
  },

  type: {
    type: String,
    enum: ['income', 'expense'],
    required: true
  },

  category: {
    type: String,
    required: true,
    trim: true,
    maxlength: 40
  },

  description: {
    type: String,
    default: '',
    trim: true,
    maxlength: 200
  },

  paymentMethod: {
    type: String,
    enum: [
      'UPI',
      'Cash',
      'Debit Card',
      'Credit Card',
      'Net Banking',
      'Bank Transfer',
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
    enum: ['INR', 'USD', 'EUR'],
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

transactionSchema.index({ user: 1, transactionDate: -1 })

// Create Transaction model
const Transaction = mongoose.model('Transaction', transactionSchema)

export default Transaction

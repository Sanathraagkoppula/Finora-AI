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
const Transaction = mongoose.model('Transaction', transactionSchema)

export default Transaction
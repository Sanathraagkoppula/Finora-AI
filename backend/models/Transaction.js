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
  },

  // ---- Set for imported transactions (statement import / UPI detection) ----

  // Bank reference: UPI UTR/RRN, NEFT/IMPS UTR or cheque/ref number
  referenceId: {
    type: String,
    trim: true,
    maxlength: 64
  },

  // Original bank narration, kept so categories can be re-learned later
  rawDescription: {
    type: String,
    trim: true,
    maxlength: 300
  },

  // Hash of date + type + amount + reference/narration. Unique per user, so the
  // same bank transaction can never be saved twice (see index below).
  fingerprint: {
    type: String,
    maxlength: 80
  },

  // Which import created this transaction (lets the user undo an import)
  importBatch: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ImportBatch',
    index: true
  }

}, {
  timestamps: true
})

transactionSchema.index({ user: 1, transactionDate: -1 })

// Never store the same imported transaction twice for a user
transactionSchema.index(
  { user: 1, fingerprint: 1 },
  { unique: true, partialFilterExpression: { fingerprint: { $type: 'string' } } }
)
transactionSchema.index({ user: 1, referenceId: 1 }, { partialFilterExpression: { referenceId: { $type: 'string' } } })

// Create Transaction model
const Transaction = mongoose.model('Transaction', transactionSchema)

export default Transaction

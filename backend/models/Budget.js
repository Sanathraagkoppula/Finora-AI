import mongoose from 'mongoose'

const budgetSchema = new mongoose.Schema({

  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },

  category: {
    type: String,
    required: true,
    trim: true,
    maxlength: 40
  },

  limit: {
    type: Number,
    required: true,
    min: 1
  }

}, {
  timestamps: true
})

// One budget per category per user
budgetSchema.index({ user: 1, category: 1 }, { unique: true })

const Budget = mongoose.model('Budget', budgetSchema)

export default Budget

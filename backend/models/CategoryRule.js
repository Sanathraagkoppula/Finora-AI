import mongoose from 'mongoose'

// Learned from the user's own category corrections, e.g. "rahul kumar" -> Food.
// Applied before the built-in keyword rules on future imports.
const categoryRuleSchema = new mongoose.Schema({

  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },

  pattern: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
    minlength: 3,
    maxlength: 60
  },

  category: {
    type: String,
    required: true,
    trim: true,
    maxlength: 40
  },

  hits: { type: Number, default: 1 }

}, {
  timestamps: true
})

categoryRuleSchema.index({ user: 1, pattern: 1 }, { unique: true })

const CategoryRule = mongoose.model('CategoryRule', categoryRuleSchema)

export default CategoryRule

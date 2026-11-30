import mongoose from 'mongoose'

const userSchema = new mongoose.Schema({

  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 60
  },

  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    maxlength: 120,
    match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please enter a valid email']
  },

  // Never returned in queries unless explicitly asked for with .select('+passwordHash')
  passwordHash: {
    type: String,
    required: true,
    select: false
  },

  currency: {
    type: String,
    enum: ['INR', 'USD', 'EUR'],
    default: 'INR'
  },

  monthlyIncomeGoal: {
    type: Number,
    min: 0,
    default: 0
  },

  preferences: {
    budgetAlerts: { type: Boolean, default: true },
    weeklyReport: { type: Boolean, default: true },
    aiTips: { type: Boolean, default: true }
  },

  // Increase to invalidate all existing login tokens
  tokenVersion: {
    type: Number,
    default: 0
  }

}, {
  timestamps: true
})

// Shape sent to the frontend
userSchema.methods.toPublic = function () {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    currency: this.currency,
    monthlyIncomeGoal: this.monthlyIncomeGoal,
    preferences: this.preferences,
    createdAt: this.createdAt
  }
}

const User = mongoose.model('User', userSchema)

export default User

import express from 'express'
import mongoose from 'mongoose'
import Budget from '../models/Budget.js'
import { requireAuth } from '../middleware/auth.js'
import { pick } from '../utils/auth.js'

const router = express.Router()
router.use(requireAuth)

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id)


// GET: all budgets for the user
router.get('/', async (req, res, next) => {
  try {
    const budgets = await Budget.find({ user: req.user._id }).sort({ category: 1 })
    res.status(200).json({ success: true, data: budgets })
  } catch (error) {
    next(error)
  }
})


// POST: create a budget (one per category)
router.post('/', async (req, res, next) => {
  try {
    const data = pick(req.body, ['category', 'limit'], 40)
    const exists = await Budget.findOne({ user: req.user._id, category: data.category })
    if (exists) {
      return res.status(409).json({ success: false, message: `You already have a ${data.category} budget` })
    }
    const budget = await Budget.create({ ...data, user: req.user._id })
    res.status(201).json({ success: true, data: budget })
  } catch (error) {
    next(error)
  }
})


// PUT: change the limit
router.put('/:id', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid budget ID' })
    }
    const budget = await Budget.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { $set: pick(req.body, ['limit']) },
      { new: true, runValidators: true }
    )
    if (!budget) {
      return res.status(404).json({ success: false, message: 'Budget not found' })
    }
    res.status(200).json({ success: true, data: budget })
  } catch (error) {
    next(error)
  }
})


// DELETE
router.delete('/:id', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid budget ID' })
    }
    const budget = await Budget.findOneAndDelete({ _id: req.params.id, user: req.user._id })
    if (!budget) {
      return res.status(404).json({ success: false, message: 'Budget not found' })
    }
    res.status(200).json({ success: true, message: 'Budget deleted' })
  } catch (error) {
    next(error)
  }
})


export default router

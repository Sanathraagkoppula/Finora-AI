
import transactionRoutes from './routes/transactionRoutes.js'
import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import connectDB from './config/db.js'

dotenv.config()

const app = express()

app.use(cors({
  origin: 'http://localhost:5173'
}))

app.use(express.json())
app.use('/api/transactions', transactionRoutes)

app.get('/', (req, res) => {
  res.send('AI Finance Tracker API is running!')
})

const startServer = async () => {
  try {
    await connectDB()

    app.listen(process.env.PORT || 5000, () => {
      console.log('Server running on port 5000')
    })
  } catch (error) {
    console.error(error.message)
  }
}

startServer()

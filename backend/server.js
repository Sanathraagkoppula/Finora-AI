import dns from 'dns'
dns.setServers(['8.8.8.8', '1.1.1.1'])   // fixes "querySrv ECONNREFUSED" on some networks

import dotenv from 'dotenv'
dotenv.config()

import connectDB from './config/db.js'

const PORT = process.env.PORT || 5000

// Refuse to start with missing or weak secrets
if (!process.env.MONGODB_URI) {
  console.error('❌ MONGODB_URI is missing in backend/.env')
  process.exit(1)
}
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error('❌ JWT_SECRET is missing or shorter than 32 characters in backend/.env')
  console.error('   Generate one with:  node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"')
  process.exit(1)
}

// Import the app after dotenv so CLIENT_URL etc. are available
const { default: app } = await import('./app.js')

await connectDB()

app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`)
})

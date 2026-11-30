import mongoose from 'mongoose'

// One row of an import preview (kept on the server so the client can't tamper with amounts)
const previewRowSchema = new mongoose.Schema({
  rowId: { type: Number, required: true },
  line: Number,
  date: { type: Date, required: true },
  amount: { type: Number, required: true, min: 0.01 },
  type: { type: String, enum: ['income', 'expense'], required: true },
  description: { type: String, maxlength: 200 },
  rawDescription: { type: String, maxlength: 300 },
  paymentMethod: String,
  referenceId: { type: String, maxlength: 64 },
  category: { type: String, maxlength: 40 },
  categorySource: { type: String, enum: ['user-rule', 'keyword', 'default'] },
  confidence: { type: String, enum: ['high', 'medium', 'low'] },
  fingerprint: String,
  duplicate: { type: String, enum: ['none', 'exact', 'possible'], default: 'none' },
  duplicateOf: { type: mongoose.Schema.Types.ObjectId, ref: 'Transaction' },
  duplicateReason: String
}, { _id: false })

const importBatchSchema = new mongoose.Schema({

  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },

  source: {
    type: String,
    enum: ['statement', 'upi_device'],
    default: 'statement'
  },

  fileName: { type: String, maxlength: 120 },
  fileType: { type: String, enum: ['csv', 'xlsx', 'html', 'pdf', 'json'] },
  fileSize: Number,
  bank: { type: String, maxlength: 60 },

  // preview -> importing -> completed (-> undone)
  status: {
    type: String,
    enum: ['preview', 'importing', 'completed', 'undone'],
    default: 'preview',
    index: true
  },

  periodFrom: Date,
  periodTo: Date,

  stats: {
    found: { type: Number, default: 0 },
    new: { type: Number, default: 0 },
    duplicates: { type: Number, default: 0 },
    possibleDuplicates: { type: Number, default: 0 },
    skippedRows: { type: Number, default: 0 },
    imported: { type: Number, default: 0 },
    notImported: { type: Number, default: 0 },
    removed: { type: Number, default: 0 },
    income: { type: Number, default: 0 },
    expense: { type: Number, default: 0 }
  },

  // Preview rows are only kept until the import is confirmed (or the preview expires)
  rows: { type: [previewRowSchema], select: false },

  consentAt: { type: Date, required: true },
  importedAt: Date,
  undoneAt: Date,

  // Unconfirmed previews are deleted automatically by MongoDB after 1 hour
  expiresAt: Date

}, {
  timestamps: true
})

importBatchSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })
importBatchSchema.index({ user: 1, createdAt: -1 })

const ImportBatch = mongoose.model('ImportBatch', importBatchSchema)

export default ImportBatch

import mongoose from 'mongoose'

const walletTransactionSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['grant', 'test_charge'],
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 1,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 160,
      default: '',
    },
    testSeries: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TestSeries',
      default: null,
    },
    testSeriesTitle: {
      type: String,
      trim: true,
      maxlength: 160,
      default: '',
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true },
)

const studentWalletSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    balance: {
      type: Number,
      min: 0,
      default: 0,
    },
    totalGranted: {
      type: Number,
      min: 0,
      default: 0,
    },
    totalUsed: {
      type: Number,
      min: 0,
      default: 0,
    },
    welcomeTokensGranted: {
      type: Boolean,
      default: false,
    },
    chargedTestSeries: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: 'TestSeries',
      default: [],
    },
    transactions: {
      type: [walletTransactionSchema],
      default: [],
    },
  },
  { timestamps: true },
)

const StudentWallet = mongoose.model('StudentWallet', studentWalletSchema)

export default StudentWallet

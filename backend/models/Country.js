import mongoose from 'mongoose'

const countrySchema = new mongoose.Schema(
  {
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
      select: false,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    nameKey: {
      type: String,
      required: true,
      select: false,
    },
    countryCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      match: /^[A-Z]{2}$/,
    },
    shortName: {
      type: String,
      trim: true,
      maxlength: 40,
      default: '',
    },
    currencyName: {
      type: String,
      trim: true,
      maxlength: 60,
      default: '',
    },
    currencyCode: {
      type: String,
      uppercase: true,
      trim: true,
      match: [/^$|^[A-Z]{3}$/, 'Currency code must be a 3-letter ISO code.'],
      default: '',
    },
    flag: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
      validate: {
        validator: (value) => !value || /^https?:\/\/\S+$/i.test(value),
        message: 'Flag must be a valid HTTP(S) URL.',
      },
    },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_document, record) {
        delete record.nameKey
        return record
      },
    },
  },
)

countrySchema.index({ nameKey: 1 }, { unique: true })
countrySchema.index({ countryCode: 1 }, { unique: true })

const Country = mongoose.model('Country', countrySchema)

export default Country

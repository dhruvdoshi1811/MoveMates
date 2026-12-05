import mongoose from 'mongoose';

export const OFFER_STATUSES = ['pending', 'accepted', 'declined', 'withdrawn'];

const offerSchema = new mongoose.Schema(
  {
    job: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true, index: true },
    helper: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    price: { type: Number, required: true, min: 1, max: 5000 },
    isCounterOffer: { type: Boolean, default: false },
    message: { type: String, default: '', maxlength: 500 },
    hasVehicle: { type: Boolean, default: false },
    canDoStairs: { type: Boolean, default: false },
    status: { type: String, enum: OFFER_STATUSES, default: 'pending' },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  },
);

offerSchema.index({ job: 1, helper: 1 }, { unique: true });

export const Offer = mongoose.model('Offer', offerSchema);

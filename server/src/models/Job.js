import mongoose from 'mongoose';

export const JOB_TYPES = ['packing', 'loading', 'hauling', 'full_move'];
export const JOB_STATUSES = ['open', 'confirmed', 'in_progress', 'completed', 'cancelled'];
export const ACCESS_TYPES = ['ground', 'elevator', 'stairs'];

const pointSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: {
      type: [Number], // [lng, lat]  (GeoJSON order!)
      validate: {
        validator: (v) => Array.isArray(v) && v.length === 2,
        message: 'coordinates must be [lng, lat]',
      },
    },
  },
  { _id: false },
);

const placeSchema = new mongoose.Schema(
  {
    address: { type: String, required: true, trim: true, maxlength: 200 },
    floor: { type: Number, default: 0, min: 0, max: 50 },
    access: { type: String, enum: ACCESS_TYPES, default: 'ground' },
    location: { type: pointSchema, required: true },
  },
  { _id: false },
);

const itemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    quantity: { type: Number, default: 1, min: 1, max: 200 },
  },
  { _id: false },
);

const jobSchema = new mongoose.Schema(
  {
    poster: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 80 },
    type: { type: String, enum: JOB_TYPES, required: true },
    date: { type: Date, required: true }, // start date + time
    estimatedHours: { type: Number, required: true, min: 0.5, max: 12 },
    helpersNeeded: { type: Number, required: true, min: 1, max: 6 },
    pickup: { type: placeSchema, required: true },
    dropoff: { type: placeSchema, required: true },
    items: { type: [itemSchema], default: [] },
    photos: { type: [String], default: [] },
    vehicleNeeded: { type: Boolean, default: false },
    budgetPerHelper: { type: Number, required: true, min: 1, max: 5000 },
    notes: { type: String, default: '', maxlength: 1000 },
    status: { type: String, enum: JOB_STATUSES, default: 'open' },
    acceptedHelpers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    startedAt: Date,
    completedAt: Date,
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

jobSchema.index({ 'pickup.location': '2dsphere' });
jobSchema.index({ status: 1, date: 1 });

export const Job = mongoose.model('Job', jobSchema);

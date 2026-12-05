import mongoose from 'mongoose';

export const ROLES = ['poster', 'helper', 'both'];
export const SKILLS = ['packing', 'lifting', 'assembly', 'driving'];
export const VEHICLES = ['none', 'sedan', 'suv', 'truck'];
export const DAYS = ['M', 'T', 'W', 'Th', 'F', 'Sa', 'Su'];

/**
 * Fields that are safe to show other users. Use with populate:
 *   Job.find().populate('poster', PUBLIC_USER_FIELDS)
 */
export const PUBLIC_USER_FIELDS =
  'name avatarUrl ratingAsHelper ratingAsPoster jobsCompleted helperProfile.vehicle';

const ratingSchema = new mongoose.Schema(
  {
    avg: { type: Number, default: 0, min: 0, max: 5 },
    count: { type: Number, default: 0, min: 0 },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    googleId: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    avatarUrl: { type: String, default: '' },
    role: { type: String, enum: ROLES, default: 'both' },
    onboarded: { type: Boolean, default: false },
    helperProfile: {
      skills: { type: [{ type: String, enum: SKILLS }], default: [] },
      vehicle: { type: String, enum: VEHICLES, default: 'none' },
      hourlyRate: { type: Number, min: 0, max: 200 },
      availability: {
        days: { type: [{ type: String, enum: DAYS }], default: [] },
        preferredHours: { type: String, default: '', maxlength: 100 },
      },
      bio: { type: String, default: '', maxlength: 500 },
    },
    ratingAsHelper: { type: ratingSchema, default: () => ({}) },
    ratingAsPoster: { type: ratingSchema, default: () => ({}) },
    jobsCompleted: { type: Number, default: 0, min: 0 },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        delete ret._id;
        delete ret.__v;
        delete ret.googleId;
        return ret;
      },
    },
  },
);

export const User = mongoose.model('User', userSchema);

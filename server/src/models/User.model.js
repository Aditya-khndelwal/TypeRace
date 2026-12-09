import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 3,
      maxlength: 24,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      enum: ['RACER', 'ADMIN'],
      default: 'RACER',
    },
    isBanned: {
      type: Boolean,
      default: false,
    },
    settings: {
      theme: { type: String, default: 'arcade-clean' },
      sound: { type: Boolean, default: false },
    },
    stats: {
      races: { type: Number, default: 0 },
      avgWpm: { type: Number, default: 0 },
      bestWpm: { type: Number, default: 0 },
      avgAcc: { type: Number, default: 0 },
    },
  },
  { timestamps: true }
);

export const User = mongoose.models.User || mongoose.model('User', userSchema);

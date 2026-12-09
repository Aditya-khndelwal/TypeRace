import mongoose from 'mongoose';

const keystrokeSchema = new mongoose.Schema(
  {
    raceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Race',
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    keys: {
      type: [[Number]],
      default: [],
    },
    checksum: {
      type: String,
      required: true,
    },
    isPersonalBest: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

keystrokeSchema.index({ raceId: 1, userId: 1 }, { unique: true });
keystrokeSchema.index(
  { createdAt: 1 },
  {
    expireAfterSeconds: 30 * 24 * 60 * 60,
    partialFilterExpression: { isPersonalBest: false },
  }
);

export const Keystroke =
  mongoose.models.Keystroke || mongoose.model('Keystroke', keystrokeSchema);

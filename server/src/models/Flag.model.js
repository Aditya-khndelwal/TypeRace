import mongoose from 'mongoose';

const flagSchema = new mongoose.Schema(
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
    reasons: {
      type: [String],
      default: [],
    },
    scores: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    status: {
      type: String,
      enum: ['OPEN', 'CONFIRMED', 'DISMISSED'],
      default: 'OPEN',
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

flagSchema.index({ status: 1, createdAt: -1 });

export const Flag = mongoose.models.Flag || mongoose.model('Flag', flagSchema);

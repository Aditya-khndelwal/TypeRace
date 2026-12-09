import mongoose from 'mongoose';

const textSchema = new mongoose.Schema(
  {
    body: {
      type: String,
      required: true,
    },
    mode: {
      type: String,
      enum: ['QUOTE', 'CODE', 'HINGLISH', 'NUMBERS'],
      required: true,
    },
    source: {
      type: String,
      default: 'Community',
      trim: true,
    },
    length: {
      type: Number,
      required: true,
    },
    difficulty: {
      type: String,
      enum: ['EASY', 'MEDIUM', 'HARD'],
      default: 'MEDIUM',
    },
    status: {
      type: String,
      enum: ['PENDING', 'ACTIVE', 'DISABLED'],
      default: 'PENDING',
    },
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    timesRaced: {
      type: Number,
      default: 0,
    },
    topRun: {
      userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      wpm: { type: Number, default: 0 },
      raceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Race', default: null },
    },
  },
  { timestamps: true }
);

textSchema.index({ mode: 1, status: 1 });

export const Text = mongoose.models.Text || mongoose.model('Text', textSchema);

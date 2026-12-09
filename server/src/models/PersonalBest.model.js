import mongoose from 'mongoose';

const personalBestSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    textId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Text',
      required: true,
    },
    mode: {
      type: String,
      enum: ['QUOTE', 'CODE', 'HINGLISH', 'NUMBERS'],
      default: 'QUOTE',
    },
    netWpm: {
      type: Number,
      required: true,
    },
    raceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Race',
      required: true,
    },
  },
  { timestamps: true }
);

personalBestSchema.index({ userId: 1, textId: 1 }, { unique: true });
personalBestSchema.index({ mode: 1, netWpm: -1 });

export const PersonalBest =
  mongoose.models.PersonalBest || mongoose.model('PersonalBest', personalBestSchema);

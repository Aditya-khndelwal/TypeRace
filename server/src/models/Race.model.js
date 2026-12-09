import mongoose from 'mongoose';

const participantSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    guestName: { type: String, default: null },
    place: { type: Number, default: null },
    netWpm: { type: Number, default: 0 },
    grossWpm: { type: Number, default: 0 },
    acc: { type: Number, default: 0 },
    timeMs: { type: Number, default: 0 },
    dnf: { type: Boolean, default: false },
    flagged: { type: Boolean, default: false },
    reasons: { type: [String], default: [] },
  },
  { _id: false }
);

const raceSchema = new mongoose.Schema(
  {
    roomId: {
      type: String,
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
    startAt: {
      type: Date,
      required: true,
    },
    endedAt: {
      type: Date,
      default: null,
    },
    participants: {
      type: [participantSchema],
      default: [],
    },
  },
  { timestamps: true }
);

raceSchema.index({ 'participants.userId': 1, startAt: -1 });
raceSchema.index({ mode: 1, 'participants.netWpm': -1 });

export const Race = mongoose.models.Race || mongoose.model('Race', raceSchema);

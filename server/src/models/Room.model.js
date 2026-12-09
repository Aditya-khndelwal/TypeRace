import mongoose from 'mongoose';

const roomSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ['PUBLIC', 'PRIVATE'],
      required: true,
    },
    hostId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    mode: {
      type: String,
      enum: ['QUOTE', 'CODE', 'HINGLISH', 'NUMBERS'],
      default: 'QUOTE',
    },
    maxPlayers: {
      type: Number,
      default: 8,
      min: 2,
      max: 8,
    },
    status: {
      type: String,
      enum: ['WAITING', 'COUNTDOWN', 'RUNNING', 'FINISHED'],
      default: 'WAITING',
    },
    currentRaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Race',
      default: null,
    },
  },
  { timestamps: true }
);

export const Room = mongoose.models.Room || mongoose.model('Room', roomSchema);

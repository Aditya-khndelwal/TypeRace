import { Router } from 'express';
import { Race } from '../models/Race.model.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';

const router = Router();

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const race = await Race.findById(req.params.id)
      .populate('textId', 'body mode source length difficulty')
      .populate('participants.userId', 'username')
      .lean();

    if (!race) {
      throw new ApiError(404, 'RACE_NOT_FOUND', 'Race not found');
    }

    const participants = (race.participants || []).map((p) => {
      const populatedUser = p.userId && typeof p.userId === 'object' ? p.userId : null;
      return {
        userId: populatedUser?._id ? populatedUser._id.toString() : p.userId ? String(p.userId) : null,
        username: populatedUser?.username || null,
        guestName: p.guestName || null,
        place: p.place ?? null,
        netWpm: p.netWpm ?? 0,
        grossWpm: p.grossWpm ?? 0,
        acc: p.acc ?? 0,
        timeMs: p.timeMs ?? 0,
        dnf: Boolean(p.dnf),
        flagged: Boolean(p.flagged),
        reasons: p.reasons || [],
      };
    });

    res.status(200).json({
      success: true,
      data: {
        id: race._id.toString(),
        roomId: race.roomId,
        mode: race.mode || race.textId?.mode || 'QUOTE',
        text: race.textId || null,
        startAt: race.startAt,
        endedAt: race.endedAt,
        participants,
      },
    });
  })
);

export default router;

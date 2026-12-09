import { Router } from 'express';
import { getSupabase, isValidUuid } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';

const router = Router();

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!isValidUuid(req.params.id)) {
      throw new ApiError(404, 'RACE_NOT_FOUND', 'Race not found');
    }

    const supabase = getSupabase();
    const { data: race } = await supabase
      .from('races')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();

    if (!race) {
      throw new ApiError(404, 'RACE_NOT_FOUND', 'Race not found');
    }

    let textDoc = null;
    if (race.text_id) {
      const { data } = await supabase
        .from('texts')
        .select('id, body, mode, source, length, difficulty')
        .eq('id', race.text_id)
        .maybeSingle();
      textDoc = data;
    }

    const userIds = [
      ...new Set(
        (race.participants || [])
          .map((p) => p.userId)
          .filter((uid) => uid && isValidUuid(String(uid)))
      ),
    ];

    const userMap = new Map();
    if (userIds.length > 0) {
      const { data: userRows } = await supabase
        .from('users')
        .select('id, username')
        .in('id', userIds);
      for (const u of userRows || []) {
        userMap.set(u.id, u.username);
      }
    }

    const participants = (race.participants || []).map((p) => ({
      userId: p.userId ? String(p.userId) : null,
      username: p.userId ? userMap.get(String(p.userId)) || null : null,
      guestName: p.guestName || null,
      place: p.place ?? null,
      netWpm: p.netWpm ?? 0,
      grossWpm: p.grossWpm ?? 0,
      acc: p.acc ?? 0,
      timeMs: p.timeMs ?? 0,
      dnf: Boolean(p.dnf),
      flagged: Boolean(p.flagged),
      reasons: p.reasons || [],
    }));

    res.status(200).json({
      success: true,
      data: {
        id: race.id.toString(),
        roomId: race.room_id,
        mode: race.mode || textDoc?.mode || 'QUOTE',
        text: textDoc
          ? {
              _id: textDoc.id,
              id: textDoc.id,
              body: textDoc.body,
              mode: textDoc.mode,
              source: textDoc.source,
              length: textDoc.length,
              difficulty: textDoc.difficulty,
            }
          : null,
        startAt: race.start_at,
        endedAt: race.ended_at,
        participants,
      },
    });
  })
);

export default router;

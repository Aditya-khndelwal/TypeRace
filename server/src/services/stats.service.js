import { User } from '../models/User.model.js';
import { Text } from '../models/Text.model.js';
import { PersonalBest } from '../models/PersonalBest.model.js';
import { KeyStat } from '../models/KeyStat.model.js';
import { Keystroke } from '../models/Keystroke.model.js';

function roundOneDecimal(value) {
  return Math.round(value * 10) / 10;
}

/**
 * Applies a finished race result for a single participant:
 * - Skips guests
 * - Updates users.stats (races, avgWpm, bestWpm, avgAcc)
 * - Upserts personalbests & texts.topRun when beaten (unless flagged or DNF)
 * - Upserts keystats with $inc
 */
export async function applyRace(entry) {
  if (!entry) {
    return { skipped: true, reason: 'EMPTY' };
  }

  if (Array.isArray(entry.participants)) {
    const results = [];
    for (const p of entry.participants) {
      results.push(
        await applyRace({
          ...p,
          raceId: entry.raceId || entry._id,
          textId: entry.textId,
          mode: entry.mode,
        })
      );
    }
    return { batch: true, results };
  }

  const {
    userId,
    isGuest = false,
    textId,
    mode,
    raceId,
    netWpm = 0,
    accuracy,
    acc,
    flagged = false,
    dnf = false,
    keyStats = {},
  } = entry;

  if (isGuest || !userId || String(userId).startsWith('guest_')) {
    return { skipped: true, reason: 'GUEST' };
  }

  const accValue = typeof accuracy === 'number' ? accuracy : typeof acc === 'number' ? acc : 0;

  // Always record per-key presses/errors if keys were typed
  const keyEntries = Object.entries(keyStats || {}).filter(
    ([k, v]) => k && v && (v.presses > 0 || v.errors > 0)
  );
  if (keyEntries.length > 0) {
    await KeyStat.bulkWrite(
      keyEntries.map(([key, counts]) => ({
        updateOne: {
          filter: { userId, key },
          update: {
            $inc: {
              presses: counts.presses || 0,
              errors: counts.errors || 0,
            },
          },
          upsert: true,
        },
      }))
    );
  }

  if (dnf || flagged) {
    return {
      skipped: false,
      userId: String(userId),
      statsUpdated: false,
      isNewPersonalBest: false,
      isNewTextTopRun: false,
    };
  }

  const user = await User.findById(userId).select('stats').lean();
  if (!user) {
    return { skipped: true, reason: 'USER_NOT_FOUND' };
  }

  const prev = user.stats || { races: 0, avgWpm: 0, bestWpm: 0, avgAcc: 0 };
  const races = (prev.races || 0) + 1;
  const avgWpm = roundOneDecimal(((prev.avgWpm || 0) * (prev.races || 0) + netWpm) / races);
  const avgAcc = roundOneDecimal(((prev.avgAcc || 0) * (prev.races || 0) + accValue) / races);
  const bestWpm = Math.max(prev.bestWpm || 0, netWpm);

  await User.findByIdAndUpdate(userId, {
    $set: {
      stats: { races, avgWpm, bestWpm, avgAcc },
    },
  });

  let isNewPersonalBest = false;
  let isNewTextTopRun = false;

  if (textId && raceId) {
    const textDoc = await Text.findById(textId).select('mode topRun').lean();
    const resolvedMode = mode || textDoc?.mode || 'QUOTE';

    const existingPb = await PersonalBest.findOne({ userId, textId }).lean();
    if (!existingPb || netWpm > existingPb.netWpm) {
      await PersonalBest.findOneAndUpdate(
        { userId, textId },
        {
          $set: {
            netWpm,
            raceId,
            mode: resolvedMode,
          },
        },
        { upsert: true, new: true }
      );
      await Keystroke.updateOne({ raceId, userId }, { $set: { isPersonalBest: true } }).catch(
        () => {}
      );
      isNewPersonalBest = true;
    }

    if (textDoc) {
      const textUpdate = { $inc: { timesRaced: 1 } };
      if (!textDoc.topRun?.wpm || netWpm > textDoc.topRun.wpm) {
        textUpdate.$set = {
          topRun: { userId, wpm: netWpm, raceId },
        };
        isNewTextTopRun = true;
      }
      await Text.findByIdAndUpdate(textId, textUpdate);
    }
  }

  return {
    skipped: false,
    userId: String(userId),
    statsUpdated: true,
    isNewPersonalBest,
    isNewTextTopRun,
  };
}

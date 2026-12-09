import bcrypt from 'bcrypt';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/models/User.model.js';
import { Text } from '../src/models/Text.model.js';
import { Race } from '../src/models/Race.model.js';
import { Keystroke } from '../src/models/Keystroke.model.js';
import { PersonalBest } from '../src/models/PersonalBest.model.js';
import { KeyStat } from '../src/models/KeyStat.model.js';
import { Flag } from '../src/models/Flag.model.js';
import {
  compressKeystrokes,
  computeKeystrokeChecksum,
} from '../src/services/anticheat.service.js';
import { SEED_TEXTS } from './seedTexts.js';

export const STARTER_TEXTS = SEED_TEXTS;

export const SEED_USERS = [
  { username: 'admin', email: 'admin@demo.com', role: 'ADMIN', baseWpm: 70 },
  { username: 'racer', email: 'racer@demo.com', role: 'RACER', baseWpm: 72 },
  { username: 'neha', email: 'neha@demo.com', role: 'RACER', baseWpm: 68 },
  { username: 'arjun', email: 'arjun@demo.com', role: 'RACER', baseWpm: 84 },
  { username: 'priya', email: 'priya@demo.com', role: 'RACER', baseWpm: 91 },
  { username: 'rohan', email: 'rohan@demo.com', role: 'RACER', baseWpm: 64 },
  { username: 'kavya', email: 'kavya@demo.com', role: 'RACER', baseWpm: 79 },
  { username: 'vikram', email: 'vikram@demo.com', role: 'RACER', baseWpm: 88 },
  { username: 'ananya', email: 'ananya@demo.com', role: 'RACER', baseWpm: 75 },
  { username: 'kabir', email: 'kabir@demo.com', role: 'RACER', baseWpm: 66 },
];

function buildDeterministicKeys(textBody, targetWpm, { constantGapMs = null } = {}) {
  const chars = [...textBody];
  const targetMs = Math.max(5000, Math.round(((chars.length / 5) / Math.max(10, targetWpm)) * 60000));
  const avgGap = constantGapMs || Math.max(25, Math.floor(targetMs / Math.max(1, chars.length)));
  const keys = [];
  let t = constantGapMs ? 60 : 280;

  for (let i = 0; i < chars.length; i += 1) {
    const jitter = constantGapMs ? 0 : ((i * 17) % 35) - 12;
    t += Math.max(12, avgGap + jitter);
    keys.push({ k: chars[i], t });
  }
  return keys;
}

export async function seedFull({ raceCount = 160 } = {}) {
  const adminHash = await bcrypt.hash('Admin@123', 10);
  const racerHash = await bcrypt.hash('Racer@123', 10);

  const userDocs = [];
  for (const spec of SEED_USERS) {
    const passwordHash = spec.role === 'ADMIN' ? adminHash : racerHash;
    const doc = await User.findOneAndUpdate(
      { email: spec.email },
      {
        $setOnInsert: {
          username: spec.username,
          email: spec.email,
          passwordHash,
          role: spec.role,
        },
      },
      { upsert: true, new: true }
    );
    userDocs.push({ ...spec, doc });
  }

  const adminUser = userDocs[0].doc;
  const racers = userDocs.slice(1);

  const textDocs = [];
  for (const item of SEED_TEXTS) {
    const normalizedBody = item.body.normalize('NFC');
    const doc = await Text.findOneAndUpdate(
      { body: normalizedBody },
      {
        $setOnInsert: {
          body: normalizedBody,
          mode: item.mode,
          source: item.source,
          length: normalizedBody.length,
          difficulty: item.difficulty,
          status: item.status || 'ACTIVE',
          submittedBy: adminUser._id,
        },
      },
      { upsert: true, new: true }
    );
    if (doc.status === 'ACTIVE') {
      textDocs.push(doc);
    }
  }

  const now = Date.now();
  const flaggedSpecs = new Map([
    [
      raceCount - 2,
      { racerIdx: 2, wpm: 380, acc: 100, reasons: ['SPEED_CEILING', 'LOW_VARIANCE', 'IMPOSSIBLE_FIRST_KEY'] },
    ],
    [
      raceCount - 1,
      { racerIdx: 8, wpm: 400, acc: 100, reasons: ['SPEED_CEILING', 'LOW_VARIANCE', 'IMPOSSIBLE_FIRST_KEY'] },
    ],
  ]);

  let racesInserted = 0;
  let flagsCreated = 0;

  const userRollup = new Map();
  const pbTracker = new Map();
  const textTopTracker = new Map();
  const keyStatRollup = new Map();

  for (let i = 0; i < raceCount; i += 1) {
    const roomId = `SEED_RACE_${String(i + 1).padStart(3, '0')}`;
    const existingRace = await Race.findOne({ roomId }).select('_id').lean();
    if (existingRace) {
      continue;
    }

    const textDoc = textDocs[i % textDocs.length];
    // Spread across today (first 32), last 7 days (next 60), and 8-30 days ago (rest)
    let ageMs;
    if (i < 32) {
      ageMs = (i % 8) * 30 * 60 * 1000; // within last 4 hours (today UTC)
    } else if (i < 92) {
      ageMs = (1 + (i % 6)) * 24 * 60 * 60 * 1000;
    } else {
      ageMs = (8 + (i % 20)) * 24 * 60 * 60 * 1000;
    }

    const startAt = new Date(now - ageMs - 60000);
    const endedAt = new Date(now - ageMs);

    const p1 = racers[i % racers.length];
    const p2 = racers[(i + 3) % racers.length];
    const flaggedCfg = flaggedSpecs.get(i);

    const entries = [p1, p2].map((r, slot) => {
      const variation = ((i + slot * 5) % 15) - 6;
      const netWpm = Math.max(35, r.baseWpm + variation);
      const acc = Math.round((93.5 + ((i + slot * 3) % 60) / 10) * 10) / 10;
      const timeMs = Math.round(((textDoc.length / 5) / netWpm) * 60000);
      return {
        racer: r,
        netWpm,
        grossWpm: netWpm + 2,
        acc: Math.min(99.8, acc),
        timeMs,
        flagged: false,
        reasons: [],
      };
    });

    if (flaggedCfg) {
      const cheater = racers[flaggedCfg.racerIdx];
      entries.push({
        racer: cheater,
        netWpm: flaggedCfg.wpm,
        grossWpm: flaggedCfg.wpm,
        acc: flaggedCfg.acc,
        timeMs: Math.round(((textDoc.length / 5) / flaggedCfg.wpm) * 60000),
        flagged: true,
        reasons: flaggedCfg.reasons,
      });
    }

    // Sort clean entries by netWpm desc for places; flagged still gets recorded
    entries.sort((a, b) => b.netWpm - a.netWpm);
    const participants = entries.map((e, idx) => ({
      userId: e.racer.doc._id,
      place: idx + 1,
      netWpm: e.netWpm,
      grossWpm: e.grossWpm,
      acc: e.acc,
      timeMs: e.timeMs,
      dnf: false,
      flagged: e.flagged,
      reasons: e.reasons,
    }));

    const raceDoc = await Race.create({
      roomId,
      textId: textDoc._id,
      mode: textDoc.mode,
      startAt,
      endedAt,
      participants,
    });
    racesInserted += 1;

    for (const e of entries) {
      const userIdStr = e.racer.doc._id.toString();
      const rawKeys = buildDeterministicKeys(textDoc.body, e.netWpm, {
        constantGapMs: e.flagged ? 30 : null,
      });
      const compressed = compressKeystrokes(rawKeys);
      const checksum = computeKeystrokeChecksum(compressed);

      await Keystroke.findOneAndUpdate(
        { raceId: raceDoc._id, userId: e.racer.doc._id },
        {
          $setOnInsert: {
            keys: compressed,
            checksum,
            isPersonalBest: !e.flagged,
          },
        },
        { upsert: true }
      );

      if (e.flagged) {
        await Flag.create({
          raceId: raceDoc._id,
          userId: e.racer.doc._id,
          reasons: e.reasons,
          scores: {
            weightedScore: 0.9,
            netWpm: e.netWpm,
            stdDevMs: 0,
            firstKeyMs: 60,
          },
          status: 'OPEN',
        });
        flagsCreated += 1;
        continue;
      }

      // Accumulate clean stats
      const cur = userRollup.get(userIdStr) || { races: 0, wpmSum: 0, accSum: 0, bestWpm: 0 };
      cur.races += 1;
      cur.wpmSum += e.netWpm;
      cur.accSum += e.acc;
      cur.bestWpm = Math.max(cur.bestWpm, e.netWpm);
      userRollup.set(userIdStr, cur);

      const pbKey = `${userIdStr}:${textDoc._id.toString()}`;
      const existingPb = pbTracker.get(pbKey);
      if (!existingPb || e.netWpm > existingPb.netWpm) {
        pbTracker.set(pbKey, {
          userId: e.racer.doc._id,
          textId: textDoc._id,
          mode: textDoc.mode,
          netWpm: e.netWpm,
          raceId: raceDoc._id,
        });
      }

      const textKey = textDoc._id.toString();
      const top = textTopTracker.get(textKey);
      if (!top || e.netWpm > top.wpm) {
        textTopTracker.set(textKey, {
          userId: e.racer.doc._id,
          wpm: e.netWpm,
          raceId: raceDoc._id,
        });
      }

      // Sample keystats from first 25 chars of text
      for (let kIdx = 0; kIdx < Math.min(25, textDoc.body.length); kIdx += 1) {
        const ch = textDoc.body[kIdx];
        const ksKey = `${userIdStr}:${ch}`;
        const ks = keyStatRollup.get(ksKey) || { userId: e.racer.doc._id, key: ch, presses: 0, errors: 0 };
        ks.presses += 1;
        if ((i + kIdx) % 23 === 0) {
          ks.errors += 1;
        }
        keyStatRollup.set(ksKey, ks);
      }
    }
  }

  for (const [userIdStr, sum] of userRollup.entries()) {
    const existing = await User.findById(userIdStr).select('stats').lean();
    const prev = existing?.stats || { races: 0, avgWpm: 0, bestWpm: 0, avgAcc: 0 };
    const totalRaces = (prev.races || 0) + sum.races;
    const avgWpm = Math.round((((prev.avgWpm || 0) * (prev.races || 0) + sum.wpmSum) / totalRaces) * 10) / 10;
    const avgAcc = Math.round((((prev.avgAcc || 0) * (prev.races || 0) + sum.accSum) / totalRaces) * 10) / 10;
    const bestWpm = Math.max(prev.bestWpm || 0, sum.bestWpm);

    await User.findByIdAndUpdate(userIdStr, {
      $set: { stats: { races: totalRaces, avgWpm, bestWpm, avgAcc } },
    });
  }

  for (const pb of pbTracker.values()) {
    const current = await PersonalBest.findOne({ userId: pb.userId, textId: pb.textId }).lean();
    if (!current || pb.netWpm > current.netWpm) {
      await PersonalBest.findOneAndUpdate(
        { userId: pb.userId, textId: pb.textId },
        { $set: { netWpm: pb.netWpm, raceId: pb.raceId, mode: pb.mode } },
        { upsert: true }
      );
    }
  }

  for (const [textId, top] of textTopTracker.entries()) {
    const tDoc = await Text.findById(textId).select('topRun').lean();
    if (!tDoc?.topRun?.wpm || top.wpm > tDoc.topRun.wpm) {
      await Text.findByIdAndUpdate(textId, { $set: { topRun: top }, $inc: { timesRaced: 1 } });
    }
  }

  if (keyStatRollup.size > 0) {
    await KeyStat.bulkWrite(
      [...keyStatRollup.values()].map((ks) => ({
        updateOne: {
          filter: { userId: ks.userId, key: ks.key },
          update: { $inc: { presses: ks.presses, errors: ks.errors } },
          upsert: true,
        },
      }))
    );
  }

  return {
    users: userDocs.length,
    texts: SEED_TEXTS.length,
    racesInserted,
    flagsCreated,
  };
}

// Keep alias so Stage 1.5 references stay compatible
export const seedSkeleton = seedFull;

const isMainModule =
  process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'));

if (isMainModule) {
  connectDB()
    .then(() => seedFull())
    .then(async (summary) => {
      const [usersCount, textsCount, racesCount, pbsCount, openFlagsCount] = await Promise.all([
        User.countDocuments(),
        Text.countDocuments(),
        Race.countDocuments(),
        PersonalBest.countDocuments(),
        Flag.countDocuments({ status: 'OPEN' }),
      ]);
      console.log('Full seed complete:', {
        ...summary,
        totals: {
          users: usersCount,
          texts: textsCount,
          races: racesCount,
          personalBests: pbsCount,
          openFlags: openFlagsCount,
        },
      });
      await disconnectDB();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('Seed failed:', err);
      await disconnectDB().catch(() => {});
      process.exit(1);
    });
}

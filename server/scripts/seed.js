import bcrypt from 'bcrypt';
import { connectDB, disconnectDB, getSupabase } from '../src/config/db.js';
import {
  compressKeystrokes,
  computeKeystrokeChecksum,
} from '../src/services/anticheat.service.js';
import { SEED_TEXTS } from './seedTexts.js';

export const STARTER_TEXTS = SEED_TEXTS;

export const SEED_USERS = [
  { username: 'admin', email: 'admin@demo.com', role: 'ADMIN', baseWpm: 70 },
  { username: 'racer', email: 'racer@demo.com', role: 'RACER', baseWpm: 72 },
  { username: 'neha', email: 'neha@example.com', role: 'RACER', baseWpm: 68 },
  { username: 'arjun', email: 'arjun@example.com', role: 'RACER', baseWpm: 84 },
  { username: 'priya', email: 'priya@example.com', role: 'RACER', baseWpm: 91 },
  { username: 'rohan', email: 'rohan@example.com', role: 'RACER', baseWpm: 64 },
  { username: 'kavya', email: 'kavya@example.com', role: 'RACER', baseWpm: 79 },
  { username: 'vikram', email: 'vikram@example.com', role: 'RACER', baseWpm: 88 },
  { username: 'ananya', email: 'ananya@example.com', role: 'RACER', baseWpm: 75 },
  { username: 'kabir', email: 'kabir@example.com', role: 'RACER', baseWpm: 66 },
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
  const supabase = getSupabase();
  const adminHash = await bcrypt.hash('Admin@123', 10);
  const racerHash = await bcrypt.hash('Racer@123', 10);

  const userDocs = [];
  for (const spec of SEED_USERS) {
    const { data: existing } = await supabase
      .from('users')
      .select('*')
      .eq('email', spec.email)
      .maybeSingle();

    let doc = existing;
    if (!doc) {
      const passwordHash = spec.role === 'ADMIN' ? adminHash : racerHash;
      const { data: created, error } = await supabase
        .from('users')
        .insert({
          username: spec.username,
          email: spec.email,
          password_hash: passwordHash,
          role: spec.role,
        })
        .select('*')
        .single();
      if (error) throw new Error(`Seed user failed: ${error.message}`);
      doc = created;
    }
    userDocs.push({ ...spec, doc });
  }

  const adminUser = userDocs[0].doc;
  const racers = userDocs.slice(1);

  const textDocs = [];
  for (const item of SEED_TEXTS) {
    const normalizedBody = item.body.normalize('NFC');
    const { data: existing } = await supabase
      .from('texts')
      .select('*')
      .eq('body', normalizedBody)
      .maybeSingle();

    let doc = existing;
    if (!doc) {
      const { data: created, error } = await supabase
        .from('texts')
        .insert({
          body: normalizedBody,
          mode: item.mode,
          source: item.source,
          length: normalizedBody.length,
          difficulty: item.difficulty,
          status: item.status || 'ACTIVE',
          submitted_by: adminUser.id,
        })
        .select('*')
        .single();
      if (error) throw new Error(`Seed text failed: ${error.message}`);
      doc = created;
    }
    if (doc.status === 'ACTIVE') {
      textDocs.push(doc);
    }
  }

  const { count: existingRaceCount } = await supabase
    .from('races')
    .select('id', { head: true, count: 'exact' });

  const seededMarkerExists = (existingRaceCount ?? 0) >= raceCount;

  if (!seededMarkerExists && textDocs.length > 0) {
    const now = Date.now();
    const userAgg = new Map(racers.map((r) => [r.doc.id, { races: 0, wpmSum: 0, accSum: 0, bestWpm: 0 }]));
    const pbMap = new Map();
    const textTopMap = new Map();
    const keyAgg = new Map();

    for (let i = 0; i < raceCount; i += 1) {
      const text = textDocs[i % textDocs.length];
      const p1Spec = racers[i % racers.length];
      const p2Spec = racers[(i + 3) % racers.length];
      const p1Wpm = p1Spec.baseWpm + ((i * 5) % 15) - 5;
      const p2Wpm = p2Spec.baseWpm + ((i * 3) % 13) - 6;
      const p1Acc = Math.round((95 + (i % 5) * 0.9) * 10) / 10;
      const p2Acc = Math.round((93.5 + (i % 6) * 0.8) * 10) / 10;

      const startAt = new Date(now - (raceCount - i) * 60 * 60 * 1000);
      const p1TimeMs = Math.round(((text.length / 5) / p1Wpm) * 60000);
      const p2TimeMs = Math.round(((text.length / 5) / p2Wpm) * 60000);
      const p1First = p1TimeMs <= p2TimeMs;

      const participants = [
        {
          userId: p1Spec.doc.id,
          place: p1First ? 1 : 2,
          netWpm: p1Wpm,
          grossWpm: p1Wpm + 2,
          acc: p1Acc,
          timeMs: p1TimeMs,
          dnf: false,
          flagged: false,
          reasons: [],
        },
        {
          userId: p2Spec.doc.id,
          place: p1First ? 2 : 1,
          netWpm: p2Wpm,
          grossWpm: p2Wpm + 2,
          acc: p2Acc,
          timeMs: p2TimeMs,
          dnf: false,
          flagged: false,
          reasons: [],
        },
      ];

      const { data: raceRow } = await supabase
        .from('races')
        .insert({
          room_id: `SEED_${String(i + 1).padStart(3, '0')}`,
          text_id: text.id,
          mode: text.mode,
          start_at: startAt.toISOString(),
          ended_at: new Date(startAt.getTime() + Math.max(p1TimeMs, p2TimeMs)).toISOString(),
          participants,
        })
        .select('*')
        .single();

      for (const [spec, wpm, acc] of [
        [p1Spec, p1Wpm, p1Acc],
        [p2Spec, p2Wpm, p2Acc],
      ]) {
        const agg = userAgg.get(spec.doc.id);
        agg.races += 1;
        agg.wpmSum += wpm;
        agg.accSum += acc;
        agg.bestWpm = Math.max(agg.bestWpm, wpm);

        const pbKey = `${spec.doc.id}:${text.id}`;
        const prevPb = pbMap.get(pbKey);
        if (!prevPb || wpm > prevPb.net_wpm) {
          pbMap.set(pbKey, {
            user_id: spec.doc.id,
            text_id: text.id,
            mode: text.mode,
            net_wpm: wpm,
            acc,
            race_id: raceRow.id,
          });
        }

        const prevTop = textTopMap.get(text.id);
        if (!prevTop || wpm > prevTop.wpm) {
          textTopMap.set(text.id, { userId: spec.doc.id, wpm, raceId: raceRow.id });
        }
      }

      if (i % 8 === 0) {
        const compressed = compressKeystrokes(buildDeterministicKeys(text.body, p1Wpm));
        await supabase.from('keystrokes').upsert(
          {
            race_id: raceRow.id,
            user_id: p1Spec.doc.id,
            keys: compressed,
            checksum: computeKeystrokeChecksum(compressed),
            is_personal_best: true,
          },
          { onConflict: 'race_id,user_id' }
        );
      }

      for (const ch of ['e', 't', 'a', 'o', 's', 'r', 'q', 'z']) {
        const k = `${p1Spec.doc.id}:${ch}`;
        const cur = keyAgg.get(k) || { user_id: p1Spec.doc.id, key: ch, presses: 0, errors: 0 };
        cur.presses += 12;
        cur.errors += ch === 'q' || ch === 'z' ? 2 : 0;
        keyAgg.set(k, cur);
      }
    }

    for (const [uid, agg] of userAgg.entries()) {
      if (agg.races > 0) {
        await supabase
          .from('users')
          .update({
            stats: {
              races: agg.races,
              avgWpm: Math.round((agg.wpmSum / agg.races) * 10) / 10,
              bestWpm: agg.bestWpm,
              avgAcc: Math.round((agg.accSum / agg.races) * 10) / 10,
            },
          })
          .eq('id', uid);
      }
    }

    if (pbMap.size > 0) {
      await supabase
        .from('personalbests')
        .upsert(Array.from(pbMap.values()), { onConflict: 'user_id,text_id' });
    }

    for (const [tid, topRun] of textTopMap.entries()) {
      await supabase.from('texts').update({ top_run: topRun }).eq('id', tid);
      const localText = textDocs.find((t) => t.id === tid);
      if (localText) {
        localText.top_run = topRun;
      }
    }

    if (keyAgg.size > 0) {
      await supabase
        .from('keystats')
        .upsert(Array.from(keyAgg.values()), { onConflict: 'user_id,key' });
    }
  }

  // Repair / ensure every active text's top_run has persisted keystrokes (fixes partial/legacy seeds)
  const { data: allActiveTexts } = await supabase
    .from('texts')
    .select('id, body, top_run')
    .eq('status', 'ACTIVE');

  for (const text of allActiveTexts || []) {
    const topRun = text.top_run;
    if (!topRun?.raceId || !topRun?.userId) continue;
    const { data: existingKs } = await supabase
      .from('keystrokes')
      .select('id')
      .eq('race_id', String(topRun.raceId))
      .eq('user_id', String(topRun.userId))
      .maybeSingle();

    if (!existingKs) {
      const [{ data: raceExists }, { data: userExists }] = await Promise.all([
        supabase.from('races').select('id').eq('id', String(topRun.raceId)).maybeSingle(),
        supabase.from('users').select('id').eq('id', String(topRun.userId)).maybeSingle(),
      ]);
      if (!raceExists || !userExists) continue;

      const compressed = compressKeystrokes(
        buildDeterministicKeys(text.body, Number(topRun.wpm) || 70)
      );
      await supabase.from('keystrokes').upsert(
        {
          race_id: String(topRun.raceId),
          user_id: String(topRun.userId),
          keys: compressed,
          checksum: computeKeystrokeChecksum(compressed),
          is_personal_best: true,
        },
        { onConflict: 'race_id,user_id' }
      );
    }
  }

  // Seed 2 OPEN anti-cheat flags idempotently
  const { count: openFlagsCount } = await supabase
    .from('flags')
    .select('id', { head: true, count: 'exact' })
    .eq('status', 'OPEN');

  if ((openFlagsCount ?? 0) < 2 && textDocs.length > 0) {
    const needed = 2 - (openFlagsCount ?? 0);
    for (let f = 0; f < needed; f += 1) {
      const suspect = racers[(f + 2) % racers.length];
      const text = textDocs[f % textDocs.length];
      const keys = buildDeterministicKeys(text.body, 360, { constantGapMs: 30 });
      const compressed = compressKeystrokes(keys);
      const { data: flaggedRace } = await supabase
        .from('races')
        .insert({
          room_id: `FLAG_SEED_${f + 1}`,
          text_id: text.id,
          mode: text.mode,
          start_at: new Date(Date.now() - (f + 1) * 3600 * 1000).toISOString(),
          ended_at: new Date(Date.now() - (f + 1) * 3600 * 1000 + 8000).toISOString(),
          participants: [
            {
              userId: suspect.doc.id,
              place: 1,
              netWpm: 360,
              grossWpm: 360,
              acc: 100,
              timeMs: 8000,
              dnf: false,
              flagged: true,
              reasons: ['SPEED_CEILING', 'LOW_VARIANCE'],
            },
          ],
        })
        .select('*')
        .single();

      await supabase.from('keystrokes').upsert(
        {
          race_id: flaggedRace.id,
          user_id: suspect.doc.id,
          keys: compressed,
          checksum: computeKeystrokeChecksum(compressed),
          is_personal_best: false,
        },
        { onConflict: 'race_id,user_id' }
      );

      await supabase.from('flags').insert({
        race_id: flaggedRace.id,
        user_id: suspect.doc.id,
        reasons: ['SPEED_CEILING', 'LOW_VARIANCE'],
        scores: { total: 1.6 },
        status: 'OPEN',
      });
    }
  }

  return {
    usersCount: userDocs.length,
    textsCount: textDocs.length,
  };
}

export async function seed() {
  await connectDB();
  const result = await seedFull();
  console.log(`Seed complete: ${result.usersCount} users, ${result.textsCount} active texts`);
  return result;
}

const isMainModule =
  process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'));

if (isMainModule) {
  seed()
    .then(() => disconnectDB())
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}

import bcrypt from 'bcrypt';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/models/User.model.js';
import { Text } from '../src/models/Text.model.js';

export const STARTER_TEXTS = [
  {
    body: 'Practice does not make perfect. Only perfect practice makes perfect, because steady focus turns small habits into lasting speed and accuracy.',
    mode: 'QUOTE',
    source: 'Original',
    difficulty: 'EASY',
  },
  {
    body: 'Simplicity is prerequisite for reliability. Before optimizing any line of code, make sure your design is clear, honest, and easy to reason about.',
    mode: 'QUOTE',
    source: 'Edsger Dijkstra (paraphrased)',
    difficulty: 'MEDIUM',
  },
  {
    body: 'The secret of getting ahead is getting started. Break complex tasks into small manageable steps and finish one solid piece at a time.',
    mode: 'QUOTE',
    source: 'Public Domain',
    difficulty: 'EASY',
  },
  {
    body: 'const computeWpm = (chars, ms) => (ms > 0 ? Math.round((chars / 5) / (ms / 60000)) : 0); export default computeWpm;',
    mode: 'CODE',
    source: 'TypeRace Snippets',
    difficulty: 'MEDIUM',
  },
  {
    body: "async function fetchRaceState(roomId) { const res = await fetch('/api/v1/rooms/' + roomId); if (!res.ok) throw new Error('Room missing'); return res.json(); }",
    mode: 'CODE',
    source: 'TypeRace Snippets',
    difficulty: 'HARD',
  },
  {
    body: 'const uniqueSorted = (arr) => Array.from(new Set(arr)).sort((a, b) => a - b); console.log(uniqueSorted([42, 7, 19, 7, 3]));',
    mode: 'CODE',
    source: 'TypeRace Snippets',
    difficulty: 'MEDIUM',
  },
  {
    body: 'Aaj raat coding marathon hai, chai aur biscuit ready rakho kyunki live leaderboard pe top rank laani hai bina ek bhi typo kiye.',
    mode: 'HINGLISH',
    source: 'TypeRace Hinglish',
    difficulty: 'EASY',
  },
  {
    body: 'Subah jaldi uthke mock test diya aur score dekh ke maza aa gaya, ab bas typing speed aur accuracy dono ko next level le jaana hai.',
    mode: 'HINGLISH',
    source: 'TypeRace Hinglish',
    difficulty: 'MEDIUM',
  },
  {
    body: 'Order #4829 shipped at 09:45 AM; tracking ID 7710-3948-2205. Total: $1,249.50 (tax 18.5%, discount -75.00). Confirm before 17:30!',
    mode: 'NUMBERS',
    source: 'TypeRace Numbers',
    difficulty: 'HARD',
  },
  {
    body: 'Server latency report: p50 = 18.4 ms, p95 = 64.2 ms, p99 = 112.9 ms across 50 racers in 7 rooms; error rate 0.02% at 200 ms batches.',
    mode: 'NUMBERS',
    source: 'TypeRace Numbers',
    difficulty: 'MEDIUM',
  },
];

export async function seedSkeleton() {
  const adminHash = await bcrypt.hash('Admin@123', 10);
  const racerHash = await bcrypt.hash('Racer@123', 10);

  const admin = await User.findOneAndUpdate(
    { email: 'admin@demo.com' },
    {
      $setOnInsert: {
        username: 'admin',
        email: 'admin@demo.com',
        passwordHash: adminHash,
        role: 'ADMIN',
      },
    },
    { upsert: true, new: true }
  );

  const racer = await User.findOneAndUpdate(
    { email: 'racer@demo.com' },
    {
      $setOnInsert: {
        username: 'racer',
        email: 'racer@demo.com',
        passwordHash: racerHash,
        role: 'RACER',
      },
    },
    { upsert: true, new: true }
  );

  let textsUpserted = 0;
  for (const item of STARTER_TEXTS) {
    const normalizedBody = item.body.normalize('NFC');
    await Text.findOneAndUpdate(
      { body: normalizedBody },
      {
        $setOnInsert: {
          body: normalizedBody,
          mode: item.mode,
          source: item.source,
          length: normalizedBody.length,
          difficulty: item.difficulty,
          status: 'ACTIVE',
          submittedBy: admin._id,
        },
      },
      { upsert: true, new: true }
    );
    textsUpserted += 1;
  }

  return {
    adminId: admin._id.toString(),
    racerId: racer._id.toString(),
    textsCount: textsUpserted,
  };
}

const isMainModule =
  process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'));

if (isMainModule) {
  connectDB()
    .then(() => seedSkeleton())
    .then((summary) => {
      console.log('Seed skeleton complete:', summary);
      return disconnectDB();
    })
    .then(() => process.exit(0))
    .catch(async (err) => {
      console.error('Seed failed:', err);
      await disconnectDB().catch(() => {});
      process.exit(1);
    });
}

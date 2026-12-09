export function mapUser(row) {
  if (!row) return null;
  return {
    _id: row.id,
    id: row.id,
    username: row.username,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    isBanned: Boolean(row.is_banned),
    settings: row.settings || { theme: 'dark', sound: false },
    stats: row.stats || { races: 0, avgWpm: 0, bestWpm: 0, avgAcc: 0 },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapText(row) {
  if (!row) return null;
  return {
    _id: row.id,
    id: row.id,
    body: row.body,
    mode: row.mode,
    source: row.source,
    length: row.length,
    difficulty: row.difficulty,
    status: row.status,
    submittedBy: row.submitted_by,
    timesRaced: row.times_raced ?? 0,
    topRun: row.top_run || { userId: null, wpm: 0, raceId: null },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapRoom(row) {
  if (!row) return null;
  return {
    _id: row.id,
    id: row.id,
    code: row.code,
    type: row.type,
    hostId: row.host_id,
    mode: row.mode,
    maxPlayers: row.max_players,
    status: row.status,
    currentRaceId: row.current_race_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapRace(row) {
  if (!row) return null;
  return {
    _id: row.id,
    id: row.id,
    roomId: row.room_id,
    textId: row.text_id,
    mode: row.mode,
    startAt: row.start_at,
    endedAt: row.ended_at,
    participants: Array.isArray(row.participants) ? row.participants : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapKeystroke(row) {
  if (!row) return null;
  return {
    _id: row.id,
    id: row.id,
    raceId: row.race_id,
    userId: row.user_id,
    keys: Array.isArray(row.keys) ? row.keys : [],
    checksum: row.checksum,
    isPersonalBest: Boolean(row.is_personal_best),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapPersonalBest(row) {
  if (!row) return null;
  return {
    _id: row.id,
    id: row.id,
    userId: row.user_id,
    textId: row.text_id,
    mode: row.mode,
    netWpm: Number(row.net_wpm) || 0,
    acc: Number(row.acc) || 0,
    raceId: row.race_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapKeyStat(row) {
  if (!row) return null;
  return {
    _id: row.id,
    id: row.id,
    userId: row.user_id,
    key: row.key,
    presses: row.presses || 0,
    errors: row.errors || 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapFlag(row) {
  if (!row) return null;
  return {
    _id: row.id,
    id: row.id,
    raceId: row.race_id,
    userId: row.user_id,
    reasons: Array.isArray(row.reasons) ? row.reasons : [],
    scores: row.scores || {},
    status: row.status,
    reviewedBy: row.reviewed_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function parseSortParam(sortRaw, columnMap = {}, defaultCol = 'created_at') {
  const raw = typeof sortRaw === 'string' && sortRaw.trim() ? sortRaw.trim() : `-${defaultCol}`;
  const ascending = !raw.startsWith('-');
  const field = raw.replace(/^-/, '');
  return {
    column: columnMap[field] || defaultCol,
    ascending,
  };
}

import { getSupabase, isValidUuid } from '../config/db.js';
import { mapText } from '../utils/dbHelpers.js';

export const TEXT_MODES = ['QUOTE', 'CODE', 'HINGLISH', 'NUMBERS'];
export const TEXT_DIFFICULTIES = ['EASY', 'MEDIUM', 'HARD'];
export const TEXT_STATUSES = ['PENDING', 'ACTIVE', 'DISABLED'];

const STANDARD_KEYBOARD_REGEX = /^[\x20-\x7E]+$/;

/**
 * Normalizes submitted text to NFC and checks length (80-400) + standard keyboard charset.
 */
export function validateAndNormalizeTextBody(rawBody) {
  if (typeof rawBody !== 'string') {
    return { valid: false, reason: 'Text body must be a string' };
  }
  const normalized = rawBody.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (normalized.length < 80 || normalized.length > 400) {
    return { valid: false, reason: 'Text must be between 80 and 400 characters' };
  }
  if (!STANDARD_KEYBOARD_REGEX.test(normalized)) {
    return {
      valid: false,
      reason: 'Text may only contain characters available on a standard keyboard',
    };
  }
  return { valid: true, body: normalized };
}

/**
 * Picks a random ACTIVE text for the given mode (or any mode if omitted).
 */
export async function getRandomText(mode) {
  const supabase = getSupabase();
  let query = supabase.from('texts').select('*').eq('status', 'ACTIVE');
  if (mode && TEXT_MODES.includes(mode)) {
    query = query.eq('mode', mode);
  }
  const { data: rows, error } = await query;
  if (error || !rows || rows.length === 0) {
    return null;
  }
  const pick = rows[Math.floor(Math.random() * rows.length)];
  return mapText(pick);
}

/**
 * Fetches the top run's keystrokes, WPM, and userId for a given text (for ghost races).
 */
export async function getTopRun(textId) {
  if (!isValidUuid(String(textId))) {
    return null;
  }
  const supabase = getSupabase();
  const { data: textRow } = await supabase
    .from('texts')
    .select('top_run')
    .eq('id', String(textId))
    .maybeSingle();

  const topRun = textRow?.top_run;
  if (!topRun?.raceId || !topRun?.userId) {
    return null;
  }

  const { data: keystrokeRow } = await supabase
    .from('keystrokes')
    .select('keys')
    .eq('race_id', String(topRun.raceId))
    .eq('user_id', String(topRun.userId))
    .maybeSingle();

  if (!keystrokeRow) {
    return null;
  }

  return {
    keys: keystrokeRow.keys || [],
    wpm: topRun.wpm,
    userId: String(topRun.userId),
  };
}

export function buildPaginationQuery(query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  const sortRaw = typeof query.sort === 'string' && query.sort.trim() ? query.sort.trim() : '-createdAt';
  const search = typeof query.search === 'string' ? query.search.trim() : '';
  return { page, limit, sort: sortRaw, search };
}

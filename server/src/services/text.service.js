import { Text } from '../models/Text.model.js';
import { Keystroke } from '../models/Keystroke.model.js';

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
  const filter = { status: 'ACTIVE' };
  if (mode && TEXT_MODES.includes(mode)) {
    filter.mode = mode;
  }

  const count = await Text.countDocuments(filter);
  if (count === 0) {
    return null;
  }

  const skip = Math.floor(Math.random() * count);
  return Text.findOne(filter).skip(skip).lean();
}

/**
 * Fetches the top run's keystrokes, WPM, and userId for a given text (for ghost races).
 */
export async function getTopRun(textId) {
  const text = await Text.findById(textId).select('topRun').lean();
  if (!text?.topRun?.raceId || !text?.topRun?.userId) {
    return null;
  }

  const keystrokeDoc = await Keystroke.findOne({
    raceId: text.topRun.raceId,
    userId: text.topRun.userId,
  })
    .select('keys')
    .lean();

  if (!keystrokeDoc) {
    return null;
  }

  return {
    keys: keystrokeDoc.keys || [],
    wpm: text.topRun.wpm,
    userId: text.topRun.userId.toString(),
  };
}

export function buildPaginationQuery(query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  const sortRaw = typeof query.sort === 'string' && query.sort.trim() ? query.sort.trim() : '-createdAt';
  const search = typeof query.search === 'string' ? query.search.trim() : '';
  return { page, limit, sort: sortRaw, search };
}

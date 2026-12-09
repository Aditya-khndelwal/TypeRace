import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { Race } from '../src/models/Race.model.js';
import { PersonalBest } from '../src/models/PersonalBest.model.js';
import { Keystroke } from '../src/models/Keystroke.model.js';
import { KeyStat } from '../src/models/KeyStat.model.js';
import { User } from '../src/models/User.model.js';
import { Text } from '../src/models/Text.model.js';
import { Room } from '../src/models/Room.model.js';
import { Flag } from '../src/models/Flag.model.js';

describe('Mongoose models and indexes (Stage 1.3)', () => {
  it('has exactly 8 model files in server/src/models', () => {
    const modelsDir = path.resolve(process.cwd(), 'src/models');
    const files = fs.readdirSync(modelsDir);
    expect(files.length).toBe(8);
  });

  it('defines all 8 Mongoose models', () => {
    expect(User.modelName).toBe('User');
    expect(Text.modelName).toBe('Text');
    expect(Room.modelName).toBe('Room');
    expect(Race.modelName).toBe('Race');
    expect(Keystroke.modelName).toBe('Keystroke');
    expect(PersonalBest.modelName).toBe('PersonalBest');
    expect(KeyStat.modelName).toBe('KeyStat');
    expect(Flag.modelName).toBe('Flag');
  });

  it('defines participants.userId + startAt index on Race', () => {
    const indexes = Race.schema.indexes();
    const hasHistoryIdx = indexes.some(
      ([fields]) => fields['participants.userId'] === 1 && fields.startAt === -1
    );
    expect(hasHistoryIdx).toBe(true);
  });

  it('defines unique { userId, textId } index on PersonalBest', () => {
    const indexes = PersonalBest.schema.indexes();
    const hasUniquePb = indexes.some(
      ([fields, opts]) => fields.userId === 1 && fields.textId === 1 && opts?.unique === true
    );
    expect(hasUniquePb).toBe(true);
  });
});

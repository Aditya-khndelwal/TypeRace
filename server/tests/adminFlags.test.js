import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { Flag } from '../src/models/Flag.model.js';
import { Race } from '../src/models/Race.model.js';
import { User } from '../src/models/User.model.js';
import adminFlagsRoutes from '../src/routes/adminFlags.routes.js';

describe('Admin Flags API /api/v1/admin/flags (Stage 8.4)', () => {
  let server;
  let baseUrl;

  beforeEach(async () => {
    const app = createApp({
      testRoutes: (expressApp) => {
        expressApp.use('/api/v1/admin/flags', adminFlagsRoutes);
      },
    });
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
      server = null;
    }
  });

  function mockUserLookup(user) {
    vi.spyOn(User, 'findById').mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue(user),
      }),
    });
  }

  it('returns 403 FORBIDDEN for non-admin racer', async () => {
    const racerId = '507f1f77bcf86cd799439011';
    const token = jwt.sign({ sub: racerId, role: 'RACER', isGuest: false }, env.jwtSecret, {
      expiresIn: '1h',
    });

    mockUserLookup({
      _id: racerId,
      username: 'neha',
      role: 'RACER',
      isBanned: false,
    });

    const res = await fetch(`${baseUrl}/api/v1/admin/flags`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(403);
  });

  it('lists flags for admin with pagination shape', async () => {
    const adminId = '507f1f77bcf86cd799439099';
    const token = jwt.sign({ sub: adminId, role: 'ADMIN', isGuest: false }, env.jwtSecret, {
      expiresIn: '1h',
    });

    mockUserLookup({
      _id: adminId,
      username: 'admin',
      role: 'ADMIN',
      isBanned: false,
    });

    const mockItems = [{ _id: 'flag1', status: 'OPEN', reasons: ['SPEED_CEILING'] }];
    const chain = {
      sort: vi.fn().mockReturnThis(),
      skip: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      populate: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue(mockItems),
    };
    vi.spyOn(Flag, 'find').mockReturnValue(chain);
    vi.spyOn(Flag, 'countDocuments').mockResolvedValue(1);

    const res = await fetch(`${baseUrl}/api/v1/admin/flags?status=OPEN`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data.items).toEqual(mockItems);
    expect(json.data.total).toBe(1);
    expect(json.data.totalPages).toBe(1);
  });

  it('PATCH /admin/flags/:id dismisses flag and clears participant.flagged', async () => {
    const adminId = '507f1f77bcf86cd799439099';
    const flagId = '507f1f77bcf86cd799439055';
    const token = jwt.sign({ sub: adminId, role: 'ADMIN', isGuest: false }, env.jwtSecret, {
      expiresIn: '1h',
    });

    mockUserLookup({
      _id: adminId,
      username: 'admin',
      role: 'ADMIN',
      isBanned: false,
    });

    const flagDoc = {
      _id: flagId,
      raceId: '507f1f77bcf86cd799439033',
      userId: '507f1f77bcf86cd799439011',
      status: 'OPEN',
      reviewedBy: null,
      save: vi.fn().mockResolvedValue(true),
    };
    vi.spyOn(Flag, 'findById').mockResolvedValue(flagDoc);
    const raceUpdateSpy = vi.spyOn(Race, 'updateOne').mockResolvedValue({ modifiedCount: 1 });

    const res = await fetch(`${baseUrl}/api/v1/admin/flags/${flagId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action: 'DISMISS' }),
    });
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.data.status).toBe('DISMISSED');
    expect(flagDoc.reviewedBy).toBe(adminId);
    expect(raceUpdateSpy).toHaveBeenCalledWith(
      { _id: flagDoc.raceId, 'participants.userId': flagDoc.userId },
      { $set: { 'participants.$.flagged': false } }
    );
  });

  it('PATCH /admin/flags/:id confirms flag and bans user when banUser=true', async () => {
    const adminId = '507f1f77bcf86cd799439099';
    const flagId = '507f1f77bcf86cd799439055';
    const token = jwt.sign({ sub: adminId, role: 'ADMIN', isGuest: false }, env.jwtSecret, {
      expiresIn: '1h',
    });

    mockUserLookup({
      _id: adminId,
      username: 'admin',
      role: 'ADMIN',
      isBanned: false,
    });

    const flagDoc = {
      _id: flagId,
      raceId: '507f1f77bcf86cd799439033',
      userId: '507f1f77bcf86cd799439012',
      status: 'OPEN',
      reviewedBy: null,
      save: vi.fn().mockResolvedValue(true),
    };
    vi.spyOn(Flag, 'findById').mockResolvedValue(flagDoc);
    const userBanSpy = vi.spyOn(User, 'updateOne').mockResolvedValue({ modifiedCount: 1 });

    const res = await fetch(`${baseUrl}/api/v1/admin/flags/${flagId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action: 'CONFIRM', banUser: true }),
    });
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.data.status).toBe('CONFIRMED');
    expect(userBanSpy).toHaveBeenCalledWith(
      { _id: flagDoc.userId },
      { $set: { isBanned: true } }
    );
  });
});

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { asyncHandler } from '../src/utils/asyncHandler.js';
import { ApiError } from '../src/utils/ApiError.js';

describe('Server core (Stage 1.2)', () => {
  let server;
  let baseUrl;

  beforeAll(async () => {
    const app = createApp({
      testRoutes: (instance) => {
        instance.get(
          '/api/v1/test-error',
          asyncHandler(async () => {
            throw new ApiError(400, 'BAD_INPUT', 'Test failure');
          })
        );
        instance.get(
          '/api/v1/test-crash',
          asyncHandler(async () => {
            throw new Error('Sensitive internal details');
          })
        );
      },
    });

    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('GET /api/v1/health returns success shape', async () => {
    const res = await fetch(`${baseUrl}/api/v1/health`);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.data.status).toBe('ok');
    expect(body.data.timestamp).toBeTypeOf('string');
  });

  it('returns standard JSON error shape without stack on thrown ApiError', async () => {
    const res = await fetch(`${baseUrl}/api/v1/test-error`);
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body).toEqual({
      success: false,
      error: {
        code: 'BAD_INPUT',
        message: 'Test failure',
      },
    });
    expect(body.stack).toBeUndefined();
    expect(body.error.stack).toBeUndefined();
  });

  it('hides internal error messages and stack on unhandled 500 errors', async () => {
    const res = await fetch(`${baseUrl}/api/v1/test-crash`);
    const body = await res.json();

    expect(res.status).toBe(500);
    expect(body).toEqual({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
      },
    });
  });
});

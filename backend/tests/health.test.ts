import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import * as dbClient from '../src/db/client.js';
import app from '../src/app.js';

describe('GET /api/v1/health', () => {
  it('returns HTTP 200', async () => {
    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe('eLand backend is running');
  });

  it('returns application name eLand', async () => {
    const response = await request(app).get('/api/v1/health');

    expect(response.body.data).toBeDefined();
    expect(response.body.data.application).toBe('eLand');
  });

  it('returns healthy status', async () => {
    const response = await request(app).get('/api/v1/health');

    expect(response.body.data.status).toBe('healthy');
  });

  it('includes a valid server timestamp', async () => {
    const response = await request(app).get('/api/v1/health');

    expect(typeof response.body.data.timestamp).toBe('string');
    expect(Number.isNaN(Date.parse(response.body.data.timestamp))).toBe(false);
  });
});

describe('GET /api/v1/health/db', () => {
  it('returns HTTP 200 when database is connected', async () => {
    const spy = vi.spyOn(dbClient, 'checkDatabaseConnection').mockResolvedValueOnce(true);

    const response = await request(app).get('/api/v1/health/db');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      message: 'Database connection successful',
      data: {
        database: 'connected',
      },
    });

    spy.mockRestore();
  });

  it('returns HTTP 503 with standard error format when database is unavailable', async () => {
    const spy = vi.spyOn(dbClient, 'checkDatabaseConnection').mockResolvedValueOnce(false);

    const response = await request(app).get('/api/v1/health/db');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      success: false,
      message: 'Database connection unavailable',
      code: 'DATABASE_UNAVAILABLE',
    });

    spy.mockRestore();
  });
});

describe('Error and 404 handling', () => {
  it('returns HTTP 404 for an unknown API endpoint', async () => {
    const response = await request(app).get('/api/v1/does-not-exist');

    expect(response.status).toBe(404);
  });

  it('returns error responses in the standard format', async () => {
    const response = await request(app).get('/api/v1/does-not-exist');

    expect(response.body).toEqual({
      success: false,
      message: 'Route not found: GET /api/v1/does-not-exist',
      code: 'NOT_FOUND',
    });
  });
});

import { describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('API shell', () => {
  it('responds to health check', async () => {
    const response = await request(app).get('/api/v1/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      message: 'RECON API is running',
      data: { status: 'ok' },
    });
  });

  it('returns a consistent 404 for unknown routes', async () => {
    const response = await request(app).get('/api/v1/unknown');
    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
  });

  it('protects business endpoints without a session cookie', async () => {
    const response = await request(app).get('/api/v1/suppliers');
    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({ success: false, message: 'Authentication required' });
  });
});

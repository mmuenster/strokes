import { describe, it, expect, beforeEach, vi } from 'vitest';
import express from 'express';
import request from 'supertest';

let hole;
let shots;

vi.mock('../db.js', () => ({
  query: vi.fn(async (sql) => {
    if (sql.includes('FROM shots WHERE hole_id')) return shots;
    throw new Error(`Unmocked query(): ${sql}`);
  }),
  queryOne: vi.fn(async (sql, params) => {
    if (sql.includes('FROM rounds')) return { profile: 'scratch' };
    if (String(params.at(-1)) !== String(hole.id)) return null;
    if (sql.startsWith('SELECT * FROM holes')) return hole;
    if (sql.startsWith('UPDATE holes SET pickup_score = NULL')) return (hole = { ...hole, pickup_score: null });
    if (sql.startsWith('UPDATE holes SET pickup_score = $1')) return (hole = { ...hole, pickup_score: params[0] });
    throw new Error(`Unmocked queryOne(): ${sql}`);
  }),
}));

const { default: holesRouter } = await import('./holes.js');
const app = express().use(express.json()).use('/api/holes', holesRouter);

const ob = { dist_start: 230, lie_start: 'FAIRWAY', dist_end: 230, lie_end: 'OB', holed: 0 };
const replay = { dist_start: 230, lie_start: 'FAIRWAY', dist_end: 230, lie_end: 'FAIRWAY', holed: 0 };

beforeEach(() => {
  hole = { id: 10, round_id: 1, number: 10, par: 4, pickup_score: null };
  shots = [{ dist_start: 451, lie_start: 'TEE', dist_end: 230, lie_end: 'FAIRWAY', holed: 0 }, ob, replay, ob, replay];
});

describe('picking up', () => {
  it('suggests strokes used plus those likely still needed', async () => {
    expect((await request(app).get('/api/holes/10/pickup')).body).toEqual({ suggested: 9 });
  });

  it('suggests one more stroke for a tap-in', async () => {
    shots = [{ dist_end: 2 / 3, lie_end: 'GREEN', holed: 0 }];
    expect((await request(app).get('/api/holes/10/pickup')).body).toEqual({ suggested: 2 });
  });

  it('records whatever score is entered, then undoes it', async () => {
    const saved = await request(app).put('/api/holes/10/pickup').send({ score: 7 });
    expect(saved.body.pickup_score).toBe(7);
    const undone = await request(app).delete('/api/holes/10/pickup');
    expect(undone.body.pickup_score).toBeNull();
  });

  it.each([undefined, null, '', 0, 21, 6.5, 'x'])('rejects a score of %s', async (score) => {
    expect((await request(app).put('/api/holes/10/pickup').send({ score })).status).toBe(400);
    expect(hole.pickup_score).toBeNull();
  });

  it('rejects a hole that is unstarted, complete or missing', async () => {
    const put = (id) => request(app).put(`/api/holes/${id}/pickup`).send({ score: 8 });
    expect((await put(99)).status).toBe(404);
    shots = [{ holed: 1 }];
    expect((await put(10)).status).toBe(400);
    shots = [];
    expect((await put(10)).status).toBe(400);
  });
});

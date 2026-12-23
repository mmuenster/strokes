import { Router } from 'express';
import { query, queryOne } from '../db.js';
import { autoCategory, holeSG, shotSG } from '../sg.js';
import { validateDistance } from '../baseline.js';
import { parseClubLog } from '../clubs.js';

const router = Router({ mergeParams: true });

async function getRoundProfile(holeId) {
  const result = await queryOne(`
    SELECT r.profile FROM rounds r
    JOIN holes h ON h.round_id = r.id
    WHERE h.id = $1
  `, [holeId]);
  return result?.profile ?? 'scratch';
}

// Validated club log from a request body (see parseClubLog), checking the club
// exists so a bad id is a 400 rather than a database error.
async function readClubLog(body) {
  const parsed = parseClubLog(body);
  if (parsed.log && !(await queryOne('SELECT id FROM clubs WHERE id = $1', [parsed.log.club_id]))) {
    return { error: 'invalid club' };
  }
  return parsed;
}

// Adding, editing or removing a PENALTY row changes the SG of the shot before
// it, so re-score the whole hole after every write. Returns SG by shot id.
async function syncHoleSG(holeId, profile) {
  const shots = await query('SELECT * FROM shots WHERE hole_id = $1 ORDER BY sequence', [holeId]);
  const sgs = holeSG(shots, profile);
  for (const [i, shot] of shots.entries()) {
    if (Math.abs(sgs[i] - shot.sg) > 1e-4) {
      await query('UPDATE shots SET sg = $1 WHERE id = $2', [sgs[i], shot.id]);
    }
  }
  // A hole that is now holed out, or has no shots left, is no longer picked up.
  if (!shots.length || shots.at(-1).holed) {
    await query('UPDATE holes SET pickup_score = NULL WHERE id = $1', [holeId]);
  }
  return new Map(shots.map((shot, i) => [shot.id, sgs[i]]));
}

// GET /api/holes/:holeId/shots
router.get('/', async (req, res) => {
  const shots = await query(
    'SELECT * FROM shots WHERE hole_id = $1 ORDER BY sequence',
    [req.params.holeId]
  );
  res.json(shots);
});

// POST /api/holes/:holeId/shots
router.post('/', async (req, res) => {
  const hole = await queryOne('SELECT * FROM holes WHERE id = $1', [req.params.holeId]);
  if (!hole) return res.status(404).json({ error: 'Hole not found' });

  let { sequence, dist_start, lie_start, dist_end, lie_end, holed = 0, category } = req.body;

  holed = holed ? 1 : 0;

  if (!validateDistance(Number(dist_start))) {
    return res.status(400).json({ error: 'dist_start must be a non-negative number' });
  }
  if (!holed && !validateDistance(Number(dist_end))) {
    return res.status(400).json({ error: 'dist_end required when not holed' });
  }

  const LIES = ['TEE','FAIRWAY','ROUGH','SAND','RECOVERY','GREEN','FRINGE','OB','HAZARD'];
  if (!LIES.includes(lie_start)) return res.status(400).json({ error: 'invalid lie_start' });
  if (!holed && !LIES.includes(lie_end)) return res.status(400).json({ error: 'invalid lie_end' });

  if (!sequence) {
    const last = await queryOne('SELECT MAX(sequence) AS max FROM shots WHERE hole_id = $1', [hole.id]);
    sequence = (last?.max ?? 0) + 1;
  }

  if (!category) {
    category = autoCategory(sequence, lie_start, Number(dist_start), hole.par);
  }

  const CATS = ['OTT','APP','ARG','PUTT','PENALTY'];
  if (!CATS.includes(category)) return res.status(400).json({ error: 'invalid category' });

  const { log, error: logError } = await readClubLog(req.body);
  if (logError) return res.status(400).json({ error: logError });

  const profile = await getRoundProfile(hole.id);
  const sg = shotSG({ category, dist_start, lie_start, dist_end, lie_end, holed }, profile);

  try {
    const shot = await queryOne(`
      INSERT INTO shots (hole_id, sequence, category, dist_start, lie_start, dist_end, lie_end, holed, sg, club_id, carry, finish)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *
    `, [
      hole.id, sequence, category,
      Number(dist_start), lie_start,
      holed ? null : Number(dist_end),
      holed ? null : lie_end,
      holed, sg,
      log?.club_id ?? null, log?.carry ?? null, log?.finish ?? null,
    ]);
    const sgs = await syncHoleSG(hole.id, profile);
    res.status(201).json({ ...shot, sg: sgs.get(shot.id) ?? shot.sg });
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: `Shot ${sequence} already exists` });
    throw e;
  }
});

// PUT /api/shots/:id
router.put('/:id', async (req, res) => {
  const shot = await queryOne('SELECT * FROM shots WHERE id = $1', [req.params.id]);
  if (!shot) return res.status(404).json({ error: 'Shot not found' });

  let { dist_start, lie_start, dist_end, lie_end, holed, category } = req.body;
  holed = holed != null ? (holed ? 1 : 0) : shot.holed;

  const newDistStart = dist_start != null ? Number(dist_start) : shot.dist_start;
  const newLieStart  = lie_start ?? shot.lie_start;
  const newDistEnd   = dist_end != null ? Number(dist_end) : shot.dist_end;
  const newLieEnd    = lie_end ?? shot.lie_end;

  if (!validateDistance(newDistStart)) return res.status(400).json({ error: 'invalid dist_start' });
  if (!holed && !validateDistance(newDistEnd)) return res.status(400).json({ error: 'invalid dist_end' });

  // Left out of the body (e.g. when only the start position moves) = unchanged.
  const { log, error: logError } = await readClubLog(req.body);
  if (logError) return res.status(400).json({ error: logError });
  const newLog = log === undefined ? shot : log;

  const hole = await queryOne('SELECT * FROM holes WHERE id = $1', [shot.hole_id]);
  // A PENALTY row keeps its category unless the caller explicitly changes it;
  // otherwise re-derive (the start position may have changed).
  const newCategory = category
    ?? (shot.category === 'PENALTY' ? 'PENALTY' : autoCategory(shot.sequence, newLieStart, newDistStart, hole.par));

  const profile = await getRoundProfile(shot.hole_id);
  const sg = shotSG({
    category: newCategory, dist_start: newDistStart, lie_start: newLieStart,
    dist_end: newDistEnd, lie_end: newLieEnd, holed,
  }, profile);

  const updated = await queryOne(`
    UPDATE shots SET
      dist_start = $1, lie_start = $2,
      dist_end   = $3, lie_end   = $4,
      holed = $5, category = $6, sg = $7,
      club_id = $8, carry = $9, finish = $10
    WHERE id = $11
    RETURNING *
  `, [
    newDistStart, newLieStart,
    holed ? null : newDistEnd,
    holed ? null : newLieEnd,
    holed, newCategory, sg,
    newLog?.club_id ?? null, newLog?.carry ?? null, newLog?.finish ?? null,
    shot.id,
  ]);

  const sgs = await syncHoleSG(shot.hole_id, profile);
  res.json({ ...updated, sg: sgs.get(updated.id) ?? updated.sg });
});

// DELETE /api/shots/:id
router.delete('/:id', async (req, res) => {
  const shot = await queryOne('SELECT * FROM shots WHERE id = $1', [req.params.id]);
  if (!shot) return res.status(404).json({ error: 'Shot not found' });
  await query('DELETE FROM shots WHERE id = $1', [shot.id]);
  await syncHoleSG(shot.hole_id, await getRoundProfile(shot.hole_id));
  res.status(204).end();
});

export default router;

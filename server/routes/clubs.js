import { Router } from 'express';
import { query, queryOne } from '../db.js';
import { clubStats } from '../clubs.js';

const router = Router();
const DUPLICATE = '23505';

function cleanName(name) {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  return trimmed && trimmed.length <= 20 ? trimmed : null;
}

// GET /api/clubs — the bag in order, retired clubs included, with distance stats
router.get('/', async (_req, res) => {
  const clubs = await query('SELECT * FROM clubs ORDER BY retired, sort, id');
  const logged = await query('SELECT club_id, carry, finish FROM shots WHERE club_id IS NOT NULL');
  res.json(clubs.map((c) => ({ ...c, stats: clubStats(logged.filter((s) => s.club_id === c.id)) })));
});

// POST /api/clubs
router.post('/', async (req, res) => {
  const name = cleanName(req.body.name);
  if (!name) return res.status(400).json({ error: 'Club name must be 1-20 characters' });
  const sort = Number(req.body.sort);
  try {
    const club = await queryOne(
      'INSERT INTO clubs (name, sort) VALUES ($1, $2) RETURNING *',
      [name, Number.isInteger(sort) ? sort : 0]
    );
    res.status(201).json({ ...club, stats: clubStats([]) });
  } catch (e) {
    if (e.code === DUPLICATE) return res.status(409).json({ error: `${name} is already in your bag` });
    console.error(e);
    res.status(500).json({ error: 'Could not add the club' });
  }
});

// PUT /api/clubs/order — body: { ids } in bag order
router.put('/order', async (req, res) => {
  const ids = req.body.ids;
  if (!Array.isArray(ids) || !ids.every(Number.isInteger)) return res.status(400).json({ error: 'ids required' });
  for (const [i, id] of ids.entries()) {
    await query('UPDATE clubs SET sort = $1 WHERE id = $2', [i, id]);
  }
  res.status(204).end();
});

// PUT /api/clubs/:id/restore — put a retired club back in the bag
router.put('/:id/restore', async (req, res) => {
  try {
    const club = await queryOne('UPDATE clubs SET retired = 0 WHERE id = $1 RETURNING *', [req.params.id]);
    if (!club) return res.status(404).json({ error: 'Club not found' });
    res.json(club);
  } catch (e) {
    if (e.code === DUPLICATE) {
      return res.status(409).json({ error: 'A club with that name is already in your bag' });
    }
    console.error(e);
    res.status(500).json({ error: 'Could not restore the club' });
  }
});

// DELETE /api/clubs/:id — retires a club that has logged shots (keeping its
// history); deletes one that has none.
router.delete('/:id', async (req, res) => {
  const club = await queryOne('SELECT * FROM clubs WHERE id = $1', [req.params.id]);
  if (!club) return res.status(404).json({ error: 'Club not found' });
  const used = await queryOne('SELECT id FROM shots WHERE club_id = $1 LIMIT 1', [club.id]);
  if (used) await query('UPDATE clubs SET retired = 1 WHERE id = $1', [club.id]);
  else await query('DELETE FROM clubs WHERE id = $1', [club.id]);
  res.json({ retired: Boolean(used) });
});

export default router;

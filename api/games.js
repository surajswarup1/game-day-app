import { getGames, longDate } from '../lib/games.js';
import { allowed } from '../lib/auth.js';

export default async function handler(req, res) {
  if (!allowed(req)) return res.status(401).json({ error: 'access code required' });
  const tz = String(req.query.tz || process.env.APP_TIMEZONE || 'America/Los_Angeles');
  try {
    res.json({ date: longDate(tz), games: await getGames(tz) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Could not load games' });
  }
}

import { TEAMS, getGames, getNextGame } from '../lib/games.js';
import { allowed } from '../lib/auth.js';

const ALIASES = [
  { idx: [0, 1], words: ['usc', 'trojans', 'southern cal'] },
  { idx: [2], words: ['gonzaga', 'zags', 'bulldogs'] },
  { idx: [3], words: ['duke', 'blue devils'] },
  { idx: [4], words: ['uconn', 'connecticut', 'huskies'] }
];

// Simple keyword chat: no AI, just the schedule data.
async function answer(text, tz) {
  const q = ` ${text.toLowerCase().replace(/[^a-z0-9’' ]/g, ' ')} `;
  const has = w => q.includes(` ${w} `) || q.includes(w + 's ');
  let picked = new Set();
  for (const a of ALIASES) if (a.words.some(has)) a.idx.forEach(i => picked.add(i));
  const women = ['women', 'womens', 'women’s', 'women\'s', 'wbb', 'lady'].some(has);
  const men = ['men', 'mens', 'men’s', 'men\'s', 'mbb'].some(has);
  if (picked.has(0) && women && !men) picked.delete(0);
  else if (picked.has(0) && men && !women) picked.delete(1);
  const next = /\b(next|when|upcoming|later|schedule)\b/.test(q) && !/\b(today|tonight)\b/.test(q);

  if (/\b(help|what can you)\b/.test(q)) {
    return 'Try “Is Duke on tonight?”, “What channel is UConn on?”, “When does Gonzaga play next?”, or “Who plays today?”';
  }
  if (next && picked.size) {
    const lines = [];
    for (const i of picked) {
      const g = await getNextGame(TEAMS[i], tz).catch(() => null);
      lines.push(g ? `${TEAMS[i].label}: ${g.opponent}, ${g.when} (${g.channel})` : `${TEAMS[i].label}: no upcoming game found.`);
    }
    return lines.join('\n');
  }
  const games = await getGames(tz);
  const show = picked.size ? [...picked].sort() : games.map((_, i) => i);
  const lines = show.map(i => {
    const g = games[i];
    return g.playing ? `${g.team}: ${g.opponent}, ${g.time} (${g.channel})` : `${g.team}: no game today.`;
  });
  if (!picked.size && lines.every(l => l.endsWith('no game today.'))) return 'None of your five teams play today.';
  return lines.join('\n');
}

export default async function handler(req, res) {
  if (!allowed(req)) return res.status(401).json({ error: 'access code required' });
  if (req.method !== 'POST') return res.status(405).end();
  const tz = String(req.body?.tz || process.env.APP_TIMEZONE || 'America/Los_Angeles');
  const msgs = Array.isArray(req.body?.messages) ? req.body.messages : [];
  const last = msgs[msgs.length - 1];
  if (!last || typeof last.content !== 'string') return res.status(400).json({ error: 'bad request' });
  try {
    res.json({ reply: await answer(last.content.slice(0, 300), tz) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Could not reach the schedule data' });
  }
}

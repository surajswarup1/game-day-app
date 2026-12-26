import webpush from 'web-push';
import { getGames, getRedis } from '../lib/games.js';

// Runs daily from Vercel Cron (see vercel.json).
export default async function handler(req, res) {
  if (process.env.CRON_SECRET && req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).end();
  }
  try {
    const tz = process.env.APP_TIMEZONE || 'America/Los_Angeles';
    const playing = (await getGames(tz)).filter(g => g.playing);
    if (!playing.length) return res.json({ sent: 0, reason: 'no games today' });

    const payload = JSON.stringify({
      title: playing.length === 1 ? '1 game today' : `${playing.length} games today`,
      body: playing.map(g => `${g.team.replace(' Basketball', '')}: ${g.time} · ${g.channel}`).join('\n')
    });
    webpush.setVapidDetails(`mailto:${process.env.VAPID_EMAIL}`, process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);

    const redis = getRedis();
    const subs = (await redis.hgetall('subs')) || {};
    let sent = 0;
    for (const [endpoint, sub] of Object.entries(subs)) {
      try {
        await webpush.sendNotification(sub, payload);
        sent++;
      } catch (e) {
        if (e.statusCode === 404 || e.statusCode === 410) await redis.hdel('subs', endpoint);
      }
    }
    res.json({ sent });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'notify failed' });
  }
}

import webpush from 'web-push';
import { getRedis } from '../lib/games.js';
import { allowed } from '../lib/auth.js';

export default async function handler(req, res) {
  if (!allowed(req)) return res.status(401).json({ error: 'access code required' });
  if (req.method !== 'POST') return res.status(405).end();
  const sub = req.body?.subscription;
  if (!sub?.endpoint || !sub?.keys) return res.status(400).json({ error: 'bad subscription' });
  try {
    await getRedis().hset('subs', { [sub.endpoint]: sub });
    if (req.body.test) {
      webpush.setVapidDetails(`mailto:${process.env.VAPID_EMAIL}`, process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
      await webpush.sendNotification(sub, JSON.stringify({ title: 'Game Day', body: 'Alerts are working. 🏀' }));
    }
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Subscribe failed' });
  }
}

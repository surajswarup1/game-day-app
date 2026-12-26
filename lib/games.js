import { Redis } from '@upstash/redis';

const BASE = 'https://site.api.espn.com/apis/site/v2/sports/basketball';

// Matched by ESPN team id OR display name, so one wrong id won't break a team.
export const TEAMS = [
  { label: 'USC Men’s Basketball',     league: 'mens-college-basketball',   id: '30',   name: 'USC Trojans' },
  { label: 'USC Women’s Basketball',   league: 'womens-college-basketball', id: '30',   name: 'USC Trojans' },
  { label: 'Gonzaga Men’s Basketball', league: 'mens-college-basketball',   id: '2250', name: 'Gonzaga Bulldogs' },
  { label: 'Duke Men’s Basketball',    league: 'mens-college-basketball',   id: '150',  name: 'Duke Blue Devils' },
  { label: 'UConn Men’s Basketball',   league: 'mens-college-basketball',   id: '41',   name: 'UConn Huskies' }
];

export const getRedis = () => Redis.fromEnv();

export const longDate = tz =>
  new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: tz });

const dateKey = (d, tz) => d.toLocaleDateString('en-CA', { timeZone: tz }); // YYYY-MM-DD
const addDays = (key, n) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};
const clock = (iso, tz) =>
  new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: tz, timeZoneName: 'short' });

const isTeam = (c, t) => c?.team?.id === t.id || c?.team?.displayName === t.name;

function channels(comp) {
  const names = new Set();
  (comp.broadcasts || []).forEach(b => {
    (b.names || []).forEach(n => names.add(n));
    if (b.media?.shortName) names.add(b.media.shortName);
  });
  (comp.geoBroadcasts || []).forEach(g => g.media?.shortName && names.add(g.media.shortName));
  return [...names].join(', ');
}

function opponent(comp, t) {
  const me = (comp.competitors || []).find(c => isTeam(c, t));
  const other = (comp.competitors || []).find(c => c !== me);
  if (!other) return 'Opponent TBD';
  const prefix = me?.homeAway === 'away' && !comp.neutralSite ? 'at ' : 'vs ';
  return prefix + (other.team?.displayName || 'TBD');
}

async function getJson(url) {
  const r = await fetch(url, { headers: { accept: 'application/json' } });
  if (!r.ok) throw new Error(`ESPN ${r.status}`);
  return r.json();
}

// Today's game (if any) for each team, in the viewer's time zone. Cached 5 minutes.
export async function getGames(tz) {
  const today = dateKey(new Date(), tz);
  const cacheKey = `games:v2:${today}:${tz}`;
  const redis = getRedis();
  const cached = await redis.get(cacheKey).catch(() => null);
  if (cached) return cached;

  const dates = [addDays(today, -1), today, addDays(today, 1)];
  const leagues = [...new Set(TEAMS.map(t => t.league))];
  const events = {};
  let ok = 0;
  await Promise.all(leagues.flatMap(l => dates.map(async d => {
    try {
      const data = await getJson(`${BASE}/${l}/scoreboard?dates=${d.replaceAll('-', '')}&groups=50&limit=400`);
      (events[l] ??= new Map());
      (data.events || []).forEach(e => events[l].set(e.id, e));
      ok++;
    } catch {}
  })));
  if (!ok) throw new Error('ESPN unavailable');

  const games = TEAMS.map(t => {
    const ev = [...(events[t.league]?.values() || [])].find(e => {
      const comp = e.competitions?.[0];
      return comp?.competitors?.some(c => isTeam(c, t)) && dateKey(new Date(e.date), tz) === today;
    });
    if (!ev) return { team: t.label, playing: false };
    const comp = ev.competitions[0];
    const state = ev.status?.type?.state;
    return {
      team: t.label,
      playing: true,
      opponent: opponent(comp, t),
      time: state === 'in' ? 'Live now' : state === 'post' ? 'Final' : clock(ev.date, tz),
      channel: channels(comp) || 'No TV listed'
    };
  });
  await redis.set(cacheKey, games, { ex: 300 }).catch(() => {});
  return games;
}

// Next upcoming game for one team.
export async function getNextGame(t, tz) {
  const data = await getJson(`${BASE}/${t.league}/teams/${t.id}/schedule`);
  const now = Date.now() - 3 * 3600 * 1000;
  const ev = (data.events || [])
    .filter(e => new Date(e.date).getTime() > now)
    .sort((a, b) => new Date(a.date) - new Date(b.date))[0];
  if (!ev) return null;
  const comp = ev.competitions?.[0] || {};
  const day = new Date(ev.date).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: tz });
  return { opponent: opponent(comp, t), when: `${day}, ${clock(ev.date, tz)}`, channel: channels(comp) || 'No TV listed' };
}

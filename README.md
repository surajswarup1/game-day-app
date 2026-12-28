# Game Day 🏀

A web app (that installs on an iPhone Home Screen) which shows **today's game time and TV channel** for five college basketball teams, answers simple questions about their schedules, and sends a **push notification each morning** when any of them play.

Link to web app: https://game-day-app-seven.vercel.app

**Teams tracked:** USC Men's, USC Women's, Gonzaga Men's, Duke Men's, UConn Men's Basketball.

## What it does

- **Today's games:** lists each team with its opponent, tip-off time (in your time zone), and the channel it's on, or "No game today."
- **Simple chat box:** ask things like "Is Duke on tonight?", "What channel is UConn on?", or "When does Gonzaga play next?"
- **Morning alert:** a scheduled job checks the games each morning and sends one push notification listing the teams that play that day. On days with no games, it sends nothing.
- **Installable:** add it to your iPhone Home Screen and it opens like an app, full screen, with its own icon.


## What problem it solves

Checking whether your teams play today usually means opening several sites or apps, and each team's games are scattered across different networks and streaming services (ESPN, FOX, Peacock, Amazon, and others). Game Day puts the answer in one place:

- **One glance:** every team you follow, with time and channel, on a single screen.
- **No daily checking:** the morning notification tells you only when there's something to watch.
- **Free to run:** it uses free tiers of Vercel and Upstash, plus a free public data feed.
- **Your teams only:** no clutter from the hundreds of other games on a given night.

## How it works

```
iPhone Home Screen app  ──►  Vercel serverless functions  ──►  ESPN public schedule feed
        ▲                             │
        └──── push notification ◄─────┴──►  Upstash Redis (stores your phone's push subscription)
                       ▲
              Vercel Cron (once each morning)
```

- **Frontend:** a single HTML page (`public/index.html`) plus a service worker (`public/sw.js`) for notifications.
- **Backend:** Vercel serverless functions in `api/`:
  - `games.js` returns today's games
  - `chat.js` answers the keyword questions
  - `subscribe.js` saves a phone for alerts
  - `notify.js` is the daily job that sends the push
  - `vapid.js` provides the public push key
- **Shared code:** `lib/games.js` fetches and parses ESPN data and defines the tracked teams.
- **Storage:** Upstash Redis keeps push subscriptions and briefly caches game lookups (5 minutes).
- **Scheduling:** the cron in `vercel.json` runs daily at 15:00 UTC (7 AM PST / 8 AM PDT).

## Set up your own copy

1. **Generate push keys:** run `npx web-push generate-vapid-keys` and keep the public and private keys.
2. **Fork or upload this repo to your GitHub, then import it in [Vercel](https://vercel.com)** (Add New → Project).
3. **Add a database:** in the Vercel project's Storage tab, create an **Upstash Redis** database (free plan) and connect it to the project.
4. **Add environment variables** (Settings → Environment Variables):

   | Name | Value |
   |---|---|
   | `VAPID_PUBLIC_KEY` | public key from step 1 |
   | `VAPID_PRIVATE_KEY` | private key from step 1 |
   | `VAPID_EMAIL` | your email address |
   | `CRON_SECRET` | any long random string |
   | `APP_TIMEZONE` | e.g. `America/Los_Angeles` |
   | `ACCESS_CODE` | *(optional)* a password the page asks for once |

5. **Redeploy** so the variables take effect, then open your app's main Vercel address.

### Install on iPhone

1. Open the app's address in **Safari** (iOS 16.4 or later).
2. Tap Share → **Add to Home Screen**.
3. Open Game Day from the Home Screen icon and tap **Enable morning alerts**.
4. Tap **Send test alert** to confirm it works.

> Push notifications on iPhone only work when the app is opened from the Home Screen icon, not from a regular Safari tab.


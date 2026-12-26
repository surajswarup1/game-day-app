# Game Day

Web app + iPhone Home Screen app that shows today's game time and TV channel for
USC (M/W), Gonzaga, Duke and UConn basketball, with a chat box and a daily push alert.

## Deploy (about 15 minutes)

1. **Get keys**
   - VAPID keys (for push): run `npx web-push generate-vapid-keys`
2. **Put this folder on GitHub** (new repo, upload these files).
3. **Import the repo in Vercel** (vercel.com → Add New → Project).
4. **Add storage:** in the Vercel project → Storage → add an **Upstash Redis** database
   from the Marketplace and connect it to the project (it adds its env vars automatically).
5. **Add environment variables** (Project → Settings → Environment Variables):

   | Name | Value |
   |---|---|
      | `VAPID_PUBLIC_KEY` | public key from step 1 |
   | `VAPID_PRIVATE_KEY` | private key from step 1 |
   | `VAPID_EMAIL` | your email address |
   | `CRON_SECRET` | any long random string |
   | `ACCESS_CODE` | a password you choose (keeps strangers out of your app) |
   | `APP_TIMEZONE` | e.g. `America/Los_Angeles` |

6. **Redeploy**, then open your Vercel URL.

## Install on iPhone
1. Open the URL in **Safari** (iOS 16.4 or later).
2. Share → **Add to Home Screen**.
3. Open Game Day from the Home Screen icon, tap **Enable morning alerts**, allow notifications.
4. Tap **Send test alert** to confirm.

## Notes
- The cron in `vercel.json` runs at 15:00 UTC (7 AM PST / 8 AM PDT). Edit `schedule` to change it.
  On Vercel's free Hobby plan, daily crons can fire anywhere within that hour.
- Game data comes from ESPN’s free public schedule feed (unofficial, no key needed). Lookups are cached for 5 minutes.
- The chat box is keyword-based, not AI: it answers from the schedule data only.
- To test the morning job manually, visit `/api/notify` with the header
  `Authorization: Bearer <CRON_SECRET>`.

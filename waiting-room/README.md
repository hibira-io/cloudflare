# Hibira waiting room as a Cloudflare Worker

**English** · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/waiting-room)

A ready-to-deploy Worker that puts a [Hibira](https://hibira.io) waiting room
in front of your site, on your own Cloudflare account. Your site and its code
stay as they are: the Worker sits on the routes you choose, sends visitors
without a pass to the hosted queue page, and passes everyone else through to
your origin.

## How it works

**Architecture**

![Architecture: a Worker in front of your site, with the waiting page, the queue and the portal on Hibira](docs/architecture.svg)

**Request flow**

![Request flow: the Worker sits in front of your site and sends visitors without a pass to the Hibira waiting page](docs/request-flow.svg)

- A visitor opens a protected page, for example `/drop`. With no pass, the
  Worker sends them to the hosted waiting page, where they get a queue number
  and watch the line move.
- When it's their turn, they come back with a signed pass. The Worker checks
  the signature with your app secret (HMAC-SHA256, inside the Worker, with no
  call to Hibira), keeps the pass in an HttpOnly cookie and lets them in.
- The queue, the rate and the buttons to pause, admit or close stay in your
  Hibira portal. The Worker never needs redeploying on sale day.
- Requests outside the protected paths go straight to your origin. A `POST`
  without a pass gets a `403`.

## Deploy

1. Create a [waiting room](https://hibira.io/portal/waiting-rooms) in the Hibira
   portal (for example `presale`) and add your site to its return URLs. Your
   first room gives you the key and the secret: copy the secret then, it is
   shown once.
2. Press **Deploy to Cloudflare** above. Cloudflare copies this folder into a
   new repository in your GitHub or GitLab account and asks for:

   | Setting | What to enter |
   | --- | --- |
   | `HIBIRA_KEY` | Your site key, on [Connect your site](https://hibira.io/portal/waiting-rooms/site) |
   | `HIBIRA_SECRET` | The server secret you got with your first room (stored as a secret) |
   | `HIBIRA_ROOM` | The room's name, `presale` by default |
   | `PROTECT_PATHS` | Paths that need a pass, comma-separated, `*` matches anything. Default `/drop,/drop/*` |
   | `SKIP_PATHS` | Paths that load without a pass, such as styles and images |
   | `ORIGIN` | Keep `none` for a route (step 3). Set it to try the Worker on its `workers.dev` URL |
   | `HIBIRA_LANG` | The waiting page's language, for example `ja`. `none` follows the browser |
   | `FAIL_OPEN` | `true` lets visitors through if the waiting page can't be reached |

   On Cloudflare's form:

   - If it asks you to connect GitHub first, it may not return to this template afterwards. Press the button above again.
   - No field can be left blank. Keep `none` in the optional settings you don't use.
   - Your browser may put a saved email and password into the fields. Clear them before you paste your own values.

3. Put the Worker in front of your site: in the Worker's **Settings →
   Domains & Routes**, add a route such as `shop.example.com/drop*` on your
   zone. Only requests on that route run the Worker, so the rest of your site
   costs nothing extra.

Open the protected page in a private window: you land on the waiting page.
Pause, admit or close the room from the portal and watch it change.

### Without the button

```sh
git clone --depth 1 https://github.com/hibira-io/cloudflare.git
cd cloudflare/waiting-room
npm install
npx wrangler secret put HIBIRA_SECRET
# set HIBIRA_KEY and the other vars in wrangler.jsonc, add your route, then:
npx wrangler deploy
```

For local testing, put `HIBIRA_SECRET=...` in `.dev.vars` and run
`npx wrangler dev --var ORIGIN:https://shop.example.com`.

## Control panel

The Worker can also serve the room's live control panel on your own domain:
the numbers, open, pause, sold out, the admission rate, admit now and the
waiting page notice. Your staff sign in with their hibira.io account, so
there is no admin code to write. Every paid waiting room plan and the event
pass include it.

1. Set `ADMIN_PATH` (for example `/hibira-admin`) and `HIBIRA_APP_ID` (your
   app ID, on the app page).
2. In the room's settings at hibira.io, add the Worker's origin (for example
   `https://shop.example.com`) to the sites that may embed the panel
   (`embed_origins`).
3. If the Worker runs on a route, add a route for the panel too, such as
   `shop.example.com/hibira-admin*`.
4. Open `https://shop.example.com/hibira-admin` and sign in with Hibira. The
   first time, hibira.io asks you to confirm the sign-in.

Who gets in: the app's owner and the members of its team at hibira.io. A
team member with the viewer role only looks. Removing someone from the team
ends their panel at once, and every change shows in the activity log under
the member's email.

| Setting | What to enter |
| --- | --- |
| `ADMIN_PATH` | Where the panel lives, for example `/hibira-admin`. `none` turns it off |
| `HIBIRA_APP_ID` | Your app ID, from the app page |
| `ADMIN_ROLE` | `operator` (default) or `viewer`. A viewer team member stays a viewer either way |
| `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD` | Optional: use Cloudflare Access instead of Hibira sign-in. Your team domain (`acme.cloudflareaccess.com`) and the Access application's AUD tag. Everyone Access lets in gets `ADMIN_ROLE` |

With Cloudflare Access, staff need no hibira.io account: put an Access
application on the panel's path first.

## Good to know

- **Maintenance and reopening.** Leave the Worker in place during planned
  maintenance: set a maintenance window on the room in the portal and the line
  holds still while visitors keep their place, and the waiting page shows when
  you are back. A warm-up starts the line at a tenth of the pace when it moves
  again and climbs to full speed. Nothing changes in the Worker.
- **Secret rotation.** While you rotate the app secret, add the old one as
  `HIBIRA_PREVIOUS_SECRET` (`npx wrangler secret put HIBIRA_PREVIOUS_SECRET`)
  so passes signed before the rotation keep working. Remove it afterwards.
- **One order per queue number.** The pass carries a ticket ID. Your origin
  receives the `hibira_wr_<room>` cookie and can check it with
  [`verifyPass()`](https://github.com/hibira-io/waiting-room#readme) or `POST /apps/APP_ID/waiting_rooms/ROOM/verify`,
  then refuse a second order with the same ticket ID.
- **Keep the origin behind Cloudflare.** The check runs at the edge, so a
  visitor who can reach your origin directly skips it. Proxy the hostname
  (orange cloud) and, if you can, allow only Cloudflare's IPs at the origin.
- **Cost.** The Workers free plan covers 100,000 requests a day, and only
  requests on your protected routes count. Queued visitors count against
  your Hibira waiting room plan as usual, wherever the gate runs.
- **Setup page.** Until `HIBIRA_KEY` and `HIBIRA_SECRET` are set, the protected routes show a setup page in the visitor's language that lists what is missing (never the values), instead of an error.

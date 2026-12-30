# Hibira chat room for Cloudflare Workers

**English** · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/chat)

A finished chat room in your own Cloudflare account: open it as a page, or put it on any site with one line of HTML. [Hibira](https://hibira.io) stores the messages and delivers them live, so there is no database to run.

- Guests join with a name, and members of your site chat as themselves with the login you already have.
- Several rooms: public ones, one per team or course, or one per page.
- Replies, reactions, edits, deletes, links, typing and who is online.
- Moderators delete any message and block people.
- Phone and desktop, light and dark, in 7 languages.
- Pictures and files up to 25 MB from signed-in people.

## Which version?

|   | `chat` | [`chat-d1`](../chat-d1/README.md) |
| --- | --- | --- |
| Where messages are stored | Hibira | Your own D1 database |
| How long | 30 days on Free, longer on paid Chat plans | You choose, per room if you like |
| Pictures and files | Yes | No |
| Word filter, search, push and the other [Chat API](https://hibira.io/chat-api) features | Yes | Build them yourself on your tables |
| Paid by | People who write each month, 500 free | Your Realtime plan and your Cloudflare usage |
| Choose it when | You want the least to look after | Messages must stay in your own account, or you want to query them with SQL |

## How it works

**Architecture**

![Architecture: a Worker with your settings, and Hibira with the Chat API, the stored messages and the room channel](docs/architecture.svg)

**Request flow**

![Request flow: the Worker checks who is writing, Hibira stores the message and delivers it live to everyone in the room](docs/request-flow.svg)

- The Worker decides who a visitor is and which rooms they may open. Your app secret never leaves it.
- A guest gets a pass signed by the Worker. They pick a name, not an ID, so nobody can write as someone else.
- The chat page and its script are static files, which don’t count as Worker requests.

## Deploy

1. In the [Hibira console](https://hibira.io/console), open your app (or create one) and copy its ID, key and secret.
2. Click **Deploy to Cloudflare** above and fill in the settings. The first three are enough to start.

   | Setting | What to enter |
   | --- | --- |
   | `HIBIRA_APP_ID` | Your app ID |
   | `HIBIRA_KEY` | Your app key |
   | `HIBIRA_SECRET` | Your app secret (stored as a secret) |
   | `CHAT_TITLE` | The name at the top, for example `Acme community` |
   | `ACCENT_COLOR` | Your brand color as `#rrggbb` |
   | `ROOMS` | The rooms, as `id=Name`: `general=Lobby,help=Questions` |
   | `ALLOW_GUESTS` | `true`: anyone may chat after entering a name. `read`: guests only read. `false`: members only |
   | `JWKS_URL` | Optional: your login provider’s public keys, so members chat as themselves. Addresses for Clerk, Auth0, Supabase, Firebase and Cloudflare Access are in [`channel-auth`](../channel-auth/README.md) |
   | `JWT_ISSUER`, `JWT_AUDIENCE` | Optional extra checks on the token |
   | `MODERATORS` | Optional: user IDs, or `claim:value` such as `role:moderator` |
   | `PAGE_ROOMS` | Optional: rooms a page may open by name, for example `product-*` |
   | `ALLOWED_ORIGINS` | Sites that may show the chat, for example `https://www.example.com`. `*` allows any |
   | `ALLOW_FILES` | `true` lets members send pictures and files |

   On Cloudflare's form:

   - If it asks you to connect GitHub first, it may not return to this template afterwards. Press the button above again.
   - No field can be left blank. Keep `none` in the optional settings you don't use.
   - Your browser may put a saved email and password into the fields. Clear them before you paste your own values.

3. Copy the address of your new Worker, such as `https://hibira-chat.YOUR-SUBDOMAIN.workers.dev`, and add it to **Allowed origins** in the app’s settings in the Hibira console.
4. Open that address with `/setup` at the end. It says what is missing, if anything, and shows the line for your site. The address itself is the chat.

## Put it on your site

Paste this before `</body>`. A round button opens the chat, and nothing else loads until someone clicks it.

```html
<script src="https://hibira-chat.YOUR-SUBDOMAIN.workers.dev/embed.js" async></script>
```

Attributes on that line:

- `data-target="#chat"`: Shows the chat inside this element instead of behind a button
- `data-room="help"`: Opens this room
- `data-position="left"`: `left` moves the button to the left
- `data-theme="dark"`: `light` or `dark`; without it, the visitor’s own choice
- `data-lang="ja"`: `en`, `zh-TW`, `zh-CN`, `ja`, `ko`, `th` or `vi`; without it, the browser’s language
- `data-color="#0a7a55"`: The button’s color

To let people chat as the member they are signed in as on your site, set `JWKS_URL` and add this before the line above:

```html
<script>
  window.hibiraChat = {
    getToken: () => clerk.session?.getToken(),
    signIn: () => location.assign('/login'),
  };
</script>
```

`getToken` returns the login token your provider gives the page (or nothing for a guest). Call `hibiraChat.refresh()` after someone signs in or out, and `hibiraChat.open()` to open the chat from a button of your own.

## Rooms for what you do

| You want | Set |
| --- | --- |
| A community or event chat | `ROOMS`: `general=Lobby,help=Questions` |
| One room per course, for those enrolled | `ROOMS`: `course-{courses}=Course {courses}`, `ALLOW_GUESTS`: `false` |
| A room for each customer’s team | `ROOMS`: `team-{org_id}=Team`, `ALLOW_GUESTS`: `false` |
| Questions under each product or article | `PAGE_ROOMS`: `product-*`, and `data-room="product-42"` on the page |
| Live stream: everyone reads, members write | `ALLOW_GUESTS`: `read` |

`{claim}` takes a value from the login token. A list gives one room per entry, and someone without that value doesn’t see the room. Rooms from `PAGE_ROOMS` are open to everyone who may use the chat, so don’t use them for private topics.

## Moderators

People listed in `MODERATORS` see a delete and a block button on every message. A block covers all rooms. A guest who clears their browser data gets a new pass, so for a chat where blocks must hold, set `ALLOW_GUESTS` to `read` or `false`. Bans, mutes, reports and a word filter are in the app’s Chat API pages in the Hibira console.

## Costs

- **Hibira.** The Chat API is free for 500 people who write in a month. People who only read don’t count. Live messages count toward your Realtime plan. See [pricing](https://hibira.io/pricing).
- **Cloudflare.** The Workers free plan has 100,000 requests a day. Opening the chat takes about 5 requests, sending a message takes one, and an open page checks in every 5 minutes. New messages reach everyone without a request.

## Deploy without the button

```sh
git clone --depth 1 https://github.com/hibira-io/cloudflare.git
cd cloudflare/chat
npm install
npx wrangler secret put HIBIRA_SECRET
# set HIBIRA_APP_ID, HIBIRA_KEY and ROOMS in wrangler.jsonc, then:
npm run deploy
```

To try it on your computer, copy `.dev.vars.example` to `.dev.vars`, fill it in and run `npm run dev`. `npm test` runs the tests.

## Change the look

`public/chat.css` has the colors and `public/text.js` every word. There is no build step: change a file and deploy.

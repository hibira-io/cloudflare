# Hibira chat room for Cloudflare Workers, with your own D1 database

**English** · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/chat-d1)

A finished chat room in your own Cloudflare account: open it as a page, or put it on any site with one line of HTML. The messages are stored in **your own D1 database**, for as long as you choose. [Hibira](https://hibira.io) makes it live: new messages, who is typing and who is online.

- Guests join with a name, and members of your site chat as themselves with the login you already have.
- Several rooms: public ones, one per team or course, or one per page.
- Replies, reactions, edits, deletes, links, typing and who is online.
- Moderators delete any message and block people.
- Phone and desktop, light and dark, in 7 languages.

## Which version?

|   | [`chat`](../chat/README.md) | `chat-d1` |
| --- | --- | --- |
| Where messages are stored | Hibira | Your own D1 database |
| How long | 30 days on Free, longer on paid Chat plans | You choose, per room if you like |
| Pictures and files | Yes | No |
| Word filter, search, push and the other [Chat API](https://hibira.io/chat-api) features | Yes | Build them yourself on your tables |
| Paid by | People who write each month, 500 free | Your Realtime plan and your Cloudflare usage |
| Choose it when | You want the least to look after | Messages must stay in your own account, or you want to query them with SQL |

## How it works

**Architecture**

![Architecture: a Worker and your own D1 database with every message, and a Hibira channel that keeps pages live](docs/architecture.svg)

**Request flow**

![Request flow: the Worker stores every message in your own D1 database, and Hibira tells open pages that something is new](docs/request-flow.svg)

- The Worker decides who a visitor is and which rooms they may open. Your app secret never leaves it.
- Each message and the event about it are stored in one transaction. When Hibira can’t be reached for a moment, the event goes out a little later, and pages that missed one catch up by themselves.
- Events only say that something changed. The text passes between your Worker and the people in the room.

## Deploy

1. In the [Hibira console](https://hibira.io/console), open your app (or create one) and copy its ID, key and secret.
2. Click **Deploy to Cloudflare** above and fill in the settings. The first three are enough to start. Cloudflare creates the D1 database and the deploy command creates its tables.

   | Setting | What to enter |
   | --- | --- |
   | `HIBIRA_APP_ID` | Your app ID |
   | `HIBIRA_KEY` | Your app key |
   | `HIBIRA_SECRET` | Your app secret (stored as a secret) |
   | `CHAT_TITLE` | The name at the top, for example `Acme community` |
   | `ACCENT_COLOR` | Your brand color as `#rrggbb` |
   | `ROOMS` | The rooms, as `id=Name`: `general=Lobby,help=Questions` |
   | `RETENTION_DAYS` | How many days messages are kept, for example `90`. `none`: for good. See [How long messages are kept](#how-long-messages-are-kept) |
   | `ALLOW_GUESTS` | `true`: anyone may chat after entering a name. `read`: guests only read. `false`: members only |
   | `JWKS_URL` | Optional: your login provider’s public keys, so members chat as themselves. Addresses for Clerk, Auth0, Supabase, Firebase and Cloudflare Access are in [`channel-auth`](../channel-auth/README.md) |
   | `JWT_ISSUER`, `JWT_AUDIENCE` | Optional extra checks on the token |
   | `MODERATORS` | Optional: user IDs, or `claim:value` such as `role:moderator` |
   | `PAGE_ROOMS` | Optional: rooms a page may open by name, for example `product-*` |
   | `ALLOWED_ORIGINS` | Sites that may show the chat, for example `https://www.example.com`. `*` allows any |
   | `PURGE_PER_HOUR` | At most this many old messages are deleted an hour; `500` suits the free plan |
   | `LIVE_TEXT` | `true` puts the text in the live event. See [Costs](#costs) |
   | `PRIVATE_CHATS` | `true` adds routes for one-to-one and group conversations |

   On Cloudflare's form:

   - If it asks you to connect GitHub first, it may not return to this template afterwards. Press the button above again.
   - No field can be left blank. Keep `none` in the optional settings you don't use.
   - Your browser may put a saved email and password into the fields. Clear them before you paste your own values.

3. Copy the address of your new Worker, such as `https://hibira-chat-d1.YOUR-SUBDOMAIN.workers.dev`, and add it to **Allowed origins** in the app’s settings in the Hibira console.
4. Open that address with `/setup` at the end. It says what is missing, if anything, and shows the line for your site. The address itself is the chat.

## Put it on your site

Paste this before `</body>`. A round button opens the chat, and nothing else loads until someone clicks it.

```html
<script src="https://hibira-chat-d1.YOUR-SUBDOMAIN.workers.dev/embed.js" async></script>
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

People listed in `MODERATORS` see a delete and a block button on every message. A block covers all rooms. A guest who clears their browser data gets a new pass, so for a chat where blocks must hold, set `ALLOW_GUESTS` to `read` or `false`.

## How long messages are kept

`RETENTION_DAYS` is yours to choose, and to change at any time in the Worker’s settings:

| `RETENTION_DAYS` | |
| --- | --- |
|   | For good |
| `90` | 90 days |
| `90,help=365,product-*=30` | 90 days, a year in `help`, 30 days in every `product-` room |
| `help=30` | 30 days in `help`, for good in the others |

Once an hour the Worker deletes messages that are older, with their reactions. They are gone from the database, not just hidden, and the chat tells people how long messages are kept. D1 [Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) can still restore the database to an earlier point for 7 days (30 on Workers Paid).

## Your data

The tables are described in [`migrations/0001_chat.sql`](migrations/0001_chat.sql). Look at them in the Cloudflare dashboard, or from this folder:

```sh
# the latest messages
npx wrangler d1 execute DB --remote --command "SELECT created_at, name, text FROM chat_messages ORDER BY created_at DESC LIMIT 20"
# a copy of everything
npx wrangler d1 export DB --remote --output chat.sql
# erase what one person wrote
npx wrangler d1 execute DB --remote --command "UPDATE chat_messages SET text = '', name = NULL, metadata = NULL, deleted_at = datetime('now') WHERE sender_id = 'USER_ID'"
```

The last command leaves the empty messages in place, so the order of the others stays the same. Pages that are open show it after a reload.

## One-to-one and group conversations

The chat page shows rooms. For private conversations in your own screens, set `PRIVATE_CHATS` to `true`: the Worker then serves all routes of the [chat specification](https://github.com/hibira-io/chat-ui/tree/main/spec) under `/api/chat`, with members, read marks and unread counts. `createChatClient` from [`@hibira-io/chat-ui`](https://github.com/hibira-io/chat-ui) speaks it; see the [guide](https://hibira.io/guides/chat-own-database).

## Costs

- **Hibira.** Any plan works, including Free. Live events and connections count toward it; there is no Chat API plan to buy. See [pricing](https://hibira.io/pricing).
- **D1.** A message writes about 5 rows, so the free plan’s 100,000 rows a day is about 20,000 messages. It holds 500 MB per database.
- **Workers.** The free plan has 100,000 requests a day. Sending takes one request, and each open page takes one to read a new message: 50 people watching 500 messages is 25,000. For busier rooms, set `LIVE_TEXT` to `true`. The text then travels in the live event through Hibira, and open pages don’t need to ask your Worker for it.

## Deploy without the button

```sh
git clone --depth 1 https://github.com/hibira-io/cloudflare.git
cd cloudflare/chat-d1
npm install
npx wrangler d1 create hibira-chat
# put the ID it prints into database_id in wrangler.jsonc
npx wrangler secret put HIBIRA_SECRET
# set HIBIRA_APP_ID, HIBIRA_KEY and ROOMS in wrangler.jsonc, then:
npm run deploy
```

To try it on your computer, copy `.dev.vars.example` to `.dev.vars`, fill it in and run `npm run dev`. `npm test` runs the tests.

## Change the look

`public/chat.css` has the colors and `public/text.js` every word. There is no build step: change a file and deploy.

# การยืนยันช่อง Hibira บน Cloudflare Worker

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · **ไทย** · [Tiếng Việt](README.vi.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/channel-auth)

ช่องส่วนตัวและช่อง presence ของ [Hibira](https://hibira.io) ต้องมี endpoint สำหรับยืนยันตัวตน คือเซิร์ฟเวอร์เล็ก ๆ ที่ตรวจว่าผู้เข้าชมเป็นใคร แล้วเซ็นการสมัครรับช่องด้วยซีเคร็ตของแอป Worker นี้คือ endpoint นั้น ทำงานบนบัญชี Cloudflare ของคุณเอง เหมาะกับเว็บไซต์และแอปที่ไม่มีแบ็กเอนด์ของตัวเอง เช่น เว็บไซต์แบบสแตติก Jamstack หน้า Webflow หรือ Framer และแอปมือถือที่ล็อกอินด้วย Clerk, Auth0, Supabase หรือ Firebase

## ทำงานอย่างไร

**สถาปัตยกรรม**

![แผนภาพสถาปัตยกรรม: Worker ที่เก็บซีเคร็ตของแอปและกฎของช่อง บริการล็อกอินของคุณ และช่องของ Hibira](docs/architecture.th.svg)

**ลำดับคำขอ**

![ลำดับคำขอ: Worker ตรวจโทเค็นล็อกอินและเซ็นการสมัครรับช่อง ส่วนเบราว์เซอร์เชื่อมต่อกับ Hibira โดยตรง](docs/request-flow.th.svg)

- ระบบล็อกอินของเว็บไซต์ไม่ต้องเปลี่ยน เบราว์เซอร์จะส่งโทเค็นของผู้ใช้ (JWT จากบริการล็อกอิน) ไปพร้อมคำขอยืนยันตัวตน
- Worker ตรวจโทเค็นด้วยคีย์สาธารณะของบริการล็อกอิน แล้วตรวจช่องตามกฎของคุณ เช่น "ผู้ใช้เข้าร่วม `private-user-<ID ของตัวเอง>` และช่อง `presence-` ใดก็ได้"
- เมื่อผ่าน จะเซ็นด้วยซีเคร็ตของแอปและตอบกลับในรูปแบบที่ pusher-js, Laravel Echo และไคลเอนต์ Pusher อื่น ๆ ต้องการ ซีเคร็ตไม่ออกจาก Cloudflare และไม่มีการเก็บข้อมูลใด ๆ
- ยังเซ็นการล็อกอินของผู้ใช้ (`pusher.signin()`) ด้วย ซึ่ง Chat API และอีเวนต์ server-to-user ใช้งาน

การเชื่อมต่อและข้อความยังนับตามแพ็กเกจ Hibira ของคุณตามปกติ

## ดีพลอย

1. เปิดแอปใน [พอร์ทัล Hibira](https://hibira.io/console) แล้วคัดลอกคีย์และซีเคร็ต
2. กด **Deploy to Cloudflare** ด้านบน แล้วกรอก:

   | การตั้งค่า | สิ่งที่ต้องกรอก |
   | --- | --- |
   | `HIBIRA_KEY` | คีย์ของแอป |
   | `HIBIRA_SECRET` | ซีเคร็ตของแอป (เก็บเป็น secret) |
   | `JWKS_URL` | คีย์สาธารณะของบริการล็อกอิน (ดูตารางด้านล่าง) |
   | `JWT_ISSUER` | ค่า `iss` ในโทเค็น ไม่บังคับ แต่แนะนำ |
   | `JWT_AUDIENCE` | ค่า `aud` ในโทเค็น หากบริการล็อกอินกำหนดไว้ |
   | `CHANNELS` | ช่องที่ผู้ใช้ที่ล็อกอินเข้าร่วมได้ ค่าเริ่มต้น `private-user-{id},presence-*` |
   | `USER_INFO` | claim ที่สมาชิกคนอื่นเห็นในช่อง presence ค่าเริ่มต้น `name,picture` |
   | `ALLOWED_ORIGINS` | ที่อยู่เว็บไซต์ของคุณ เช่น `https://shop.example.com` ส่วน `*` คืออนุญาตทั้งหมด |
   | `PUBLISH` | ไม่บังคับ: ช่องที่ผู้ใช้ที่ล็อกอินแล้วส่งผ่าน `/publish` ได้ เขียนกฎแบบเดียวกับ `CHANNELS` `none` คือปิด |
   | `PUBLISH_EVENTS` | ไม่บังคับ: ชื่ออีเวนต์ที่ส่งได้ เช่น `message,reaction` ค่าเริ่มต้น `*` |
   | `HIBIRA_APP_ID` | app ID ของคุณ ใช้เฉพาะเมื่อตั้ง `PUBLISH` |

   ในฟอร์มของ Cloudflare:

   - ถ้าระบบให้เชื่อมต่อ GitHub ก่อน หลังเชื่อมต่อแล้วอาจไม่กลับมาที่เทมเพลตนี้ ให้กดปุ่มด้านบนอีกครั้ง
   - เว้นช่องไหนว่างไม่ได้เลย การตั้งค่าที่ไม่บังคับและไม่ได้ใช้ ให้คง `none` ไว้
   - เบราว์เซอร์อาจเติมอีเมลและรหัสผ่านที่บันทึกไว้ลงในช่อง ให้ลบออกก่อนวางค่าของคุณ

3. ตั้งให้ไคลเอนต์ชี้มาที่ Worker นี้:

   ```js
   const pusher = new Pusher('YOUR_APP_KEY', {
     cluster: 'hkg', // required by pusher-js, unused once wsHost is set
     wsHost: 'ws.hibira.io',
     forceTLS: true,
     enabledTransports: ['ws', 'wss'],
     channelAuthorization: {
       endpoint: 'https://hibira-channel-auth.YOUR-SUBDOMAIN.workers.dev/pusher/auth',
       headersProvider: () => ({ Authorization: `Bearer ${getToken()}` }),
     },
     userAuthentication: {
       endpoint: 'https://hibira-channel-auth.YOUR-SUBDOMAIN.workers.dev/pusher/user-auth',
       headersProvider: () => ({ Authorization: `Bearer ${getToken()}` }),
     },
   });
   pusher.subscribe(`private-user-${userId}`);
   ```

   `getToken()` คืนค่าโทเค็นล็อกอินปัจจุบัน เช่น `await clerk.session.getToken()` หรือ `access_token` ของเซสชัน Supabase ไคลเอนต์ที่ส่ง header ไม่ได้ สามารถส่งเป็นฟิลด์ฟอร์ม `token` แทนได้

### บริการล็อกอิน

| บริการ | `JWKS_URL` | `JWT_ISSUER` | `JWT_AUDIENCE` |
| --- | --- | --- | --- |
| Clerk | `https://YOUR-FRONTEND-API/.well-known/jwks.json` | `https://YOUR-FRONTEND-API` | |
| Auth0 | `https://YOUR-TENANT.auth0.com/.well-known/jwks.json` | `https://YOUR-TENANT.auth0.com/` | API identifier ของคุณ |
| Supabase | `https://PROJECT.supabase.co/auth/v1/.well-known/jwks.json` | `https://PROJECT.supabase.co/auth/v1` | `authenticated` |
| Firebase | `https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com` | `https://securetoken.google.com/PROJECT-ID` | `PROJECT-ID` |
| Cloudflare Access | `https://TEAM.cloudflareaccess.com/cdn-cgi/access/certs` | `https://TEAM.cloudflareaccess.com` | แท็ก AUD ของแอปพลิเคชัน |
| เซิร์ฟเวอร์ของคุณเอง | ที่อยู่ JWKS ของเซิร์ฟเวอร์ หรือตั้ง secret `JWT_SECRET` สำหรับโทเค็น HS256 | | |

รองรับโทเค็น RS256, ES256 และ HS256 และต้องมี `exp` โปรเจกต์ Supabase ที่ยังใช้ JWT secret แบบเดิม ให้ตั้ง `JWKS_URL` เป็น `none`และรัน `npx wrangler secret put JWT_SECRET` Supabase เก็บชื่อไว้ใต้ `user_metadata` จึงควรตั้ง `USER_INFO` เป็น `name=user_metadata.full_name,avatar_url=user_metadata.avatar_url`

หากใช้ Cloudflare Access ให้วาง Worker บน route ใต้โฮสต์เนมที่ป้องกันไว้ เช่น `admin.example.com/pusher/*` Access จะส่งโทเค็นใน header `Cf-Access-Jwt-Assertion` ให้เอง ไคลเอนต์จึงไม่ต้องตั้ง `headersProvider`

## กฎของช่อง

`CHANNELS` คั่นด้วยจุลภาค ในแต่ละกฎ `{id}` คือ ID ผู้ใช้ (claim `sub` หรือ claim ที่ระบุใน `USER_ID_CLAIM`) `{ชื่อใดก็ได้}` คือ claim ชื่อเดียวกันในโทเค็น (ใช้จุดเพื่อเข้าถึงฟิลด์ซ้อน) และ `*` คือส่วนที่เหลือของชื่อ

| กฎ | ผู้ใช้เข้าร่วมได้ |
| --- | --- |
| `private-user-{id}` | เฉพาะช่องส่วนตัวของตัวเอง |
| `presence-*` | ช่อง presence ใดก็ได้ |
| `private-org-{org_id}-*` | ช่องส่วนตัวขององค์กรตัวเอง จาก claim `org_id` |
| `presence-room-*,private-user-{id}` | ห้องเกมและช่องของตัวเอง |

อักขระที่ใช้ในชื่อช่องไม่ได้จะถูกแทนด้วย `_` ดังนั้น `auth0|abc` ของ Auth0 จะเข้าร่วม `private-user-auth0_abc` ช่องสาธารณะไม่ต้องยืนยันตัวตน และช่อง `private-encrypted-` จะไม่ถูกเซ็นที่นี่

## ผู้เยี่ยมชม

สำหรับเกมหรือเดโมที่ไม่มีการล็อกอิน ให้ตั้ง `ALLOW_GUESTS` เป็น `true` คำขอที่ไม่มีโทเค็นจะได้ ID เป็น `guest-<user_id ที่ส่งมา>` และชื่อที่ส่งมา โดยใช้กฎ `CHANNELS` เดียวกัน ID ของผู้เยี่ยมชมขึ้นต้นด้วย `guest-` เสมอ จึงไม่มีทางได้ช่องส่วนตัวของผู้ใช้ที่ล็อกอิน

## ส่งข้อความได้โดยไม่ต้องมีแบ็กเอนด์

Worker นี้ทำให้ผู้เข้าชมเข้าช่องส่วนตัวและช่อง presence ได้ ถ้าจะส่งอะไรเข้าช่อง มีสามวิธี:

| วิธี | เหมาะกับ | ใครตรวจผู้ส่ง |
| --- | --- | --- |
| อีเวนต์จากไคลเอนต์ | สถานะกำลังพิมพ์ เคอร์เซอร์สด เครื่องหมายอ่านแล้ว การเล่นเกม | Hibira: เฉพาะช่องส่วนตัวและ presence ที่ Worker นี้เซ็นให้ |
| `/publish` ของ Worker นี้ | ข้อความแชต คอมเมนต์ โหวต รีแอ็กชัน | Worker นี้: ตรวจโทเคนล็อกอินและกฎ `PUBLISH` |
| ฐานข้อมูลหรือเครื่องมือแบบไม่ต้องเขียนโค้ด | สถานะคำสั่งซื้อ ข้อมูลใหม่ การส่งฟอร์ม | เครื่องมือนั้น ซึ่งเก็บ app secret ไว้ |

![แชตสดบนหน้าเว็บแบบสแตติก: ข้อความส่งผ่าน /publish ของ Worker นี้ ส่วน "Kai กำลังพิมพ์…" เป็นอีเวนต์จากไคลเอนต์](https://hibira.io/portal/articles/demo-realtime-without-backend-th.webp)

### อีเวนต์จากไคลเอนต์

เปิด **Client events** ในการตั้งค่าแอปที่ hibira.io จากนั้นเบราว์เซอร์ที่อยู่ในช่องส่วนตัวหรือ presence จะส่งอีเวนต์ที่ชื่อขึ้นต้นด้วย `client-` ไปถึงคนอื่นในช่องเดียวกันได้:

```js
const room = pusher.subscribe('presence-room-1');
room.trigger('client-typing', { name: 'Mei' });
room.bind('client-typing', (data) => showTyping(data.name));
```

ผู้ส่งจะไม่ได้รับอีเวนต์ของตัวเอง ไม่มีใครตรวจเนื้อหา และแต่ละการเชื่อมต่อส่งได้ไม่เกิน 10 ครั้งต่อวินาที ใช้กับสิ่งที่พลาดไปก็ไม่เป็นไรและไม่ต้องตรวจสอบ

### ส่งผ่าน Worker นี้

ตั้ง `PUBLISH` เป็นช่องที่ผู้ใช้ที่ล็อกอินแล้วส่งได้ ตั้ง `PUBLISH_EVENTS` เป็นชื่ออีเวนต์ และใส่ `HIBIRA_APP_ID` แล้วหน้าเว็บส่งแบบนี้:

```js
await fetch('https://hibira-channel-auth.YOUR-SUBDOMAIN.workers.dev/publish', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await getToken()}` },
  body: JSON.stringify({ channel: 'presence-room-1', event: 'message', data: { text: 'Hello' } }),
});
```

ทุกคนในช่องจะได้รับ `message` โดย Worker เติม `data.sender` จากโทเคนล็อกอิน (`id` และค่าใน `USER_INFO`) จึงปลอมเป็นคนอื่นไม่ได้ `data` ต้องเป็นออบเจกต์ JSON ขนาดไม่เกิน 10 KB ใส่ `socket_id: pusher.connection.socket_id` ถ้าไม่อยากให้แท็บของผู้ส่งได้รับซ้ำ `PUBLISH` ใช้ `{id}` `{claim}` และ `*` แบบเดียวกับ `CHANNELS` และถ้าเปิด `ALLOW_GUESTS` แขกก็ส่งได้ด้วย ID ที่ขึ้นต้นด้วย `guest-` ผู้ใช้แต่ละคนส่งได้ 20 ข้อความต่อนาที ปรับได้ที่ `ratelimits` ใน `wrangler.jsonc` การส่งแต่ละครั้งนับเป็นหนึ่งคำขอของ Worker และหนึ่งข้อความของ Hibira

### ส่งจากฐานข้อมูลหรือเครื่องมือแบบไม่ต้องเขียนโค้ด

ถ้าข้อความเกิดจากข้อมูลที่เปลี่ยน ให้ฝั่งที่เห็นการเปลี่ยนแปลงเป็นคนส่งด้วย app secret เช่น Edge Function ของ [Supabase](https://hibira.io/guides/supabase) หรือ Cloud Function ของ Firebase ที่ใช้ไลบรารีเซิร์ฟเวอร์ของ Pusher หรือโหนด Hibira ของ [n8n](https://hibira.io/guides/n8n) [Make](https://hibira.io/guides/make) [Activepieces](https://hibira.io/guides/activepieces) และ [Node-RED](https://hibira.io/guides/node-red) secret อยู่ที่นั่นและไม่ไปถึงเบราว์เซอร์

## ดีพลอยโดยไม่ใช้ปุ่ม

```sh
git clone --depth 1 https://github.com/hibira-io/cloudflare.git
cd cloudflare/channel-auth
npm install
npx wrangler secret put HIBIRA_SECRET
# set HIBIRA_KEY, JWKS_URL and the rules in wrangler.jsonc, then:
npx wrangler deploy
```

`npm test` จะรันเทสต์ สำหรับทดสอบในเครื่อง ให้ใส่ `HIBIRA_SECRET=...` ใน `.dev.vars` แล้วรัน `npx wrangler dev`

## ควรรู้

- **เปลี่ยนซีเคร็ต** หลังเปลี่ยนซีเคร็ตของแอปในพอร์ทัล ให้รัน `npx wrangler secret put HIBIRA_SECRET` ด้วยค่าใหม่
- **ค่าใช้จ่าย** แพ็กเกจฟรีของ Workers รองรับ 100,000 คำขอต่อวัน การสมัครรับช่องส่วนตัวหรือ presence หนึ่งครั้งนับเป็นหนึ่งคำขอ
- **โดเมนของคุณเอง** ใน **Settings → Domains & Routes** ของ Worker คุณตั้งที่อยู่บนโดเมนของคุณได้ เช่น `auth.example.com`
- **หน้าสถานะการตั้งค่า** เปิดที่อยู่ของ Worker เองในเบราว์เซอร์ จะเห็นว่าตั้งค่าครบหรือยัง ยังขาดค่าไหน และที่อยู่ที่ต้องเรียก หน้านี้แสดงตามภาษาของเบราว์เซอร์และไม่แสดงค่าของการตั้งค่าใด ๆ

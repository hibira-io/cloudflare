# ห้องแชต Hibira สำหรับ Cloudflare Workers พร้อมฐานข้อมูล D1 ของคุณเอง

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · **ไทย** · [Tiếng Việt](README.vi.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/chat-d1)

ห้องแชตสำเร็จรูปในบัญชี Cloudflare ของคุณเอง เปิดเป็นหน้าเว็บ หรือใส่ในเว็บไหนก็ได้ด้วย HTML บรรทัดเดียว ข้อความเก็บใน**ฐานข้อมูล D1 ของคุณเอง** นานเท่าที่คุณเลือก ส่วนที่เป็นแบบสดใช้ [Hibira](https://hibira.io) ทั้งข้อความใหม่ ใครกำลังพิมพ์ และใครออนไลน์

- ผู้เยี่ยมชมตั้งชื่อแล้วเข้าร่วมได้ สมาชิกเว็บแชตในชื่อตัวเองด้วยการล็อกอินเดิม
- มีได้หลายห้อง ทั้งห้องสาธารณะ ห้องของแต่ละทีมหรือคอร์ส หรือห้องของแต่ละหน้า
- ตอบกลับ แสดงความรู้สึก แก้ไข ลบ ลิงก์ สถานะกำลังพิมพ์ และรายชื่อคนออนไลน์
- ผู้ดูแลลบได้ทุกข้อความและบล็อกคนที่รบกวน
- ใช้ได้ทั้งมือถือและคอมพิวเตอร์ โหมดสว่างและมืด รองรับ 7 ภาษา

## เลือกเวอร์ชันไหนดี

|   | [`chat`](../chat/README.th.md) | `chat-d1` |
| --- | --- | --- |
| ข้อความเก็บที่ไหน | Hibira | ฐานข้อมูล D1 ของคุณเอง |
| เก็บนานแค่ไหน | แผนฟรี 30 วัน แผนแชตแบบชำระเงินนานกว่า | คุณเลือกเอง ตั้งแยกแต่ละห้องได้ |
| รูปและไฟล์ | ได้ | ไม่ได้ |
| กรองคำ ค้นหา พุช และฟีเจอร์อื่นของ [Chat API](https://hibira.io/chat-api) | มี | สร้างเองบนตารางของคุณ |
| คิดค่าใช้จ่ายจาก | จำนวนคนที่เขียนในแต่ละเดือน ฟรี 500 คน | แผน Realtime ของคุณและการใช้งาน Cloudflare |
| เหมาะเมื่อ | อยากดูแลน้อยที่สุด | ข้อความต้องอยู่ในบัญชีของคุณ หรืออยากค้นด้วย SQL |

## วิธีทำงาน

**สถาปัตยกรรม**

![แผนภาพสถาปัตยกรรม: Worker และฐานข้อมูล D1 ของคุณที่เก็บทุกข้อความ พร้อมช่อง Hibira ที่ทำให้หน้าเว็บอัปเดตสด](docs/architecture.th.svg)

**ลำดับคำขอ**

![ลำดับคำขอ: Worker เก็บทุกข้อความในฐานข้อมูล D1 ของคุณเอง และ Hibira แจ้งหน้าที่เปิดอยู่ว่ามีของใหม่](docs/request-flow.th.svg)

- Worker เป็นคนตัดสินว่าผู้เข้าชมคือใครและเข้าห้องไหนได้ app secret ไม่ออกจาก Worker
- ข้อความและการแจ้งเตือนบันทึกในทรานแซกชันเดียวกัน ถ้าติดต่อ Hibira ไม่ได้ชั่วคราว การแจ้งเตือนจะส่งตามไปทีหลัง และหน้าที่พลาดไปจะตามให้ทันเอง
- การแจ้งเตือนบอกแค่ว่ามีของใหม่ ตัวข้อความส่งระหว่าง Worker ของคุณกับคนในห้องเท่านั้น

## ติดตั้ง

1. ใน[คอนโซล Hibira](https://hibira.io/console) เปิดแอปของคุณ (หรือสร้างใหม่) แล้วคัดลอก ID, key และ secret
2. กด **Deploy to Cloudflare** ด้านบนแล้วกรอกการตั้งค่า แค่สามข้อแรกก็เริ่มใช้ได้ Cloudflare จะสร้างฐานข้อมูล D1 และคำสั่ง deploy จะสร้างตารางให้

   | การตั้งค่า | สิ่งที่ต้องกรอก |
   | --- | --- |
   | `HIBIRA_APP_ID` | App ID ของคุณ |
   | `HIBIRA_KEY` | App key ของคุณ |
   | `HIBIRA_SECRET` | App secret ของคุณ (เก็บเป็น secret) |
   | `CHAT_TITLE` | ชื่อที่แสดงด้านบน เช่น `Acme community` |
   | `ACCENT_COLOR` | สีของแบรนด์ในรูปแบบ `#rrggbb` |
   | `ROOMS` | ห้องในรูปแบบ `id=ชื่อ`: `general=ห้องรวม,help=ถามตอบ` |
   | `RETENTION_DAYS` | เก็บข้อความกี่วัน เช่น `90` เว้นว่างคือเก็บตลอด ดู[เก็บข้อความนานแค่ไหน](#เก็บข้อความนานแค่ไหน) |
   | `ALLOW_GUESTS` | `true`: ใครก็แชตได้หลังใส่ชื่อ `read`: ผู้เยี่ยมชมอ่านอย่างเดียว `false`: เฉพาะสมาชิก |
   | `JWKS_URL` | ไม่บังคับ: กุญแจสาธารณะของบริการล็อกอิน เพื่อให้สมาชิกแชตในชื่อตัวเอง ที่อยู่สำหรับ Clerk, Auth0, Supabase, Firebase และ Cloudflare Access อยู่ใน [`channel-auth`](../channel-auth/README.th.md) |
   | `JWT_ISSUER`, `JWT_AUDIENCE` | ไม่บังคับ: ตรวจโทเค็นเพิ่ม |
   | `MODERATORS` | ไม่บังคับ: user ID หรือ `claim:value` เช่น `role:moderator` |
   | `PAGE_ROOMS` | ไม่บังคับ: ห้องที่หน้าเว็บเปิดด้วยชื่อได้ เช่น `product-*` |
   | `ALLOWED_ORIGINS` | เว็บที่แสดงแชตได้ เช่น `https://www.example.com` ใช้ `*` เพื่ออนุญาตทั้งหมด |
   | `PURGE_PER_HOUR` | ลบข้อความเก่าได้มากสุดกี่ข้อความต่อชั่วโมง แผนฟรีใช้ `500` |
   | `LIVE_TEXT` | `true`: ใส่ข้อความไปกับการแจ้งเตือนสด ดู[ค่าใช้จ่าย](#ค่าใช้จ่าย) |
   | `PRIVATE_CHATS` | `true`: เปิด API สำหรับแชตตัวต่อตัวและแชตกลุ่ม |

3. คัดลอกที่อยู่ของ Worker ใหม่ เช่น `https://hibira-chat-d1.YOUR-SUBDOMAIN.workers.dev` แล้วเพิ่มใน **Origin ที่อนุญาต** ในการตั้งค่าแอปบนคอนโซล Hibira
4. เปิดที่อยู่นั้นโดยเติม `/setup` ต่อท้าย หน้านี้บอกว่ายังขาดอะไร และแสดงบรรทัดที่ต้องวางในเว็บ ส่วนที่อยู่นั้นเองก็คือห้องแชต

## ใส่ในเว็บไซต์

วางก่อน `</body>` จะมีปุ่มกลมสำหรับเปิดแชต และจะไม่โหลดอะไรเพิ่มจนกว่าจะมีคนกด

```html
<script src="https://hibira-chat-d1.YOUR-SUBDOMAIN.workers.dev/embed.js" async></script>
```

แอตทริบิวต์ที่ใส่ในบรรทัดนี้ได้:

- `data-target="#chat"`: แสดงแชตในองค์ประกอบนี้แทนปุ่ม
- `data-room="help"`: เปิดห้องนี้
- `data-position="left"`: `left`: ย้ายปุ่มไปด้านซ้าย
- `data-theme="dark"`: `light` หรือ `dark` ถ้าไม่ใส่จะตามการตั้งค่าของผู้เข้าชม
- `data-lang="ja"`: `en`, `zh-TW`, `zh-CN`, `ja`, `ko`, `th` หรือ `vi` ถ้าไม่ใส่จะใช้ภาษาของเบราว์เซอร์
- `data-color="#0a7a55"`: สีของปุ่ม

ถ้าอยากให้สมาชิกแชตในชื่อที่ล็อกอินในเว็บ ให้ตั้ง `JWKS_URL` แล้วเพิ่มส่วนนี้ก่อนบรรทัดด้านบน:

```html
<script>
  window.hibiraChat = {
    getToken: () => clerk.session?.getToken(),
    signIn: () => location.assign('/login'),
  };
</script>
```

`getToken` คืนโทเค็นล็อกอินที่บริการของคุณให้หน้าเว็บ (ถ้าเป็นผู้เยี่ยมชมไม่ต้องคืนอะไร) เรียก `hibiraChat.refresh()` หลังล็อกอินหรือออกจากระบบ และ `hibiraChat.open()` เพื่อเปิดแชตจากปุ่มของคุณเอง

## ตั้งห้องตามการใช้งาน

| สิ่งที่ต้องการ | ตั้งค่า |
| --- | --- |
| แชตของชุมชนหรืองานอีเวนต์ | `ROOMS`: `general=ห้องรวม,help=ถามตอบ` |
| ห้องของแต่ละคอร์ส เฉพาะผู้เรียน | `ROOMS`: `course-{courses}=คอร์ส {courses}`, `ALLOW_GUESTS`: `false` |
| ห้องของทีมลูกค้าแต่ละราย | `ROOMS`: `team-{org_id}=ทีม`, `ALLOW_GUESTS`: `false` |
| ถามตอบใต้สินค้าหรือบทความแต่ละชิ้น | `PAGE_ROOMS`: `product-*` และ `data-room="product-42"` ในหน้า |
| ไลฟ์สด: ทุกคนอ่าน สมาชิกเขียน | `ALLOW_GUESTS`: `read` |

`{claim}` ใช้ค่าจากโทเค็นล็อกอิน ถ้าเป็นรายการจะได้ห้องละหนึ่งรายการ และคนที่ไม่มีค่านี้จะไม่เห็นห้อง ห้องจาก `PAGE_ROOMS` เปิดให้ทุกคนที่ใช้แชตได้ จึงไม่ควรใช้กับเรื่องส่วนตัว

## ผู้ดูแล

คนใน `MODERATORS` จะเห็นปุ่มลบและบล็อกที่ทุกข้อความ การบล็อกมีผลทุกห้อง ผู้เยี่ยมชมที่ล้างข้อมูลเบราว์เซอร์จะได้บัตรผ่านใหม่ ถ้าต้องการให้การบล็อกได้ผลแน่นอน ให้ตั้ง `ALLOW_GUESTS` เป็น `read` หรือ `false`

## เก็บข้อความนานแค่ไหน

คุณเลือก `RETENTION_DAYS` เอง และเปลี่ยนได้ทุกเมื่อในการตั้งค่าของ Worker:

| `RETENTION_DAYS` | |
| --- | --- |
|   | เก็บตลอด |
| `90` | 90 วัน |
| `90,help=365,product-*=30` | ทั่วไป 90 วัน, `help` หนึ่งปี, ทุกห้องที่ขึ้นต้นด้วย `product-` 30 วัน |
| `help=30` | `help` 30 วัน ห้องอื่นเก็บตลอด |

ทุกชั่วโมง Worker จะลบข้อความที่เก่ากว่านั้นพร้อมการแสดงความรู้สึก เป็นการลบออกจากฐานข้อมูลจริง ไม่ใช่แค่ซ่อน และในแชตจะบอกว่าเก็บข้อความกี่วัน [Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) ของ D1 ยังกู้ฐานข้อมูลกลับไปช่วงก่อนหน้าได้ภายใน 7 วัน (30 วันสำหรับ Workers Paid)

## ข้อมูลของคุณ

คำอธิบายตารางอยู่ใน [`migrations/0001_chat.sql`](migrations/0001_chat.sql) ดูได้ในแดชบอร์ด Cloudflare หรือรันจากโฟลเดอร์นี้:

```sh
# ข้อความล่าสุด
npx wrangler d1 execute DB --remote --command "SELECT created_at, name, text FROM chat_messages ORDER BY created_at DESC LIMIT 20"
# สำรองข้อมูลทั้งหมด
npx wrangler d1 export DB --remote --output chat.sql
# ลบสิ่งที่คนคนหนึ่งเขียน
npx wrangler d1 execute DB --remote --command "UPDATE chat_messages SET text = '', name = NULL, metadata = NULL, deleted_at = datetime('now') WHERE sender_id = 'USER_ID'"
```

คำสั่งสุดท้ายเหลือข้อความว่างไว้เพื่อให้ลำดับของข้อความอื่นไม่เปลี่ยน หน้าที่เปิดอยู่จะเห็นผลหลังโหลดใหม่

## แชตตัวต่อตัวและแชตกลุ่ม

หน้าแชตแสดงเฉพาะห้อง ถ้าต้องการแชตส่วนตัวในหน้าจอของคุณเอง ให้ตั้ง `PRIVATE_CHATS` เป็น `true` แล้ว Worker จะให้บริการทุกเส้นทางของ[ข้อกำหนดแชต](https://github.com/hibira-io/chat-ui/tree/main/spec)ที่ `/api/chat` มีทั้งสมาชิก สถานะอ่านแล้ว และจำนวนที่ยังไม่อ่าน ใช้กับ `createChatClient` จาก [`@hibira-io/chat-ui`](https://github.com/hibira-io/chat-ui) ได้เลย ดู[คู่มือ](https://hibira.io/th/guides/chat-own-database)

## ค่าใช้จ่าย

- **Hibira** ใช้ได้กับทุกแผนรวมถึงแผนฟรี การแจ้งเตือนสดและการเชื่อมต่อนับในแผน ไม่ต้องซื้อแผน Chat API ดู[ราคา](https://hibira.io/th/pricing)
- **D1** หนึ่งข้อความเขียนประมาณ 5 แถว แผนฟรี 100,000 แถวต่อวันจึงเท่ากับประมาณ 20,000 ข้อความ และเก็บได้ 500 MB ต่อฐานข้อมูล
- **Workers** แผนฟรีได้ 100,000 คำขอต่อวัน การส่งใช้หนึ่งคำขอ และแต่ละหน้าที่เปิดอยู่ใช้หนึ่งคำขอเพื่ออ่านข้อความใหม่ 50 คนอ่าน 500 ข้อความคือ 25,000 คำขอ ถ้าห้องคึกคักกว่านั้น ให้ตั้ง `LIVE_TEXT` เป็น `true` ข้อความจะส่งไปกับการแจ้งเตือนสดผ่าน Hibira และหน้าที่เปิดอยู่ไม่ต้องถาม Worker อีก

## ติดตั้งโดยไม่ใช้ปุ่ม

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

ถ้าอยากลองบนเครื่องของคุณ ให้คัดลอก `.dev.vars.example` เป็น `.dev.vars` กรอกค่า แล้วรัน `npm run dev` ส่วน `npm test` ใช้รันชุดทดสอบ

## ปรับหน้าตา

สีอยู่ใน `public/chat.css` และข้อความทั้งหมดอยู่ใน `public/text.js` ไม่มีขั้นตอน build แก้ไฟล์แล้ว deploy ได้เลย

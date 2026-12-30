# AI สตรีมมิงของ Hibira บน Cloudflare Worker

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · **ไทย** · [Tiếng Việt](README.vi.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/ai-streaming)

แบ็กเอนด์สำหรับแชต AI บนบัญชี Cloudflare ของคุณเอง หน้าเว็บของคุณใช้ `useChat()` ของ Vercel AI SDK กับ [`@hibira-io/ai-sdk`](https://github.com/hibira-io/ai-sdk) และ Worker นี้เป็นผู้ตอบ โดยเรียกโมเดลแล้วสตรีมคำตอบผ่านช่องของ [Hibira](https://hibira.io) เพราะคำตอบส่งผ่านช่องแทนการตอบกลับ HTTP จึง:

- **เขียนต่อจนจบแม้ปิดแท็บ** และเมื่อรีโหลดจะแสดงต่อจากจุดที่เขียนอยู่
- **ทุกแท็บและอุปกรณ์**ในแชตเดียวกันเห็นคำตอบขณะเขียน
- **เมื่อการเชื่อมต่อหลุด** จะตามส่วนที่พลาดไปจากประวัติของช่อง

ไม่ต้องใช้ Redis ที่เก็บสตรีม หรือเซิร์ฟเวอร์ของตัวเอง โมเดลรันบน Workers AI เป็นค่าเริ่มต้น จึงไม่ต้องขอ API key และยังใช้ Anthropic หรือ API ที่เข้ากันได้กับ OpenAI ได้

## ทำงานอย่างไร

**สถาปัตยกรรม**

![แผนภาพสถาปัตยกรรม: Worker, Durable Object หนึ่งตัวต่อแชตที่เก็บบทสนทนา โมเดล AI และช่องส่วนตัวของ Hibira](docs/architecture.th.svg)

**ลำดับคำขอ**

![ลำดับคำขอ: Durable Object เรียกโมเดล AI แล้วสตรีมคำตอบไปทุกแท็บผ่านช่องของ Hibira](docs/request-flow.th.svg)

- หน้าเว็บส่งบทสนทนาพร้อมโทเค็นล็อกอินของผู้ใช้ไปที่ `/api/chat` Worker ตรวจโทเค็น (แบบเดียวกับ [`channel-auth`](../channel-auth/README.th.md)) และตรวจว่าแชตเป็นของผู้ใช้ โดย ID แชตขึ้นต้นด้วย ID ผู้ใช้ เช่น `user_42-5f1c…`
- Durable Object ของแชตเรียกโมเดล และส่งคำตอบไปที่ `private-ai-chat-<ID แชต>` ขณะเขียน คำขอจะตอบกลับทันที
- Worker ยังเป็น endpoint ยืนยันตัวตนของช่องเหล่านี้ จึงมีเพียงเจ้าของแชตที่ฟังได้
- เมื่อคำตอบเสร็จ Durable Object จะเก็บบทสนทนาไว้ และ `GET /api/chat/<ID แชต>` จะโหลดกลับมา
- แต่ละแชตตอบได้ครั้งละหนึ่งคำถาม และผู้ใช้แต่ละคนถามได้ไม่เกิน 10 คำถามต่อนาที

อีเวนต์ของคำตอบนับเป็นข้อความในแพ็กเกจ Hibira การดูต่อหลังรีโหลดต้องใช้ประวัติของช่อง ซึ่งมีในแพ็กเกจ Hobby ขึ้นไป (เปิดในการตั้งค่าแอป)

## ดีพลอย

1. เปิดแอปใน [พอร์ทัล Hibira](https://hibira.io/console) คัดลอก ID คีย์ และซีเคร็ต แล้วเปิดประวัติของช่องในการตั้งค่า
2. กด **Deploy to Cloudflare** ด้านบน แล้วกรอก:

   | การตั้งค่า | สิ่งที่ต้องกรอก |
   | --- | --- |
   | `HIBIRA_APP_ID` | ID ของแอป |
   | `HIBIRA_KEY` | คีย์ของแอป |
   | `HIBIRA_SECRET` | ซีเคร็ตของแอป (เก็บเป็น secret) |
   | `JWKS_URL` | คีย์สาธารณะของบริการล็อกอิน ดูการตั้งค่า Clerk, Auth0, Supabase, Firebase และ Cloudflare Access ได้ที่ [`channel-auth`](../channel-auth/README.th.md) |
   | `JWT_ISSUER`, `JWT_AUDIENCE` | ตรวจโทเค็นเพิ่มเติม (ไม่บังคับ) |
   | `MODEL` | ค่าเริ่มต้น `@cf/meta/llama-3.3-70b-instruct-fp8-fast` (Workers AI) `anthropic/<model>` ต้องใช้ secret `ANTHROPIC_API_KEY` ส่วน `openai/<model>` ต้องใช้ secret `OPENAI_API_KEY` และสำหรับ API อื่นที่เข้ากันได้กับ OpenAI ให้ตั้ง `OPENAI_BASE_URL` ด้วย |
   | `SYSTEM_PROMPT` | คำสั่งที่ผู้ช่วยได้รับก่อนทุกแชต |
   | `ALLOWED_ORIGINS` | ที่อยู่เว็บไซต์ของคุณ เช่น `https://shop.example.com` |

   ในฟอร์มของ Cloudflare:

   - ถ้าระบบให้เชื่อมต่อ GitHub ก่อน หลังเชื่อมต่อแล้วอาจไม่กลับมาที่เทมเพลตนี้ ให้กดปุ่มด้านบนอีกครั้ง
   - เว้นช่องไหนว่างไม่ได้เลย การตั้งค่าที่ไม่บังคับและไม่ได้ใช้ ให้คง `none` ไว้
   - เบราว์เซอร์อาจเติมอีเมลและรหัสผ่านที่บันทึกไว้ลงในช่อง ให้ลบออกก่อนวางค่าของคุณ

3. ในหน้าเว็บของคุณ:

   ```tsx
   import { useChat } from '@ai-sdk/react';
   import Pusher from 'pusher-js';
   import { HibiraChatTransport } from '@hibira-io/ai-sdk';

   const worker = 'https://hibira-ai-streaming.YOUR-SUBDOMAIN.workers.dev';
   const headers = async () => ({ Authorization: `Bearer ${await getToken()}` });

   const pusher = new Pusher('YOUR_APP_KEY', {
     cluster: 'hkg', // required by pusher-js, unused once wsHost is set
     wsHost: 'ws.hibira.io',
     forceTLS: true,
     channelAuthorization: {
       endpoint: `${worker}/pusher/auth`,
       headersProvider: () => ({ Authorization: `Bearer ${currentToken}` }),
     },
   });
   const transport = new HibiraChatTransport({ pusher, api: `${worker}/api/chat`, headers });

   // A chat ID starts with the user's ID.
   const chatId = `${userId}-${crypto.randomUUID()}`;

   export function Chat({ id = chatId, initialMessages }) {
     const { messages, sendMessage, status } = useChat({ id, messages: initialMessages, transport, resume: true });
     // ...
   }
   ```

   หากต้องการเปิดแชตเดิม ให้เรียก `GET ${worker}/api/chat/<ID แชต>` ด้วย header `Authorization` เดียวกัน แล้วใช้ผลลัพธ์เป็น `initialMessages`

`getToken()` คืนค่าโทเค็นล็อกอินปัจจุบัน และเนื่องจาก pusher-js ขอค่าแบบซิงโครนัส จึงเก็บโทเค็นล่าสุดไว้ใน `currentToken`

## ดีพลอยโดยไม่ใช้ปุ่ม

```sh
git clone --depth 1 https://github.com/hibira-io/cloudflare.git
cd cloudflare/ai-streaming
npm install
npx wrangler secret put HIBIRA_SECRET
# set HIBIRA_APP_ID, HIBIRA_KEY, JWKS_URL and MODEL in wrangler.jsonc, then:
npx wrangler deploy
```

`npm test` รันเทสต์กับโมเดลจำลอง

## ควรรู้

- **ค่าใช้จ่าย** Workers AI มีโควตาฟรีรายวัน เกินจากนั้น Cloudflare คิดตามการใช้งาน แพ็กเกจฟรีของ Durable Objects เพียงพอสำหรับ Worker นี้ ปรับขีดจำกัดต่อผู้ใช้ได้ที่ `ratelimits` ใน `wrangler.jsonc`
- **คำตอบยาว** คำตอบหนึ่งครั้งรันได้นานสุด 15 นาที `MAX_OUTPUT_TOKENS` (ค่าเริ่มต้น 2000) และ `MAX_MESSAGES` (ค่าเริ่มต้น 40 คือจำนวนข้อความที่ส่งให้โมเดลและเก็บไว้) จำกัดแต่ละครั้ง
- **ผู้เยี่ยมชม** สำหรับเดโมสาธารณะ ตั้ง `ALLOW_GUESTS=true` เพื่อตอบโดยไม่ต้องล็อกอิน หน้าเว็บจะส่ง `user_id` ใน body และใช้ `guest-<user_id>-…` เป็น ID แชต ทุกคนจะใช้โควตาโมเดลของคุณได้ จึงควรคงการจำกัดอัตราไว้
- **การหยุด** `stop()` ในเบราว์เซอร์แค่หยุดอ่าน คำตอบบน Worker จะรันจนจบและถูกเก็บไว้
- **หน้าสถานะการตั้งค่า** เปิดที่อยู่ของ Worker เองในเบราว์เซอร์ จะเห็นว่าตั้งค่าครบหรือยัง ยังขาดค่าไหน และที่อยู่ที่ต้องเรียก หน้านี้แสดงตามภาษาของเบราว์เซอร์และไม่แสดงค่าของการตั้งค่าใด ๆ

# ห้องรอ Hibira บน Cloudflare Worker

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · **ไทย** · [Tiếng Việt](README.vi.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/waiting-room)

Worker พร้อมดีพลอยที่วางห้องรอของ [Hibira](https://hibira.io) ไว้หน้าเว็บไซต์ของคุณ บนบัญชี Cloudflare ของคุณเอง เว็บไซต์และโค้ดไม่ต้องเปลี่ยน Worker จะอยู่บนเส้นทางที่คุณเลือก ส่งผู้เข้าชมที่ไม่มี pass ไปหน้าคิวที่โฮสต์ไว้ และปล่อยคนอื่นผ่านไปยังเซิร์ฟเวอร์ต้นทาง

## ทำงานอย่างไร

- ผู้เข้าชมเปิดหน้าที่ป้องกันไว้ เช่น `/drop` ถ้าไม่มี pass Worker จะส่งไปหน้ารอที่โฮสต์ไว้ ซึ่งจะได้หมายเลขคิวและเห็นคิวขยับ
- เมื่อถึงคิว ผู้เข้าชมจะกลับมาพร้อม pass ที่เซ็นแล้ว Worker ตรวจลายเซ็นด้วยซีเคร็ตของแอป (HMAC-SHA256 ภายใน Worker ไม่ต้องเรียก Hibira) เก็บ pass ไว้ในคุกกี้ HttpOnly แล้วปล่อยเข้า
- คิว อัตราปล่อย และปุ่มหยุดชั่วคราว ปล่อยเข้า หรือปิด อยู่ในพอร์ทัล Hibira ในวันขายไม่ต้องดีพลอย Worker ใหม่
- คำขอนอกเส้นทางที่ป้องกันจะไปยังต้นทางโดยตรง `POST` ที่ไม่มี pass จะได้ `403`

## ดีพลอย

1. เปิดแอปใน [พอร์ทัล Hibira](https://hibira.io/console) แล้วสร้างห้องรอ (เช่น `presale`) และเพิ่มเว็บไซต์ของคุณใน URL ปลายทางของห้อง
2. กด **Deploy to Cloudflare** ด้านบน Cloudflare จะคัดลอกโฟลเดอร์นี้ไปเป็นรีโพใหม่ในบัญชี GitHub หรือ GitLab ของคุณ แล้วถาม:

   | การตั้งค่า | สิ่งที่ต้องกรอก |
   | --- | --- |
   | `HIBIRA_KEY` | คีย์ของแอป จากหน้าแอป |
   | `HIBIRA_SECRET` | ซีเคร็ตของแอป จากหน้าเดียวกัน (เก็บเป็น secret) |
   | `HIBIRA_ROOM` | ชื่อห้อง ค่าเริ่มต้น `presale` |
   | `PROTECT_PATHS` | เส้นทางที่ต้องมี pass คั่นด้วยจุลภาค `*` ตรงกับอะไรก็ได้ ค่าเริ่มต้น `/drop,/drop/*` |
   | `SKIP_PATHS` | เส้นทางที่โหลดได้โดยไม่ต้องมี pass เช่น สไตล์และรูปภาพ |
   | `ORIGIN` | เว้นว่างเมื่อใช้ route (ขั้นตอนที่ 3) ตั้งค่าเมื่อต้องการลอง Worker ผ่าน URL `workers.dev` |
   | `HIBIRA_LANG` | ภาษาของหน้ารอ เช่น `ja` ถ้าว่างจะตามเบราว์เซอร์ |
   | `FAIL_OPEN` | `true` จะปล่อยผู้เข้าชมผ่านเมื่อเข้าถึงหน้ารอไม่ได้ |

3. วาง Worker ไว้หน้าเว็บไซต์: ใน **Settings → Domains & Routes** ของ Worker เพิ่ม route เช่น `shop.example.com/drop*` บน zone ของคุณ เฉพาะคำขอบน route นั้นที่ผ่าน Worker ส่วนอื่นของเว็บไซต์จึงไม่มีค่าใช้จ่ายเพิ่ม

เปิดหน้าที่ป้องกันในหน้าต่างส่วนตัว คุณจะเข้าสู่หน้ารอ ลองหยุดชั่วคราว ปล่อยเข้า หรือปิดห้องจากพอร์ทัลแล้วดูการเปลี่ยนแปลง

### ดีพลอยโดยไม่ใช้ปุ่ม

```sh
git clone --depth 1 https://github.com/hibira-io/cloudflare.git
cd cloudflare/waiting-room
npm install
npx wrangler secret put HIBIRA_SECRET
# set HIBIRA_KEY and the other vars in wrangler.jsonc, add your route, then:
npx wrangler deploy
```

สำหรับทดสอบในเครื่อง ให้ใส่ `HIBIRA_SECRET=...` ใน `.dev.vars` แล้วรัน `npx wrangler dev --var ORIGIN:https://shop.example.com`

## ควรรู้

- **ปิดปรับปรุงและเปิดใหม่** ระหว่างปิดปรับปรุงตามแผน ปล่อย Worker ไว้ตามเดิม ตั้งช่วงเวลาปิดปรับปรุงให้ห้องในพอร์ทัล คิวจะหยุดนิ่งโดยผู้เข้าชมยังรักษาตำแหน่ง และหน้ารอจะแสดงเวลาที่กลับมา การวอร์มอัปจะเริ่มปล่อยคิวที่หนึ่งในสิบของอัตราเมื่อเปิดใหม่ แล้วค่อย ๆ เพิ่มจนเต็มความเร็ว ไม่ต้องเปลี่ยนอะไรใน Worker
- **เปลี่ยนซีเคร็ต** ระหว่างเปลี่ยนซีเคร็ตของแอป ให้ใส่ค่าเดิมเป็น `HIBIRA_PREVIOUS_SECRET` (`npx wrangler secret put HIBIRA_PREVIOUS_SECRET`) เพื่อให้ pass ที่เซ็นก่อนการเปลี่ยนยังใช้ได้ แล้วค่อยลบออกภายหลัง
- **หนึ่งหมายเลขคิวต่อหนึ่งคำสั่งซื้อ** pass มี ticket ID ต้นทางจะได้รับคุกกี้ `hibira_wr_<room>` และตรวจได้ด้วย [`verifyPass()`](https://github.com/hibira-io/waiting-room#readme) หรือ `POST /apps/APP_ID/waiting_rooms/ROOM/verify` แล้วปฏิเสธคำสั่งซื้อที่สองด้วย ticket ID เดิม
- **ให้ต้นทางอยู่หลัง Cloudflare** การตรวจเกิดที่ edge ผู้เข้าชมที่เข้าถึงต้นทางได้โดยตรงจึงข้ามไปได้ ให้เปิดพร็อกซี (เมฆสีส้ม) สำหรับโฮสต์เนม และถ้าทำได้ ให้ต้นทางรับเฉพาะ IP ของ Cloudflare
- **ค่าใช้จ่าย** แพ็กเกจฟรีของ Workers รองรับ 100,000 คำขอต่อวัน และนับเฉพาะคำขอบน route ที่ป้องกัน ผู้เข้าชมที่รอคิวยังนับตามแพ็กเกจห้องรอของ Hibira ตามปกติ ไม่ว่าประตูจะอยู่ที่ไหน
- **หน้าสถานะการตั้งค่า** ก่อนตั้ง `HIBIRA_KEY` และ `HIBIRA_SECRET` เส้นทางที่ป้องกันไว้จะแสดงหน้าสถานะการตั้งค่าตามภาษาของผู้เข้าชมแทนข้อผิดพลาด โดยบอกว่ายังขาดค่าไหน (ไม่แสดงค่า)

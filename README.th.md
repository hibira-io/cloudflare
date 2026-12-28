# Hibira on Cloudflare

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · **ไทย** · [Tiếng Việt](README.vi.md)

เทมเพลต Cloudflare Worker สำหรับ [Hibira](https://hibira.io) ที่ดีพลอยได้ในคลิกเดียว แต่ละโฟลเดอร์ดีพลอยไปยังบัญชี Cloudflare ของคุณเองด้วยปุ่ม **Deploy to Cloudflare** โดย Worker ทำงานที่ edge ใกล้เว็บไซต์ของคุณ ส่วนคิว ช่อง และการตั้งค่ายังอยู่ในพอร์ทัล Hibira ทุกเทมเพลตใช้ได้กับแพ็กเกจฟรีของ Workers

| เทมเพลต | ทำอะไร | ดีพลอย |
| --- | --- | --- |
| [`channel-auth`](channel-auth/README.th.md) | endpoint ยืนยันตัวตนสำหรับช่องส่วนตัว ช่อง presence และการล็อกอินของผู้ใช้ โดยใช้ JWT ที่ระบบล็อกอินของคุณออกให้อยู่แล้ว (Clerk, Auth0, Supabase, Firebase) เหมาะกับเว็บไซต์และแอปที่ไม่มีแบ็กเอนด์ และให้ผู้ใช้ที่ล็อกอินแล้วส่งข้อความได้ด้วย | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/channel-auth) |
| [`waiting-room`](waiting-room/README.th.md) | ห้องรอเสมือนที่วางหน้าเว็บไซต์ใดก็ได้ที่ผ่าน Cloudflare โดยไม่ต้องแก้โค้ด ใช้ [`@hibira-io/waiting-room`](https://github.com/hibira-io/waiting-room) | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/waiting-room) |
| [`ai-streaming`](ai-streaming/README.th.md) | สตรีมคำตอบแชต AI จาก Workers AI, Anthropic หรือโมเดลที่เข้ากันได้กับ OpenAI ผ่านช่อง เขียนต่อจนจบแม้ปิดแท็บ ส่งถึงทุกแท็บ และดูต่อได้หลังรีโหลด สำหรับ [`useChat()`](https://ai-sdk.dev) กับ [`@hibira-io/ai-sdk`](https://github.com/hibira-io/ai-sdk) | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/ai-streaming) |
| [`chat`](chat/README.th.md) | ห้องแชต ใช้เป็นหน้าเว็บหรือปุ่มในเว็บของคุณ ทั้งผู้เยี่ยมชมและสมาชิกที่ล็อกอินด้วยระบบเดิม ข้อความเก็บใน [Chat API](https://hibira.io/chat-api) ของ Hibira ส่งรูปและไฟล์ได้ | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/chat) |
| [`chat-d1`](chat-d1/README.th.md) | ห้องแชตเดียวกัน แต่เก็บข้อความในฐานข้อมูล D1 ของคุณเอง กี่วันก็ได้ตามที่คุณเลือก ส่วนการส่งแบบสดเป็นหน้าที่ของ Hibira | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/chat-d1) |

แต่ละโฟลเดอร์มี README ที่อธิบายการตั้งค่าและวิธีดีพลอยโดยไม่ใช้ปุ่ม

## การพัฒนา

แต่ละเทมเพลตเป็น Worker แยกอิสระ ในโฟลเดอร์ให้รัน `npm install` และ `npm test` เพื่อรันเทสต์ (Node 20 ขึ้นไป)

รัน `node diagrams/build.mjs` เพื่อวาดแผนภาพสถาปัตยกรรมและลำดับคำขอของทุกเทมเพลต (`<template>/docs`) ใหม่จากข้อกำหนดใน [`diagrams`](diagrams)

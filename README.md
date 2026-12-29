# 🪔 UtsavHaat — Indian Cultural Heritage Brand Festival & Stall Marketplace

> **Celebrate Craft. Open Your Gate. Make in India.**

UtsavHaat is a modern, animation-rich brand festival and stall marketplace uniting **Event Organizers**, **Small Business & Stall Owners**, and **Festival Visitors** inside living Indian heritage courtyards.

---

## ✨ Key Features

- **Grand 3D Haveli Shop-Gate Intro** — Carved teak & brass doors framed by swaying marigold garlands and a glowing lotus medallion swing open in 3D as the festival world pops forward out of the gate.
- **Scroll-Linked Parallax & Motion** — Continuous `useScroll`/`useTransform` parallax depth, floating marigold petal canvas, infinite craft marquee ribbon, animated KPI counters, and 3D mouse-tracking tilt cards.
- **Multi-Role Authentication** — Login, Forgot Password with **6-digit OTP + strict inline validation**, and role-specific Signup for:
  - **Organizer** (host events, organization & GST details)
  - **Vendor** (register stalls, brand & Udyam/GST details, Make in India pledge)
  - **Customer** (book passes & access QR ID cards)
- **Interactive 3D Flippable Digital ID Card Pass** — Real scannable **QR Code**, Unique Pass ID (`UH-PASS-2026-XXXXXX`), Attendee Name, Event details, Entry Gate, Print/Save PDF, and live **QR Gate Verifier** with organizer check-in.
- **Role Dashboards & Analytics** — Organizer event hosting modal, stall approval workflow, Recharts velocity charts, CSV exports (`events`, `stalls`, `passes`, `users`), Admin site settings editor, and in-app Booking/OTP Notification Log.
- **Public REST API & Explorer** — Interactive `/api/v1/*` tester built right into the app.
- **Social Media Handles** — Clickable Facebook, Instagram, WhatsApp, and X icons in the footer (configurable from Admin Console).

---

## 🛠 Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4 |
| Animations | Framer Motion, Canvas Particle Engine, CSS 3D |
| Data Viz & QR | Recharts, `qrcode`, Lucide React |
| Backend | Node.js, Express 5 |
| Database | Built-in `node:sqlite` (`DatabaseSync` WAL mode) |
| Auth & Email | JWT + `bcryptjs`, Optional Brevo HTTPS API (port 443) |

---

## 🚀 Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Copy environment variables
cp .env.example .env

# 3. Build frontend
npm run build

# 4. Start full-stack server (serves API + built UI on http://localhost:3001)
npm start
```

### Demo Accounts (Seeded Automatically)

| Role | Email | Password |
| --- | --- | --- |
| **Organizer** | `organizer@utsavhaat.in` | `Organizer@123` |
| **Vendor** | `vendor@utsavhaat.in` | `Vendor@123` |
| **Customer** | `customer@utsavhaat.in` | `Customer@123` |
| **Admin** | `admin@utsavhaat.in` | `Admin@123` |

---

## 📄 License

Built to celebrate independent Indian artisans and the **Make in India** vision.

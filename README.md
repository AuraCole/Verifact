# VeriFakt Backend API

> Field marketing verification ecosystem — fraud-proof, offline-resilient, geofenced.

---

## Prerequisites

| Tool | Version |
|---|---|
| Node.js | >= 20 LTS |
| MongoDB | >= 6 (local) or Atlas |
| Redis | >= 7 (local) or Upstash *(optional — app degrades gracefully)* |

---

## Quick Start

### 1. Clone & install

```bash
cd VERIK
npm install
```

### 2. Configure environment

```bash
copy .env.example .env
```

Edit `.env` — set at minimum:

```env
MONGO_URI=mongodb://127.0.0.1:27017/verifakt
JWT_SECRET=<generate with: node -e "console.log(require('crypto').randomBytes(64).toString('hex'))">
```

### 3. Seed the database

```bash
npm run seed
```

This creates all test users, a project, market zones, and today's assignments.

### 4. Start the server

```bash
npm run dev       # development (nodemon)
npm start         # production
```

Server runs at: **http://localhost:5000**

---

## API Reference

### Base URL
```
http://localhost:5000/api/v1
```

### Authentication
All protected routes require:
```
Authorization: Bearer <token>
X-Device-ID:   <unique_device_fingerprint>
```

---

### Auth

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/auth/login` | None | Login → JWT token |
| POST | `/auth/logout` | JWT | Clear device session |

#### Login Request
```json
POST /api/v1/auth/login
Headers: { "X-Device-ID": "device-unique-id-abc123" }

{
  "promoterId": "PRO-001",
  "password":   "Promoter@1234"
}
```

#### Login Response
```json
{
  "success": true,
  "message": "Login successful.",
  "data": {
    "token": "eyJ...",
    "user": {
      "id": "...",
      "promoterId": "PRO-001",
      "name": "Emeka Eze",
      "role": "promoter"
    }
  }
}
```

---

### Assignments (Promoter flow)

| Method | Endpoint | Description |
|---|---|---|
| GET | `/assignments/today` | Fetch today's assignment + zone + stock |
| POST | `/assignments/:id/check-in` | GPS geofence check-in |
| POST | `/assignments/:id/lock-stock` | Supervisor PIN → lock stock |
| POST | `/assignments/:id/engagements` | Record a verified engagement |
| POST | `/assignments/:id/sync` | Sync all pending records |
| PATCH | `/assignments/:id/deduct-stock` | Manual stock deduction |

#### Check-in (Geofence validation)
```json
POST /api/v1/assignments/:id/check-in
{
  "lat": 6.4541,
  "lng": 3.3947,
  "accuracyMeters": 10
}
```

#### Lock Stock (Supervisor PIN)
```json
POST /api/v1/assignments/:id/lock-stock
{
  "supervisorId": "SUP-001",
  "supervisorPin": "1234",
  "stockList": [
    { "itemId": "RWRD-CAP", "itemName": "Branded Cap", "category": "reward", "allocatedQty": 50 },
    { "itemId": "PROD-SACHET-200ML", "itemName": "Sachet Water 200ml", "category": "sales", "allocatedQty": 100 }
  ]
}
```

#### Record Engagement
```json
POST /api/v1/assignments/:id/engagements
{
  "customerName":  "Ada Okonkwo",
  "customerPhone": "08099887766",
  "otpVerifiedAt": "2026-04-18T08:30:00.000Z",
  "salesItem":     "PROD-SACHET-200ML",
  "salesQty":      2,
  "rewardItem":    "RWRD-CAP",
  "rewardQty":     1,
  "photoUrl":      "https://storage.example.com/photos/xxx.jpg",
  "gps":           { "lat": 6.4541, "lng": 3.3947, "accuracyMeters": 8 },
  "clientCreatedAt": "2026-04-18T08:29:50.000Z"
}
```

---

### Zones

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/zones` | Admin | Create market zone |
| GET | `/zones` | Admin/Supervisor | List zones |
| GET | `/zones/:zoneId` | Admin/Supervisor | Get single zone |
| POST | `/zones/:zoneId/validate` | Promoter (Device) | GPS geofence check |

#### GPS Validate
```json
POST /api/v1/zones/MKT-LAGOS-001/validate
{
  "lat": 6.4541,
  "lng": 3.3947
}
```

---

### Admin

| Method | Endpoint | Description |
|---|---|---|
| POST | `/admin/users` | Create user (any role) |
| GET | `/admin/users` | List users (paginated) |
| PATCH | `/admin/users/:id/toggle-active` | Activate/Deactivate account |
| POST | `/admin/assignments` | Create assignment |
| POST | `/admin/projects` | Create project |
| GET | `/admin/projects` | List projects |

---

## Seed Credentials

| Role | Promoter ID | Password | PIN |
|---|---|---|---|
| Admin | ADM-001 | Admin@1234 | — |
| Brand Manager | BRM-001 | Brand@1234 | — |
| Supervisor | SUP-001 | Supervisor@1234 | 1234 |
| Supervisor | SUP-002 | Supervisor@1234 | 5678 |
| Promoter | PRO-001 | Promoter@1234 | — |
| Promoter | PRO-002 | Promoter@1234 | — |
| Promoter | PRO-003 | Promoter@1234 | — |
| Promoter | PRO-004 | Promoter@1234 | — |

---

## Error Response Shape

All errors follow:
```json
{
  "success": false,
  "message": "Human-readable message",
  "errors": [ { "field": "promoterId", "message": "Required" } ]
}
```

## Key Business Rules Enforced

| Rule | Where |
|---|---|
| 1 device per promoter session | `auth.service.js` (Redis / MongoDB) |
| Geofence ≤ 500m for check-in | `assignment.service.js → checkIn()` |
| Supervisor PIN required to lock stock | `assignment.service.js → lockStock()` |
| Stock immutable after lock | `assignment.service.js → lockStock()` |
| Reward qty ≤ remaining stock | `assignment.service.js → addEngagement()` |
| GPS variance auto-flags engagement | `assignment.service.js → addEngagement()` |
| OTP phone = valid 11-digit NG number | `assignment.controller.js → engagementSchema` |
| Offline records stored as `pending_sync` | `Assignment.js → engagementSchema.status` |
| Auto-sync on reconnect trigger | `POST /assignments/:id/sync` |

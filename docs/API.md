# Finance Dashboard API — Documentation

## Overview

A production-grade REST API backend for a multi-role finance dashboard system. Built with **Node.js + Express + SQL.js (SQLite in-memory with file persistence)**.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js 18+ |
| Framework | Express 4.x |
| Database | SQL.js (SQLite — file-persisted) |
| Auth | JWT (access + refresh token rotation) |
| Password Hashing | bcryptjs (cost factor 12) |
| Validation | express-validator |
| Security | helmet, cors, express-rate-limit |
| Logging | morgan |

---

## Project Structure

```
finance-dashboard/
├── src/
│   ├── app.js                    # Entry point, middleware setup
│   ├── controllers/
│   │   ├── authController.js     # Login, register, refresh, logout
│   │   ├── userController.js     # User CRUD & activity
│   │   ├── recordController.js   # Financial record CRUD
│   │   └── dashboardController.js# Analytics endpoints
│   ├── services/
│   │   ├── authService.js        # Auth business logic
│   │   ├── userService.js        # User business logic
│   │   ├── recordService.js      # Record business logic
│   │   └── dashboardService.js   # Aggregation & analytics
│   ├── middleware/
│   │   ├── auth.js               # JWT verify + RBAC guards
│   │   ├── validators.js         # Input validation schemas
│   │   └── audit.js              # Audit log interceptor
│   ├── models/
│   │   └── database.js           # DB init, schema, seed data
│   ├── routes/
│   │   └── index.js              # All route definitions
│   └── utils/
│       ├── jwt.js                # Token generation & verification
│       └── response.js           # Standardized response helpers
├── tests/
│   └── api.test.js               # Integration test suite
├── data/
│   └── finance.db                # Auto-generated SQLite file
└── docs/
    └── API.md                    # This file
```

---

## Quick Start

```bash
# Install dependencies
npm install

# Start server (production)
npm start

# Start with auto-reload (development)
npm run dev

# Run integration tests (start server first)
npm start &
sleep 3
npm test
```

Server runs on `http://localhost:3000/api`

---

## Default Credentials (Seeded)

| Role | Email | Password |
|---|---|---|
| Admin | admin@finance.com | Admin@123 |
| Analyst | analyst@finance.com | Analyst@123 |
| Viewer | viewer@finance.com | Viewer@123 |

---

## Authentication

All protected endpoints require a Bearer token:

```
Authorization: Bearer <access_token>
```

Access tokens expire in **15 minutes**. Use refresh tokens to get new ones.

### Token Flow

```
1. POST /auth/login         → { accessToken, refreshToken }
2. Use accessToken in Authorization header
3. When expired: POST /auth/refresh  → new { accessToken, refreshToken }
4. POST /auth/logout        → invalidates refresh token
```

Refresh tokens are **rotated on every use** — reusing an old refresh token returns 401.

---

## Role-Based Access Control

| Permission | Viewer | Analyst | Admin |
|---|:---:|:---:|:---:|
| View dashboard summary | ✅ | ✅ | ✅ |
| View recent activity | ✅ | ✅ | ✅ |
| List & view records | ✅ | ✅ | ✅ |
| Category breakdown | ❌ | ✅ | ✅ |
| Monthly/weekly trends | ❌ | ✅ | ✅ |
| Top categories | ❌ | ✅ | ✅ |
| Cash flow forecast | ❌ | ✅ | ✅ |
| Create records | ❌ | ❌ | ✅ |
| Update records | ❌ | ❌ | ✅ |
| Delete/restore records | ❌ | ❌ | ✅ |
| List all users | ❌ | ❌ | ✅ |
| Update user roles/status | ❌ | ❌ | ✅ |
| Register new users | ❌ | ❌ | ✅ |

---

## API Reference

### Standard Response Envelope

**Success:**
```json
{
  "success": true,
  "message": "Description of result",
  "data": { ... },
  "timestamp": "2025-01-15T10:30:00.000Z"
}
```

**Error:**
```json
{
  "success": false,
  "message": "What went wrong",
  "errors": [ { "field": "email", "message": "Valid email required" } ],
  "timestamp": "2025-01-15T10:30:00.000Z"
}
```

**Paginated:**
```json
{
  "success": true,
  "data": [...],
  "pagination": {
    "total": 120,
    "page": 1,
    "limit": 20,
    "totalPages": 6,
    "hasNextPage": true,
    "hasPrevPage": false
  }
}
```

---

### Auth Endpoints

#### `POST /api/auth/login`
Authenticate and receive tokens.

**Request:**
```json
{ "email": "admin@finance.com", "password": "Admin@123" }
```

**Response `200`:**
```json
{
  "data": {
    "user": { "id": "uuid", "email": "...", "full_name": "...", "role": "admin" },
    "accessToken": "eyJ...",
    "refreshToken": "eyJ..."
  }
}
```

**Errors:** `401` bad credentials · `403` inactive account · `422` validation

---

#### `POST /api/auth/register` 🔒 Admin only
Create a new user account.

**Request:**
```json
{
  "email": "newuser@example.com",
  "password": "Secure@123",
  "full_name": "New User",
  "role": "viewer"
}
```

Password rules: min 8 chars, at least one uppercase letter, one number.

**Response `201`:** Created user object (no password hash).

---

#### `POST /api/auth/refresh`
Exchange a refresh token for new token pair.

**Request:**
```json
{ "refresh_token": "eyJ..." }
```

**Response `200`:** `{ accessToken, refreshToken }`

---

#### `POST /api/auth/logout` 🔒 Authenticated
Invalidate the current refresh token.

**Request:**
```json
{ "refresh_token": "eyJ..." }
```

---

#### `GET /api/auth/me` 🔒 Authenticated
Get the authenticated user's profile.

---

### User Endpoints

#### `GET /api/users` 🔒 Admin
List all users with pagination and filters.

**Query params:**
| Param | Type | Description |
|---|---|---|
| page | integer | Page number (default: 1) |
| limit | integer | Results per page (default: 20) |
| role | string | Filter: viewer / analyst / admin |
| status | string | Filter: active / inactive |
| search | string | Search by name or email |

---

#### `GET /api/users/:id` 🔒 Admin
Get a specific user by UUID.

---

#### `PATCH /api/users/:id` 🔒 Admin
Update user fields.

**Request (all fields optional):**
```json
{
  "full_name": "Updated Name",
  "role": "analyst",
  "status": "inactive"
}
```

Business rules enforced:
- Admins cannot demote themselves
- Admins cannot deactivate themselves

---

#### `PATCH /api/me/password` 🔒 Authenticated
Change own password.

**Request:**
```json
{
  "current_password": "OldPass@1",
  "new_password": "NewPass@2"
}
```

---

#### `GET /api/me/activity` 🔒 Authenticated
Get own audit activity log (last 50 entries).

#### `GET /api/users/:id/activity` 🔒 Admin
Get any user's audit activity log.

---

### Financial Records Endpoints

#### `GET /api/records` 🔒 Viewer+
List financial records with full filtering support.

**Query params:**
| Param | Type | Example | Description |
|---|---|---|---|
| page | integer | `1` | Page number |
| limit | integer | `20` | Max 100 per page |
| type | string | `income` | income or expense |
| category | string | `Salary` | Exact category match |
| start_date | ISO date | `2025-01-01` | Date range start |
| end_date | ISO date | `2025-12-31` | Date range end |
| min_amount | number | `100` | Minimum amount |
| max_amount | number | `5000` | Maximum amount |
| search | string | `salary` | Search in description/category |
| sort_by | string | `amount` | date, amount, category, type, created_at |
| sort_order | string | `desc` | asc or desc |

**Example:** `GET /api/records?type=expense&start_date=2025-01-01&sort_by=amount&sort_order=desc&limit=10`

---

#### `GET /api/records/:id` 🔒 Viewer+
Get a single record by UUID. Returns 404 if soft-deleted.

---

#### `POST /api/records` 🔒 Admin
Create a new financial record.

**Request:**
```json
{
  "amount": 5000.00,
  "type": "income",
  "category": "Salary",
  "date": "2025-01-15",
  "description": "Monthly salary",
  "tags": ["salary", "monthly"]
}
```

**Validation rules:**
- `amount`: positive float, required
- `type`: `income` or `expense`, required
- `category`: non-empty string, required
- `date`: ISO 8601 (YYYY-MM-DD), required
- `description`: max 500 chars, optional
- `tags`: array of strings, optional

---

#### `PATCH /api/records/:id` 🔒 Admin
Update any field of a record. All fields optional.

---

#### `DELETE /api/records/:id` 🔒 Admin
**Soft delete** — record is marked as deleted, not removed from DB. Disappears from all normal queries. Restorable.

---

#### `POST /api/records/:id/restore` 🔒 Admin
Restore a soft-deleted record.

---

#### `GET /api/records/categories` 🔒 Viewer+
Get all available income and expense categories.

```json
{
  "income": ["Salary", "Freelance", "Investment Returns", ...],
  "expense": ["Rent", "Utilities", "Groceries", ...]
}
```

---

### Dashboard Endpoints

#### `GET /api/dashboard/summary` 🔒 Viewer+
Top-level financial overview.

**Query params:** `start_date`, `end_date` (optional ISO dates)

**Response:**
```json
{
  "total_income": 48500.00,
  "total_expenses": 21300.00,
  "net_balance": 27200.00,
  "total_records": 120,
  "savings_rate": "56.08",
  "period": { "start_date": "2025-01-01", "end_date": "2025-12-31" }
}
```

---

#### `GET /api/dashboard/recent-activity` 🔒 Viewer+
Last N financial records ordered by creation time.

**Query params:** `limit` (1–50, default 10), `type` (income/expense)

---

#### `GET /api/dashboard/categories` 🔒 Analyst+
Breakdown of totals, counts, averages per category and type.

**Query params:** `type`, `start_date`, `end_date`

**Response:**
```json
[
  {
    "category": "Salary",
    "type": "income",
    "count": 12,
    "total": 60000.00,
    "average": 5000.00,
    "min_amount": 4800.00,
    "max_amount": 5500.00
  }
]
```

---

#### `GET /api/dashboard/top-categories` 🔒 Analyst+
Top N categories by total amount, with percentage of grand total.

**Query params:** `type` (default: expense), `limit` (default: 5), `start_date`, `end_date`

---

#### `GET /api/dashboard/trends/monthly` 🔒 Analyst+
Monthly income vs expense totals.

**Query params:** `months` (1–24, default 12)

**Response:**
```json
[
  {
    "month": "2025-01",
    "income": 6500.00,
    "expense": 2100.00,
    "net": 4400.00,
    "income_count": 3,
    "expense_count": 8
  }
]
```

---

#### `GET /api/dashboard/trends/weekly` 🔒 Analyst+
Weekly income vs expense totals.

**Query params:** `weeks` (1–52, default 8)

---

#### `GET /api/dashboard/forecast` 🔒 Analyst+
Simple cash flow forecast using 6-month moving average.

**Query params:** `months` (1–12, default 3)

**Response:**
```json
{
  "based_on_months": 6,
  "forecast": [
    {
      "month": "2026-02",
      "projected_income": 5416.67,
      "projected_expense": 1850.00,
      "projected_net": 3566.67,
      "is_forecast": true
    }
  ]
}
```

---

## HTTP Status Codes

| Code | Meaning |
|---|---|
| 200 | Success |
| 201 | Created |
| 400 | Bad request (e.g. nothing to update) |
| 401 | Unauthenticated (missing or expired token) |
| 403 | Forbidden (wrong role) |
| 404 | Resource not found |
| 409 | Conflict (e.g. duplicate email) |
| 422 | Validation error (with field-level detail) |
| 429 | Rate limited |
| 500 | Internal server error |

---

## Security Features

- **Helmet** — sets secure HTTP headers
- **Rate limiting** — 200 req/15min globally; 10 req/15min on login
- **JWT rotation** — refresh tokens are single-use; reuse returns 401
- **Timing-safe login** — bcrypt always runs even for unknown emails
- **Input validation** — all inputs validated with express-validator
- **Soft deletes** — records never hard-deleted; audit trail preserved
- **Audit log** — all mutating actions recorded with user, IP, timestamp
- **Admin self-protection** — admins cannot demote or deactivate themselves
- **Body size limit** — JSON body capped at 10kb

---

## Database Schema

```sql
users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT CHECK(role IN ('viewer','analyst','admin')),
  status TEXT CHECK(status IN ('active','inactive')),
  created_at, updated_at, last_login
)

financial_records (
  id TEXT PRIMARY KEY,
  amount REAL NOT NULL,
  type TEXT CHECK(type IN ('income','expense')),
  category TEXT NOT NULL,
  date TEXT NOT NULL,
  description TEXT,
  tags TEXT,           -- JSON array stored as string
  created_by TEXT,     -- FK → users.id
  is_deleted INTEGER,  -- soft delete flag
  deleted_at, deleted_by,
  created_at, updated_at
)

refresh_tokens (
  id, user_id, token, expires_at, created_at
)

audit_logs (
  id, user_id, action, resource, resource_id,
  details, ip_address, created_at
)
```

---

## Example cURL Flows

### 1. Login and Get Summary

```bash
# Login
TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@finance.com","password":"Admin@123"}' \
  | node -e "process.stdin.resume(); let d=''; process.stdin.on('data',c=>d+=c); process.stdin.on('end',()=>console.log(JSON.parse(d).data.accessToken))")

# Get dashboard summary
curl -s http://localhost:3000/api/dashboard/summary \
  -H "Authorization: Bearer $TOKEN" | node -m json.tool
```

### 2. Create a Record

```bash
curl -s -X POST http://localhost:3000/api/records \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 8500,
    "type": "income",
    "category": "Freelance",
    "date": "2025-03-01",
    "description": "Website project payment",
    "tags": ["freelance", "web"]
  }'
```

### 3. Filter Records

```bash
# Income records, sorted by amount descending, page 2
curl -s "http://localhost:3000/api/records?type=income&sort_by=amount&sort_order=desc&page=2&limit=10" \
  -H "Authorization: Bearer $TOKEN"

# Expenses in January 2025
curl -s "http://localhost:3000/api/records?type=expense&start_date=2025-01-01&end_date=2025-01-31" \
  -H "Authorization: Bearer $TOKEN"
```

### 4. Viewer Cannot Create Records

```bash
VIEWER_TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"viewer@finance.com","password":"Viewer@123"}' \
  | node -e "process.stdin.resume(); let d=''; process.stdin.on('data',c=>d+=c); process.stdin.on('end',()=>console.log(JSON.parse(d).data.accessToken))")

# Returns 403
curl -s -X POST http://localhost:3000/api/records \
  -H "Authorization: Bearer $VIEWER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"amount":100,"type":"income","category":"Test","date":"2025-01-01"}'
```

---

## Potential Enhancements

- **PostgreSQL/MySQL** migration using Knex.js query builder
- **Webhook notifications** on large transactions
- **CSV/Excel export** of filtered records
- **Budget tracking** — set limits per category and alert when exceeded
- **Multi-tenancy** — organization-level data isolation
- **OpenAPI/Swagger** spec auto-generated from routes
- **Redis** for refresh token storage and rate limit counters
- **Email verification** on user registration

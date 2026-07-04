<div align="center">

# 🌍 Welfare Ops API

**Production-grade multi-tenant backend platform for non-profit welfare organizations**

[![Node.js](https://img.shields.io/badge/Node.js-20-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org)
[![Express](https://img.shields.io/badge/Express-4.x-000000?style=flat-square&logo=express&logoColor=white)](https://expressjs.com)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16_+_PostGIS-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://postgresql.org)
[![Redis](https://img.shields.io/badge/Redis-7-DC382D?style=flat-square&logo=redis&logoColor=white)](https://redis.io)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)](https://docker.com)
[![Swagger](https://img.shields.io/badge/Swagger-OAS_3.0-85EA2D?style=flat-square&logo=swagger&logoColor=black)](http://localhost:3001/api/docs)

*JWT Auth · RBAC · Multi-Tenancy · Geospatial Dispatch · Redis Caching · Audit Logs*

</div>

---

## 📌 What Is This?

Welfare Ops API is a **Dockerized REST API backend** built for NGOs and non-profit organizations to manage welfare cases, coordinate volunteers, and dispatch field workers — all with strict per-organization data isolation.

Built to demonstrate real-world backend engineering: not just CRUD, but **architecture that scales**.

---

## ✨ Feature Highlights

| Category | Feature |
|---|---|
| 🔐 **Auth** | JWT access tokens (15m) + refresh token rotation, bcrypt hashing |
| 🏢 **Multi-Tenancy** | Every resource is `organization_id`-scoped — zero data leakage between tenants |
| 👮 **RBAC** | 4 roles: `superadmin` `admin` `dispatcher` `volunteer` — enforced at route level |
| 🌍 **Geospatial** | PostGIS `ST_DWithin` — find nearest available volunteers within N km |
| ⚡ **Redis Cache** | Volunteer lists + dashboard stats cached with smart write-through invalidation |
| 📋 **Case Management** | Paginated CRUD, priority levels, volunteer assignment, status tracking |
| 📜 **Audit Trail** | Every write action logged with user ID, IP address, resource, and timestamp |
| 📚 **Swagger UI** | Custom dark-themed interactive API docs at `/api/docs` |
| 🐳 **Docker** | Single `docker-compose up` starts Postgres + PostGIS + Redis + API |
| 🛡️ **Security** | Helmet, CORS, per-route rate limiting, express-validator on all inputs |

---

## 🏗️ Architecture

```
Client (Postman / Thunder Client / Frontend App)
               │
               ▼
     ┌─────────────────────┐
     │    Express API       │
     │  Helmet · CORS       │
     │  Rate Limiter        │
     │  JWT Middleware      │
     │  RBAC + TenantGuard  │
     │  Routes → Controllers│
     └────────┬────────────┘
              │
       ┌──────┴──────┐
       ▼              ▼
  PostgreSQL       Redis 7
  + PostGIS        (LRU Cache)
  (Primary DB)     30–60s TTL
```

---

## 🚀 Quick Start

### Prerequisites
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) installed and running
- That's it.

### 1 — Clone & configure

```bash
git clone https://github.com/YOUR_USERNAME/welfare-ops-api.git
cd welfare-ops-api

# Windows
copy .env.example .env

# Mac / Linux
cp .env.example .env
```

### 2 — Start everything

```bash
docker-compose up --build
```

> Postgres, Redis, and the API all start automatically. Wait for:
> `welfare_postgres Healthy` and `welfare_redis Healthy`

### 3 — Seed the database

```bash
docker exec -it welfare_api node src/scripts/migrate.js
docker exec -it welfare_api node src/scripts/seed.js
```

### 4 — Open Swagger docs

```
http://localhost:3001/api/docs
```

Login with `admin@demongo.org` / `Admin@1234` → click **Authorize** → explore every endpoint.

---

## 📁 Project Structure

```
welfare-ops-api/
├── src/
│   ├── config/
│   │   ├── database.js        # PostgreSQL connection pool
│   │   ├── redis.js           # Redis client + JSON helpers
│   │   └── swagger.js         # Swagger JSDoc config
│   ├── controllers/
│   │   ├── authController.js        # register, login, refresh, logout, me
│   │   ├── caseController.js        # CRUD + assign + paginate
│   │   ├── organizationController.js # create, stats (cached)
│   │   └── volunteerController.js   # CRUD + location + nearest (geospatial)
│   ├── middleware/
│   │   ├── auth.js            # JWT verify · authorize() · tenantGuard()
│   │   ├── auditLog.js        # Writes audit_logs on successful mutations
│   │   ├── errorHandler.js    # Global error + Postgres error mapping
│   │   └── validate.js        # express-validator result handler
│   ├── migrations/
│   │   └── 001_init.sql       # Full schema: orgs, users, volunteers, cases, audit_logs
│   ├── routes/
│   │   ├── auth.js            # POST /auth/register|login|refresh|logout  GET /auth/me
│   │   ├── cases.js           # Full case lifecycle endpoints
│   │   ├── organizations.js   # Org CRUD + dashboard stats
│   │   └── volunteers.js      # Volunteer CRUD + /nearest geospatial
│   ├── scripts/
│   │   ├── migrate.js         # Runs all SQL migration files in order
│   │   └── seed.js            # Seeds demo org + admin/dispatcher/volunteer users
│   ├── services/
│   │   └── authService.js     # Token generation, refresh rotation, bcrypt
│   ├── utils/
│   │   ├── logger.js          # Winston → file + console
│   │   └── response.js        # Consistent JSON response helpers
│   ├── app.js                 # Express setup, middleware chain, Swagger
│   └── server.js              # Entry point + graceful shutdown
├── logs/                      # Winston log output (gitignored)
├── .env.example
├── docker-compose.yml
├── Dockerfile
└── package.json
```

---

## 📡 API Reference

### 🔐 Auth — `/api/v1/auth`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/register` | Public | Register user under an organization |
| `POST` | `/login` | Public | Returns `access_token` + `refresh_token` |
| `POST` | `/refresh` | Public | Rotate refresh token, get new pair |
| `POST` | `/logout` | Bearer | Revoke refresh token |
| `GET` | `/me` | Bearer | Current user profile |

### 🏢 Organizations — `/api/v1/organizations`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/` | Public | Create a new organization (onboarding) |
| `GET` | `/` | Superadmin | List all organizations |
| `GET` | `/:id` | Bearer | Get organization details |
| `GET` | `/:id/stats` | Bearer | Dashboard stats — cached 60s in Redis |

### 👤 Volunteers — `/api/v1/volunteers`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/` | Admin/Dispatcher | Create volunteer profile |
| `GET` | `/` | Bearer | List org volunteers (cached 30s) |
| `GET` | `/nearest` | Admin/Dispatcher | 🌍 Geospatial search by lat/lng/radius |
| `GET` | `/:id` | Bearer | Get volunteer details |
| `PATCH` | `/:id/availability` | Bearer | Toggle available/unavailable |
| `PATCH` | `/:id/location` | Bearer | Update live GPS coordinates |

### 📋 Cases — `/api/v1/cases`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/` | Bearer | Create welfare case |
| `GET` | `/` | Bearer | List cases (paginated, filterable) |
| `GET` | `/:id` | Bearer | Get case details |
| `PATCH` | `/:id` | Admin/Dispatcher | Update case fields or status |
| `POST` | `/:id/assign` | Admin/Dispatcher | Assign volunteer to case |
| `DELETE` | `/:id` | Admin | Close case |

---

## 🌍 Geospatial Dispatch

```bash
GET /api/v1/volunteers/nearest?lat=23.2599&lng=77.4126&radius_km=10
```

Returns all available volunteers within 10 km, sorted by actual distance:

```json
{
  "volunteers": [
    {
      "id": "...",
      "name": "Volunteer One",
      "skills": ["medical", "transport"],
      "distance_meters": 1243.7,
      "distance_km": "1.24"
    }
  ],
  "search": { "lat": "23.2599", "lng": "77.4126", "radius_km": "10" }
}
```

Powered by **PostGIS `ST_DWithin`** on a `GEOGRAPHY(POINT, 4326)` column with a GIST index.

---

## 👥 Roles & Permissions

| Action | superadmin | admin | dispatcher | volunteer |
|---|:---:|:---:|:---:|:---:|
| List all organizations | ✅ | ❌ | ❌ | ❌ |
| Create volunteers | ✅ | ✅ | ✅ | ❌ |
| Create / view cases | ✅ | ✅ | ✅ | ✅ |
| Assign cases | ✅ | ✅ | ✅ | ❌ |
| Update / close cases | ✅ | ✅ | ✅ | ❌ |
| Geospatial search | ✅ | ✅ | ✅ | ❌ |
| Access other orgs' data | ✅ | ❌ | ❌ | ❌ |

---

## 🔒 Security Design

- **Passwords** hashed with bcrypt (12 rounds, ~300ms deliberate delay)
- **Access tokens** expire in 15 minutes; **refresh tokens** rotated on every use (stored as SHA-256 hash)
- **Auth rate limiting**: max 10 attempts per 15 minutes per IP
- **Tenant isolation**: `tenantGuard()` middleware blocks cross-org data access at the route level
- **Input validation**: every endpoint uses `express-validator` — no raw user input reaches the DB
- **Helmet**: sets 15 HTTP security headers automatically
- **Audit log**: every successful mutation recorded with user, IP, action, and resource ID

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js 20 |
| Framework | Express.js 4 |
| Database | PostgreSQL 16 + PostGIS 3.4 |
| Cache | Redis 7 (ioredis) |
| Auth | jsonwebtoken + bcryptjs |
| Validation | express-validator |
| Logging | Winston |
| API Docs | swagger-jsdoc + swagger-ui-express |
| Containers | Docker + Docker Compose |

---

## 📝 Sample: Login Flow

```bash
# 1. Login
curl -X POST http://localhost:3001/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "admin@demongo.org", "password": "Admin@1234"}'

# 2. Use the token
curl http://localhost:3001/api/v1/auth/me \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

---

## 📜 Commit History Style

```
feat: add JWT authentication with refresh token rotation
feat: implement RBAC middleware with 4-tier role system
feat: add PostGIS geospatial volunteer dispatch
feat: implement Redis caching with smart invalidation
feat: add multi-tenant isolation via tenantGuard middleware
feat: add audit log middleware for write operations
feat: add Swagger UI with custom dark theme
chore: add Docker Compose with health checks
```

---

<div align="center">

**Built to showcase real backend engineering — not just endpoints, but architecture.**

*Multi-tenancy · RBAC · Geospatial APIs · Token rotation · Redis caching · Audit trails*

</div>

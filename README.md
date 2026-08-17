# Welfare Ops API

A production-oriented REST API for managing welfare operations across multiple organizations, with secure authentication, role-based access control, volunteer coordination, case management, and geospatial dispatch.

## Overview

Welfare Ops API is a Dockerized backend built with Node.js and Express. It provides a secure multi-tenant architecture where welfare organizations can manage volunteers, cases, users, and operational data while maintaining strict organization-level data isolation.

The API also includes Redis caching, PostGIS-based geospatial queries, audit logging, request validation, rate limiting, and interactive Swagger documentation.

## Features

- JWT authentication with access and refresh tokens
- Refresh token rotation and secure password hashing
- Role-based access control
- Multi-tenant organization-level data isolation
- Welfare case creation and management
- Volunteer management and assignment
- Geospatial search for nearby available volunteers
- PostgreSQL with PostGIS for location-based queries
- Redis caching for frequently accessed data
- Audit logging for write operations
- Request validation and centralized error handling
- API rate limiting and security headers
- Swagger/OpenAPI documentation
- Docker-based development and deployment

## Roles

The API supports four roles:

- `superadmin`
- `admin`
- `dispatcher`
- `volunteer`

Permissions are enforced through route-level authorization and tenant isolation middleware.

## Tech Stack

- **Runtime:** Node.js 20
- **Framework:** Express.js 4
- **Database:** PostgreSQL 16
- **Geospatial:** PostGIS 3.4
- **Cache:** Redis 7
- **Authentication:** JWT, bcryptjs
- **Validation:** express-validator
- **Logging:** Winston
- **API Documentation:** Swagger JSDoc, Swagger UI
- **Security:** Helmet, CORS, express-rate-limit
- **Containerization:** Docker, Docker Compose
- **Testing:** Jest, Supertest

## Architecture

```text
Client
  |
  v
Express REST API
  |
  +-- Authentication
  +-- RBAC
  +-- Tenant Isolation
  +-- Validation
  +-- Rate Limiting
  +-- Audit Logging
  |
  +------------------+
  |                  |
  v                  v
PostgreSQL         Redis
+ PostGIS          Cache
```

## API Modules

### Authentication

```text
POST /api/v1/auth/register
POST /api/v1/auth/login
POST /api/v1/auth/refresh
POST /api/v1/auth/logout
GET  /api/v1/auth/me
```

### Organizations

```text
POST /api/v1/organizations
GET  /api/v1/organizations
GET  /api/v1/organizations/:id
GET  /api/v1/organizations/:id/stats
```

### Volunteers

```text
POST  /api/v1/volunteers
GET   /api/v1/volunteers
GET   /api/v1/volunteers/nearest
GET   /api/v1/volunteers/:id
PATCH /api/v1/volunteers/:id/availability
PATCH /api/v1/volunteers/:id/location
```

### Welfare Cases

```text
POST   /api/v1/cases
GET    /api/v1/cases
GET    /api/v1/cases/:id
PATCH  /api/v1/cases/:id
POST   /api/v1/cases/:id/assign
DELETE /api/v1/cases/:id
```

## Geospatial Dispatch

The API uses PostGIS to locate available volunteers within a specified radius.

Example:

```text
GET /api/v1/volunteers/nearest?lat=23.2599&lng=77.4126&radius_km=10
```

The query uses `ST_DWithin` with a geographic point and returns volunteers ordered by distance.

## Project Structure

```text
welfare-api/
├── src/
│   ├── config/
│   │   ├── database.js
│   │   ├── redis.js
│   │   └── swagger.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── caseController.js
│   │   ├── organizationController.js
│   │   └── volunteerController.js
│   ├── middleware/
│   │   ├── auth.js
│   │   ├── auditLog.js
│   │   ├── errorHandler.js
│   │   └── validate.js
│   ├── migrations/
│   │   └── 001_init.sql
│   ├── routes/
│   │   ├── auth.js
│   │   ├── cases.js
│   │   ├── organizations.js
│   │   └── volunteers.js
│   ├── scripts/
│   │   ├── migrate.js
│   │   └── seed.js
│   ├── services/
│   │   └── authService.js
│   ├── utils/
│   │   ├── logger.js
│   │   └── response.js
│   ├── app.js
│   └── server.js
├── .env.example
├── Dockerfile
├── docker-compose.yml
└── package.json
```

## Running Locally

### Prerequisites

- Docker Desktop
- Docker Compose

### Clone the Repository

```bash
git clone https://github.com/nutan654/welfare-api.git
cd welfare-api
```

### Configure Environment

```bash
cp .env.example .env
```

On Windows:

```powershell
copy .env.example .env
```

Update the environment variables as required.

### Start the Application

```bash
docker compose up --build
```

This starts the API together with PostgreSQL/PostGIS and Redis.

### Run Database Migration

```bash
docker exec -it welfare_api node src/scripts/migrate.js
```

### Seed Demo Data

```bash
docker exec -it welfare_api node src/scripts/seed.js
```

## API Documentation

Swagger UI is available at:

```text
http://localhost:3001/api/docs
```

The Swagger interface provides interactive documentation and testing for the available API endpoints.

## Development

Install dependencies:

```bash
npm install
```

Run the development server:

```bash
npm run dev
```

Run tests:

```bash
npm test
```

Run linting:

```bash
npm run lint
```

## Security

The API implements:

- JWT-based authentication
- Refresh token rotation
- bcrypt password hashing
- Role-based authorization
- Organization-level tenant isolation
- Input validation
- Rate limiting
- Helmet security headers
- CORS configuration
- Audit logging
- Centralized error handling

## License

This project is intended for educational and development purposes.

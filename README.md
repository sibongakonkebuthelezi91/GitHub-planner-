# Planner

Full-stack dark-mode developer dashboard for an AI-powered GitHub project-tracking, RAG docs, and sprint-planning agent.

## Project Structure

- `backend/` — Node.js (22 LTS+), Express 5, TypeScript, `cors`, `helmet`, `dotenv`
- `client/` — React, TypeScript, Vite, Tailwind CSS v4, `lucide-react`, `recharts`

## Running Locally

### 1. Backend API (`http://localhost:4000`)

```bash
cd backend
cp .env.example .env   # optional — .env is pre-created for local dev
npm install
npm run dev
```

Health check: `GET http://localhost:4000/healthz`

### 2. Frontend Client (`http://localhost:5173`)

In a second terminal:

```bash
cd client
npm install
npm run dev
```

Vite proxies `/api` and `/healthz` requests to `http://localhost:4000`.

## Building for Production

```bash
cd backend && npm run build
cd client && npm run build
```

## API Endpoints

- `GET /healthz`
- `GET /api/dashboard`
- `GET /api/sprints`
- `GET /api/repositories`, `POST /api/repositories`, `POST /api/repositories/sync`
- `GET /api/rag`, `POST /api/rag/reindex`, `POST /api/rag/sources/:id/reconnect`
- `GET /api/webhooks?filter=all|delivered|failed`, `POST /api/webhooks`, `PATCH /api/webhooks/:id`, `DELETE /api/webhooks/:id`, `PATCH /api/webhooks/rules/:id`
- `GET /api/settings`, `PATCH /api/settings/integrations/:id`, `PATCH /api/settings/notifications`, `POST /api/settings/env`, `DELETE /api/settings/env/:id`

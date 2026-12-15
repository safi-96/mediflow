# MediFlow – Healthcare Management Platform (demo)

Synthetic-data-only demo of a healthcare platform: patient management, appointments, clinical records, AI-assisted documentation, simulated payer eligibility, and audit/security. See [CLAUDE.md](CLAUDE.md) for the product rules and architecture.

## Structure
- `frontend/` – Next.js (App Router) + TypeScript + Tailwind + shadcn/ui
- `backend/` – FastAPI + PostgreSQL (placeholder; built in Phase 3)

## Run the frontend
```bash
cd frontend
npm install
npm run dev      # http://localhost:3000
npm run build    # production build check
```
Env: copy `frontend/.env.example` to `frontend/.env.local` (already done locally). `NEXT_PUBLIC_API_MODE=mock` uses the in-browser mock data layer.

## Env files
Root `.env.example` holds backend variables (PostgreSQL, JWT, LLM). Copy to `.env`. No real secrets are needed; `ANTHROPIC_API_KEY` stays blank to use the mock AI.

> Demo – synthetic data only. Never use real patient information.

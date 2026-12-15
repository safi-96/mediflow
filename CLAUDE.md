# MediFlow – Project Memory

Source spec: `Safi-PrimeTk Healthcare App.pdf` (PTK-02, local only, git-ignored; read with `pdftotext -layout`).

## Vision
MediFlow is a healthcare management platform demo connecting patients, providers, administrative staff and clinical workflows: patient management, provider workflows, medical records, appointment scheduling, document processing and AI-assisted clinical administration. It addresses fragmented records, manual scheduling, disconnected systems and repetitive documentation.

## Roles
- **Patient** – manages profile, books/views appointments, uploads documents, completes intake forms.
- **Provider** – reviews patient info, manages appointments, documents encounters, reviews AI summaries.
- **Receptionist** – registers patients, schedules appointments, updates demographics.
- **Administrator** – manages users, configures providers, manages permissions, reviews audit records.

## Modules
1. Patient management (registration, demographics, contact, search, document uploads, status)
2. Appointments (availability, booking, reschedule, cancel, status, calendar, notifications)
3. Clinical records (encounters, history, notes, diagnoses, medications, allergies, vitals)
4. AI documentation (extract from documents, summarize, draft structured notes, flag missing info, cite sources, provider approval)
5. Insurance / eligibility (policy capture, simulated eligibility, payer adapter, coverage status, verification history)
6. Audit & security (RBAC, access history, modification history, activity logs, restricted record access)

## Primary demo workflow
Patient registers -> demographics -> books appointment -> intake form -> uploads document -> AI extracts + summarizes -> provider opens profile, reviews AI summary, edits and approves note -> encounter + audit events recorded.

## Data model (16 entities)
users, patients, providers, facilities, appointments, patient_documents, encounters, clinical_notes, diagnoses, medications, allergies, vitals, insurance_policies, eligibility_checks, audit_logs, notifications. Keep FHIR-friendly shapes; consider FHIR read endpoints for interoperability.

## Architecture & stack
- Frontend: Next.js (App Router) + TypeScript + Tailwind + shadcn/ui + TanStack Query + React Hook Form + Zod (`/frontend`)
- Backend (Phase 3): FastAPI + SQLAlchemy + PostgreSQL (Docker, psycopg) + JWT (`/backend`)
- AI: Anthropic API with deterministic mock fallback when no key is set
- Storage: local `uploads/` behind an abstraction (S3/MinIO later)
- Strategy: frontend-first with a swappable data layer (`NEXT_PUBLIC_API_MODE=mock|http`); minimal backend. Optional Flutter app is out of scope.

## Hard rules
- Synthetic data only, never real PHI. Show a "Demo – synthetic data" badge in the UI.
- AI output is always a DRAFT and must never be treated as an approved clinical record without explicit provider approval.
- Payer eligibility is simulated.
- Sensitive actions must create audit events.
- Database is PostgreSQL only (no SQLite anywhere, including tests and seed scripts).
- Env files: Claude may create/edit `.env`, `.env.local`, `.env.example` and add any variables needed. No real secrets/API keys exist; use fake placeholders, leave `ANTHROPIC_API_KEY` blank (mock AI). Keep `.env` out of git and `.env.example` in sync. Never stop to ask for a missing key.
- Git: Claude may run git commands (init, status, diff, log, add, ...) but must NEVER run `git commit` (including `--amend`) or push. The user commits. End every task with a ready commit message (conventional-commit style) in a code block.
- `Safi-PrimeTk Healthcare App.pdf` stays git-ignored.

## UI/UX standard (applies to EVERY screen, every prompt, without being asked)
The product must look and feel like a premium, futuristic SaaS built by an experienced design team, never a plain demo or generic template.
- **Look:** midnight-navy + teal/cyan/indigo palette, tasteful gradients, subtle glassmorphism (blur, hairline borders, soft glow), strong type hierarchy (Sora headings + Geist body), generous spacing, consistent radius/shadows.
- **Motion:** meaningful micro-interactions only: hover lift/spotlight on cards, button press + shine, staggered fade-up on page load, count-up numbers, smooth step/tab transitions, skeleton shimmer. Always honour `prefers-reduced-motion`.
- **UX:** intuitive, fast, forgiving. Every screen needs loading, empty and error states that look designed, friendly validation messages, clear primary action, keyboard + screen-reader support, WCAG AA contrast.
- **Responsive:** must work cleanly at 375px, tablet and desktop (no horizontal overflow).
- **Reuse the design system** in `frontend/src/app/globals.css` and `frontend/src/components/ui-extras/` (Spotlight, Reveal, CountUp, Aurora, GlassPanel, Ecg...) instead of ad-hoc styling. New screens must match it.
- Aesthetics never override usability: no clutter, no motion that blocks the task.

## Notes
- Next.js here is a newer version than training data: check `frontend/node_modules/next/dist/docs/` before using unfamiliar APIs (see `frontend/AGENTS.md`).

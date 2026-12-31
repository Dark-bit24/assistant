# Project memory

## Product intent & audience

- LifeOS-style AI personal life management assistant: unify tasks, calendar events, workouts, study plans, habits, and meals with an integrated AI assistant.
- Audience: individuals wanting one organized personal-life hub; delivered as an installable PWA for desktop (Windows) and mobile (Android).
- Value placed on honesty in UX — features not yet built are shown as explicit "coming in Phase 2+" placeholders, not fake functionality.

## Brand personality & voice

- Professional, calm, trustworthy; honest and transparent about what notifications/features can do (e.g., explains OS controls system notification sounds; app tone plays for in-app notifications only).
- Encouraging but not overpromising.

## Visual design & UX direction

- Clean white/light-gray aesthetic, rounded cards, professional blue accent color.
- Responsive shell: collapsible sidebar on desktop, slide-out drawer on mobile.
- Onboarding (post-signup, 4 steps): display name → time zone + daily schedule preference → notification tone selection → browser notification permission (requested only at that step, never on page load).
- Notification tone picker: 5 named tones (Gentle Bell, Soft Chime, Digital Pulse, Classic Alert, Morning Reminder), each with play-preview, description, and selection indicator. Tones are original melodies generated on-device (no licensing/external dependencies).
- Settings sections: Notifications (tone, sound toggle, permission status, test notification, default reminder time) and Profile (name, time zone).
- Dashboard content modules (tasks, events, habits, workouts, study, AI assistant) currently placeholders pending Phase 2+.
- Patterns to keep: permission requests only in explicit user context; clear copy about platform limitations.

## Decisions, constraints & rationale

- Stack: Vue 3 frontend (PWA with service worker + offline app shell) and Python FastAPI backend in a separate `backend/` folder.
- Backend architecture: layered structure, JWT auth, bcrypt password hashing, server-side tone validation, environment-based config, MariaDB as the target database; Alembic migrations (initial migration created).
- Shared model base (`base_class.py`) holds GUID type and `TimestampMixin` to avoid circular imports; Pydantic schemas use camelCase aliases mapped to snake_case model attributes (frontend contract).
- Profile update endpoint accepts JSON body.
- 11 backend tests passing; frontend build verified. README documents full local setup for continuing in Cursor/Google Antigravity.
- No external sound services — tones generated on-device.

## Open questions & assumptions

- MariaDB must be set up locally by the user before Phase 2; backend config assumed to read credentials from environment (never hardcode secrets).
- Phase 2 scope assumed next: task and event management (real CRUD + dashboard modules).
- Real reminder scheduling and AI assistant deferred beyond Phase 2 — scheduling approach (server vs. client) undecided.
- Whether meals module design follows same patterns as other modules is unconfirmed.
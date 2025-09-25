# Skylark Labs - Real-Time Multi-Camera Face Detection Dashboard

This monorepo contains a minimal but runnable implementation of the assignment:

- `frontend` — React (TypeScript, Vite, MUI) dashboard with login, camera grid, WebRTC player placeholder, and WebSocket alerts wiring.
- `backend` — Hono (TypeScript) API with JWT auth, Prisma (Postgres), WebSocket for live alerts.
- `worker` — Go service that stubs RTSP ingest and face detection loop; posts alerts to backend; designed to later integrate FFmpeg/OpenCV/go-face and MediaMTX.
- `docker-compose.yml` — Orchestrates Postgres, backend, frontend, worker, and MediaMTX.

## Quick start

1) Create a `.env` in `backend` based on `.env.example`.

2) Build and run the stack:

```bash
docker compose up --build
```

This will:
- Start Postgres with a persistent volume
- Run backend and apply Prisma migration on startup
- Serve the frontend at http://localhost:5173
- Start MediaMTX at http://localhost:8889 (web UI) and WebRTC endpoints
- Start the Go worker (stubbed processing)

3) Login

Use the default seeded user: `admin@example.com` / `password123` (configured in backend seed).

## Services

- Backend API: http://localhost:8787
- Frontend: http://localhost:5173
- MediaMTX: http://localhost:8889
- Postgres: localhost:5432

## Dev notes

- Prisma schema defines `User`, `Camera`, and `Alert` with basic relations.
- WebSocket endpoint: `ws://localhost:8787/ws` broadcasts alerts per camera.
- Worker currently simulates camera processing and periodically emits alerts. Replace stubs with FFmpeg/GStreamer/OpenCV/go-face.

## Testing

Minimal example tests can be added under `backend/tests` and `frontend/src/__tests__` (Jest + Vitest). Not included in this first pass.

## Known limitations

- WebRTC playback is wired to MediaMTX but player uses a placeholder until worker publishes processed streams.
- Face detection is mocked; replace with go-face/OpenCV.
- Security hardening (password hashing, refresh tokens, CORS rules) is minimal for demo.



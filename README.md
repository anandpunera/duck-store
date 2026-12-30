# Duck Store

A warehouse application for rubber ducks and an order-pricing API.

## Run it

You need Node.js 22.12 or newer (an LTS release: 22 or 24) and Docker.

```bash
docker compose up -d --wait   # MySQL 8.4 on port 3307
npm install
npm run dev                   # API on :3000
```

To use a MySQL server (8.0.19 or newer) you already have instead of Docker, run
[`db/init.sql`](db/init.sql) on it as an administrator, then copy `backend/.env.example` to
`backend/.env` and set `DB_HOST` and `DB_PORT`.

## Test it

```bash
npm test                # needs the database; uses duck_store_test, never duck_store
npm run typecheck
npm run format:check
```

Backend tests run the real app against real MySQL, because the rules that matter most depend on
database behaviour that a mock would hide.

## API

| Method and path   | Body | Success                         |
| ----------------- | ---- | ------------------------------- |
| `GET /api/health` | none | `200` when the database answers |

Errors look like `{ "error": { "code", "message", "details" } }`: `400` for an invalid request,
`404` for something that does not exist, and `503` when the
database is unreachable.

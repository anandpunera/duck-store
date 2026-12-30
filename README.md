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

| Method and path         | Body                                          | Success                               |
| ----------------------- | --------------------------------------------- | ------------------------------------- |
| `GET /api/health`       | none                                          | `200` when the database answers       |
| `GET /api/ducks`        | none; `?order=asc` or `desc` (default)        | `200` active ducks sorted by quantity |
| `POST /api/ducks`       | `color`, `size`, `price`, `quantity`          | `201` created, or `200` merged        |
| `PATCH /api/ducks/:id`  | `price` and/or `quantity`, optional `version` | `200` the updated duck                |
| `DELETE /api/ducks/:id` | none                                          | `204`                                 |

```bash
curl -X POST localhost:3000/api/ducks -H 'Content-Type: application/json' \
  -d '{"color":"Red","size":"Large","price":19.99,"quantity":50}'
```

Errors look like `{ "error": { "code", "message", "details" } }`: `400` for an invalid request,
`404` for something that does not exist, `409` for a conflict with current data, and `503` when the
database is unreachable or the record is locked by someone else for more than 3 seconds.

## Structure

```
shared/catalog.ts        colors, sizes and limits
backend/src/warehouse/   routes → service → repository (the only place with duck SQL)
backend/src/shared/      database, errors
```

## Decisions

### Warehouse

- **The merge rule is enforced by the database.** A unique index covers color, size, price and
  "active", and adding is a single `INSERT … ON DUPLICATE KEY UPDATE`. This holds for any number of
  simultaneous requests or API processes. Transactions chosen as deadlock victims are retried.
  One visible side effect: MySQL uses up an id on every merge, so ids are stable but have gaps.
- **Adding is not idempotent.** Sending the same add twice adds the quantity twice, because that is
  what merging means. A client that times out should check the listing before it tries again.
- **Quantity** must be at least 1 when adding.
- **Price** is `DECIMAL(10,2)` rather than a floating-point `Double`, because binary floats cannot
  hold most cent values. It is a plain number in JSON. More than two decimals is an error.
- **Sorting** is highest quantity first by default.
- **An edit cannot create a duplicate.** Changing a price to one another active duck of the same
  color and size already has returns `409`. The exercise defines merging for adding only, and
  silently combining two records from an edit form would surprise the user.
- **Edits detect stale data.** Each duck has a `version`. A client that sends the one it loaded gets
  `409` if the duck has changed since, so an edit cannot erase stock added in the meantime. Clients
  may leave `version` out, and then the last write wins.
- **Stock can be edited to 0**, which means out of stock.
- **Deleted ducks do not take part in merging.** Adding the same duck again creates a new record.
- **MySQL strict mode is set by the API on every connection.** On a lenient server, a merge above
  the column limit would silently lose units; here it is always a `409`.

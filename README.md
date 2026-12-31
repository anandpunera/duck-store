# Duck Store

A warehouse application for rubber ducks (React UI and REST API) and an order-pricing API.

Stack: TypeScript, React (Vite), Express 5, MySQL 8.

## Run it

You need Node.js 22.12 or newer (an LTS release: 22 or 24) and Docker.

```bash
docker compose up -d --wait   # MySQL 8.4 on port 3307
npm install
npm run dev                   # API on :3000, UI on :5173
```

Open <http://localhost:5173>. The API creates its table at startup.

To use a MySQL server (8.0.19 or newer) you already have instead of Docker, run
[`db/init.sql`](db/init.sql) on it as an administrator, then copy `backend/.env.example` to
`backend/.env` and set `DB_HOST` and `DB_PORT`.

## Test it

```bash
npm test                    # everything
npm run test:unit           # rules and UI; no database needed
npm run test:integration    # the API against MySQL; uses duck_store_test, never duck_store
npm run typecheck
npm run format:check
```

Unit tests cover the pure rules (packaging, pricing, validation), the retry logic and the UI.
Integration tests run the real app against real MySQL, because merging, stale edits and locking
depend on database behaviour that a mock would hide.
[CI](.github/workflows/ci.yml) runs the same commands on every push to `main` and on pull requests.

## API

| Method and path         | Body                                                   | Success                               |
| ----------------------- | ------------------------------------------------------ | ------------------------------------- |
| `GET /api/health`       | none                                                   | `200` when the database answers       |
| `GET /api/ducks`        | none; `?order=asc` or `desc` (default)                 | `200` active ducks sorted by quantity |
| `POST /api/ducks`       | `color`, `size`, `price`, `quantity`                   | `201` created, or `200` merged        |
| `PATCH /api/ducks/:id`  | `price` and/or `quantity`, optional `version`          | `200` the updated duck                |
| `DELETE /api/ducks/:id` | none                                                   | `204`                                 |
| `POST /api/orders`      | `color`, `size`, `quantity`, `country`, `shippingMode` | `200` packaging, breakdown and total  |

```bash
curl -X POST localhost:3000/api/ducks -H 'Content-Type: application/json' \
  -d '{"color":"Red","size":"Large","price":19.99,"quantity":50}'

curl -X POST localhost:3000/api/orders -H 'Content-Type: application/json' \
  -d '{"color":"Red","size":"Large","quantity":10,"country":"USA","shippingMode":"Sea"}'
```

The second call returns:

```json
{
  "packageType": "Wood",
  "protectionTypes": ["MoistureAbsorbingBeads", "BubbleWrapBags"],
  "unitPrice": 19.99,
  "quantity": 10,
  "totalCost": 199.9,
  "breakdown": [
    {
      "code": "WOOD_PACKAGE",
      "description": "5% increment for wood package",
      "type": "increment",
      "amount": 10
    },
    {
      "code": "DESTINATION",
      "description": "18% increment for destination USA",
      "type": "increment",
      "amount": 35.98
    },
    {
      "code": "SEA_SHIPPING",
      "description": "Flat charge for sea shipment",
      "type": "increment",
      "amount": 400
    }
  ],
  "total": 645.88
}
```

Errors look like `{ "error": { "code", "message", "details" } }`: `400` for an invalid request,
`404` for something that does not exist, `409` for a conflict with current data, and `503` when the
database is unreachable or too busy: a record stays locked, or every connection stays taken, for
more than 3 seconds, or the database goes silent for 5.

## Structure

```
shared/catalog.ts        colors, sizes and limits, used by the API and the UI
backend/src/warehouse/   routes → service → repository (the only place with duck SQL)
backend/src/store/       packaging.ts and pricing.ts are pure functions; orderService.ts joins them
backend/src/shared/      database, errors, money
frontend/src/            one page, one form for add and edit, one dialog for form and delete prompt
```

The store depends on the warehouse through one method, `DuckCatalog.findByVariant`.

**Packaging** uses the Strategy pattern: one protection strategy per shipping mode. **Pricing** is
a list of independent rules, each returning the adjustments it contributes; the breakdown is their
output and the total is its sum, so the two cannot disagree. A new kind of charge is a new rule in
that list. A new country is one line of data.

## Decisions

### Warehouse

- **The merge rule is enforced by the database.** A unique index covers color, size, price and
  "active", and adding is a single `INSERT … ON DUPLICATE KEY UPDATE`. This holds for any number of
  simultaneous requests or API processes. Transactions chosen as deadlock victims are retried.
  One visible side effect: MySQL uses up an id on every merge, so ids are stable but have gaps.
- **Every database wait is bounded.** A request gives up its wait for a connection after 3 seconds
  and its work after 5, so a hung database or a pile-up on one record gives a prompt `503`. The
  trade-off: while many writers queue for one locked record, unrelated requests can get `503` too.
- **Adding is not idempotent.** Sending the same add twice adds the quantity twice, because that is
  what merging means. A client that times out should check the listing before it tries again.
- **Quantity** must be at least 1 when adding.
- **Price** is `DECIMAL(10,2)` rather than a floating-point `Double`, because binary floats cannot
  hold most cent values. It is a plain number in JSON. More than two decimals is an error.
- **Sorting** is highest quantity first by default. The column header reverses it.
- **An edit cannot create a duplicate.** Changing a price to one another active duck of the same
  color and size already has returns `409`. The exercise defines merging for adding only, and
  silently combining two records from an edit form would surprise the user.
- **Edits detect stale data.** Each duck has a `version`. The UI sends the one it loaded, and gets
  `409` if the duck has changed since, so an edit cannot erase stock added in the meantime. API
  clients may leave `version` out, and then the last write wins.
- **Stock can be edited to 0**, which means out of stock.
- **Deleted ducks do not take part in merging.** Adding the same duck again creates a new record.
- **MySQL strict mode is set by the API on every connection.** On a lenient server, a merge above
  the column limit would silently lose units; here it is always a `409`.

### Orders

- **Which price applies:** the cheapest active record that has enough stock for the whole order. An
  order is never split across prices, because the pricing rules assume one unit price.
- **Not enough stock** returns `409` with the largest quantity that would work. An unavailable color
  and size returns `404`.
- **The endpoint prices an order; it does not reserve or reduce stock.** The exercise asks for
  packaging and a total and mentions no stock change, so calling it twice is harmless.
- **Every percentage applies to the total cost** (quantity × price), as the rules are worded, not to
  a running total. The 20% discount therefore does not shrink the package or destination charge.
- **"More than 100" and "exceeds 1000" are exclusive:** 100 and 1000 units do not qualify.
- **Rounding:** amounts are integer cents, and each percentage line is rounded half up. The printed
  lines always add up to the printed total.
- **Country** is free text, ignoring case and surrounding spaces. `US`, `United States`,
  `United States of America`, `BO` and `IN` are also recognised. Anything else pays the 15% rate, so
  a misspelled country does too.
- **Order quantity** is limited to 1,000,000, which keeps all arithmetic exact.

### Left out

Authentication, pagination, a store UI and stored orders are outside the exercise. The table is
created with `CREATE TABLE IF NOT EXISTS`; a schema that has to evolve would need a migration tool.

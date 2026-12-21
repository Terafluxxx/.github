// This test creates an additional rejected purchase on the isolated demo stack.
const assert = require("node:assert/strict");
const SwaggerParser = require("@apidevtools/swagger-parser");
const Ajv = require("ajv");
const ajv = new Ajv({ strict: false, allErrors: true });
require("ajv-formats")(ajv);
const base = require("../stand.cjs") + "/api/v1";
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let api,
  checked = 0;
async function call(token, method, path, expected = 200, data, key) {
  const url = path.split("?")[0].replace(/\/\d+(?=\/|$)/g, "/{id}");
  const op = api.paths[url][method.toLowerCase()];
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;
  if (key) headers["Idempotency-Key"] = key;
  const response = await fetch(base + path, {
    method,
    headers,
    body: JSON.stringify(data),
  });
  const result = await response.json();
  assert.equal(
    response.status,
    expected,
    method +
      " " +
      path +
      " returned " +
      response.status +
      " " +
      (result.detail || ""),
  );
  const type = response.headers.get("content-type").split(";")[0];
  const schema = op.responses[expected].content[type].schema;
  assert.ok(ajv.validate(schema, result), path + " " + ajv.errorsText());
  checked++;
  return result;
}
const login = async (role) =>
  (
    await call(null, "POST", "/auth/login", 200, {
      email: role + "@module7.test",
      password: process.env.DEMO_PASSWORD,
    })
  ).accessToken;
async function findEvent(user, id) {
  for (let i = 0; i < 15; i++) {
    const events = (await call(user, "GET", "/notifications")).items.filter(
      (item) => item.purchaseId === id,
    );
    if (events.length) {
      assert.equal(events.length, 1);
      return events[0];
    }
    await pause(400);
  }
  throw new Error("Missing event for purchase " + id);
}
async function run() {
  api = await SwaggerParser.validate("docs/api/openapi.yaml");
  const buyer = await login("buyer"),
    manager = await login("manager");
  await call(null, "GET", "/notifications", 401);
  assert.equal(
    (await call(manager, "GET", "/purchase-routes/current")).role,
    "MANAGER",
  );
  const product = (await call(buyer, "GET", "/products?q=CF-01")).items[0];
  const supplierId = product.preferredSupplierId;
  const input = { supplierId, items: [{ productId: product.id, quantity: 2 }] };
  const key = crypto.randomUUID();
  const post = (user, code, body = input) =>
    call(user, "POST", "/purchases", code, body, key);
  await post(manager, 403);
  const row = await post(buyer, 201);
  assert.deepEqual(await post(buyer, 201), row);
  await post(buyer, 409, {
    supplierId,
    items: [{ productId: product.id, quantity: 3 }],
  });
  const path = "/purchases/" + row.id;
  const status = (status, version, code) =>
    call(buyer, "PATCH", path + "/status", code, { status, version });
  const decide = (who, version, decision, code) =>
    call(who, "PATCH", path + "/approval", code, { decision, version });
  const pending = await status("CREATED", 1, 200);
  assert.equal(pending.approval, "PENDING");
  assert.equal(
    pending.approverId,
    (await call(manager, "GET", "/auth/me")).user.id,
  );
  await status("ORDERED", 2, 409);
  await decide(buyer, 2, "APPROVED", 403);
  await decide(manager, 1, "APPROVED", 409);
  await decide(manager, 2, "WRONG", 422);
  const notice = await findEvent(manager, row.id);
  await call(buyer, "PATCH", "/notifications/" + notice.id, 404, {
    read: true,
  });
  const read = () =>
    call(manager, "PATCH", "/notifications/" + notice.id, 200, { read: true });
  assert.deepEqual(await read(), await read());
  await pause(1800);
  assert.ok(
    !(await call(buyer, "GET", "/notifications")).items.some(
      (n) => n.purchaseId === row.id,
    ),
  );
  assert.equal((await call(buyer, "GET", path)).version, 2);
  assert.equal((await decide(manager, 2, "REJECTED", 200)).status, "CANCELLED");
  await decide(manager, 2, "REJECTED", 409);
  assert.match((await findEvent(buyer, row.id)).message, /отклонена/);
  await status("ORDERED", 3, 409);
  await call(
    buyer,
    "GET",
    "/purchases?dateFrom=2026-01-02&dateTo=2026-01-01",
    400,
  );
  const day = row.createdAt.slice(0, 10);
  const report = await call(
    buyer,
    "GET",
    "/purchases?dateFrom=" +
      day +
      "&dateTo=" +
      day +
      "&status=CANCELLED&size=1",
  );
  assert.ok(report.rejected >= 1 && Number(report.totalCost) >= 2500);
  assert.equal(report.items[0].id, row.id);
  console.log(
    checked +
      " responses validated. Access, replay, stale versions, failure without notification, rejection, inbox and report OK.",
  );
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

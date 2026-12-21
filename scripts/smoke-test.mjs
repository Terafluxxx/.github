import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'

import testOrigin from '../tests/stand.cjs'

assert.match(readFileSync(new URL("../.dockerignore", import.meta.url), "utf8"), /^\*\*\/\.env\*/m, "Exclude .env files in nested build contexts")
const origin = process.argv[2] ?? testOrigin

async function request(path, status, options = {}) {
  const response = await fetch(new URL(path, origin), {
    signal: AbortSignal.timeout(10_000),
    ...options,
  })
  assert.ok(
    [status].flat().includes(response.status),
    `${options.method ?? 'GET'} ${path} returned ${response.status}`,
  )
  return response
}

const index = await (await request('/', 200)).text()
const route = await (await request('/recommendations', 200)).text()
assert.equal(route, index, 'SPA entry point on a direct route')

const script = index.match(/<script\b[^>]*\bsrc="(\/assets\/[^"\s]+\.js)"/)
assert.ok(script, 'The entry point references a built JavaScript asset')
const asset = await request(script[1], 200)
assert.match(asset.headers.get('content-type') ?? '', /javascript/)
await asset.body.cancel()
await request('/assets/missing.js', 404)

const unauthorized = await request('/api/v1/auth/me', 401)
assert.equal((await unauthorized.json()).code, 'UNAUTHORIZED')

const registration = await request('/api/v1/auth/register', 201, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    name: 'Integration test',
    email: `integration-${randomUUID()}@example.com`,
    password: randomUUID(),
    companyName: 'Integration test',
  }),
})
const { accessToken, company } = await registration.json()
assert.ok(accessToken, 'Registration returned a JWT')
const headers = { Authorization: `Bearer ${accessToken}` }

const profile = await request('/api/v1/auth/me', 200, { headers })
assert.equal((await profile.json()).company.id, company.id)

const product = { sku: 'SMOKE-1', name: 'Integration test product' }
const created = await request('/api/v1/products', 201, {
  method: 'POST',
  headers: { ...headers, 'Content-Type': 'application/json' },
  body: JSON.stringify(product),
})
const { id } = await created.json()
const saved = await request(`/api/v1/products/${id}`, 200, { headers })
assert.equal((await saved.json()).sku, product.sku)

let recommendation
for (let attempt = 0; attempt < 20; attempt++) {
  const response = await request('/api/v1/recommendations?onlyPurchasable=false', [200, 409], {
    headers,
  })
  const data = await response.json()
  if (response.status === 409) {
    assert.equal(data.code, 'ANALYTICS_NOT_READY')
  } else if (!data.snapshot.isStale) {
    recommendation = data.items.find((item) => item.productId === id)
    if (recommendation) break
  }
  await delay(1000)
}

assert.equal(recommendation?.status, 'NO_SALES', 'Server recommendation for the new product')
assert.equal(recommendation.recommendedQuantity, 0)
const dashboard = await (await request('/api/v1/dashboard', 200, { headers })).json()
assert.equal(dashboard.totalProducts, 1)
assert.equal(dashboard.productsToPurchase, 0)

console.log('Frontend, SPA routing, authentication, catalog and server analytics passed.')

if (process.argv.includes('--recreate')) {
  // Let undici process socket closures while Nginx is being replaced.
  async function compose(...args) {
    const child = spawn('docker', ['compose', ...args], { stdio: 'inherit' })
    const [exitCode] = await once(child, 'close')
    assert.equal(exitCode, 0, 'docker compose ' + args[0])
  }
  await compose('down')
  await compose('up', '-d', '--wait', '--wait-timeout', '180')
  await compose('ps')
  const persisted = await request(`/api/v1/products/${id}`, 200, { headers })
  assert.equal((await persisted.json()).sku, product.sku)
  console.log('Persistence passed: same product ID and SKU after container recreation.')
}

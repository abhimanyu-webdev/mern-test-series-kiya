import assert from "node:assert/strict"
import { test } from "node:test"
import retryRateLimitedRequest from "./retryRateLimitedRequest.js"

test("retries a rate-limited request and returns its successful response", async () => {
  let attempts = 0

  const result = await retryRateLimitedRequest(async () => {
    attempts += 1
    if (attempts === 1) {
      const error = new Error("Too many requests")
      error.response = { status: 429, headers: { "retry-after": "0" } }
      throw error
    }
    return "loaded"
  })

  assert.equal(result, "loaded")
  assert.equal(attempts, 2)
})

test("does not retry non-rate-limit failures", async () => {
  let attempts = 0
  const failure = new Error("Unauthorized")
  failure.response = { status: 401 }

  await assert.rejects(
    retryRateLimitedRequest(async () => {
      attempts += 1
      throw failure
    }),
    failure,
  )

  assert.equal(attempts, 1)
})

const maxRateLimitRetries = 2
const maxRetryDelayMs = 10000

function getRetryDelay(error, retry) {
  const retryAfter = error.response?.headers?.["retry-after"]
  const retryAfterSeconds = Number(retryAfter)

  if (Number.isFinite(retryAfterSeconds) && retryAfterSeconds >= 0) {
    return retryAfterSeconds * 1000
  }

  const retryAt = Date.parse(retryAfter)
  if (Number.isFinite(retryAt)) {
    return Math.max(retryAt - Date.now(), 0)
  }

  return 1000 * (retry + 1)
}

export default async function retryRateLimitedRequest(request) {
  let retry = 0

  while (true) {
    try {
      return await request()
    } catch (error) {
      if (error.response?.status !== 429 || retry >= maxRateLimitRetries) {
        throw error
      }

      const delay = getRetryDelay(error, retry)
      if (delay > maxRetryDelayMs) throw error

      await new Promise((resolve) => {
        setTimeout(resolve, delay)
      })
      retry += 1
    }
  }
}

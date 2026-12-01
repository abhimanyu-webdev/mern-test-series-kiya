const productionApiHosts = new Set([
  "kiyalearningtestseries.com",
  "www.kiyalearningtestseries.com",
])

const isProductionSite =
  typeof window !== "undefined" &&
  productionApiHosts.has(window.location.hostname)

const apiBaseUrl = isProductionSite
  ? "https://api.kiyalearningtestseries.com/api"
  : "/api"

export default apiBaseUrl

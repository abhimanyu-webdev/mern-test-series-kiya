import apiBaseUrl from "./apiBaseUrl"

export default function resolveAssetUrl(url) {
  if (!url || /^https?:\/\//i.test(url) || /^data:/i.test(url) || /^blob:/i.test(url)) return url
  if (typeof window === "undefined") return url

  if (window.location.hostname === "kiyalearningtestseries.com"
    || window.location.hostname === "www.kiyalearningtestseries.com") {
    return `https://api.kiyalearningtestseries.com${url.startsWith("/") ? url : `/${url}`}`
  }

  if (apiBaseUrl.startsWith("http")) {
    return `${new URL(apiBaseUrl).origin}${url.startsWith("/") ? url : `/${url}`}`
  }

  return new URL(url, window.location.origin).toString()
}

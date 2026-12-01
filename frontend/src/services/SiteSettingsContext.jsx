import { useCallback, useEffect, useState } from "react"
import axios from "axios"
import apiBaseUrl from "./apiBaseUrl"
import SiteSettingsContext from "./siteSettingsStore"

const publicSettingsApi = axios.create({ baseURL: `${apiBaseUrl}/v1/public` })

function setMetaTag(selector, attributes, content) {
  let element = document.head.querySelector(selector)
  if (!content) {
    element?.remove()
    return
  }
  if (!element) {
    element = document.createElement("meta")
    Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value))
    document.head.append(element)
  }
  element.setAttribute("content", content)
}

function applySiteMetadata(settings) {
  const { general, branding, seo } = settings
  document.title = seo.defaultMetaTitle || `${general.websiteName} | Online Test Series`
  setMetaTag('meta[name="description"]', { name: "description" }, seo.defaultMetaDescription || general.description)
  setMetaTag('meta[name="keywords"]', { name: "keywords" }, seo.metaKeywords)
  setMetaTag(
    'meta[name="google-site-verification"]',
    { name: "google-site-verification" },
    seo.searchConsoleVerificationCode,
  )
  setMetaTag('meta[property="og:title"]', { property: "og:title" }, seo.defaultMetaTitle || general.websiteName)
  setMetaTag(
    'meta[property="og:description"]',
    { property: "og:description" },
    seo.defaultMetaDescription || general.description,
  )
  setMetaTag('meta[property="og:image"]', { property: "og:image" }, seo.defaultOgImage)
  setMetaTag('meta[name="theme-color"]', { name: "theme-color" }, branding.primaryColor)
  document.documentElement.style.setProperty("--tg-brand-primary", branding.primaryColor)
  document.documentElement.style.setProperty("--tg-brand-secondary", branding.secondaryColor)

  let icon = document.head.querySelector('link[rel="icon"]')
  if (!branding.faviconUrl) {
    icon?.remove()
  } else {
    if (!icon) {
      icon = document.createElement("link")
      icon.rel = "icon"
      document.head.append(icon)
    }
    icon.href = branding.faviconUrl
  }
}

export function SiteSettingsProvider({ children }) {
  const [settings, setSettings] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [reloadKey, setReloadKey] = useState(0)
  const reloadSettings = useCallback(() => setReloadKey((current) => current + 1), [])

  useEffect(() => {
    let active = true
    publicSettingsApi.get("/settings")
      .then(({ data }) => {
        if (!active) return
        setSettings(data.data)
        setError("")
      })
      .catch((requestError) => {
        if (!active) return
        const message = requestError.response?.data?.message || "Website settings could not be loaded."
        setError(message)
        console.error(message, requestError)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [reloadKey])

  useEffect(() => {
    if (settings) applySiteMetadata(settings)
  }, [settings])

  return (
    <SiteSettingsContext.Provider value={{ settings, loading, error, reloadSettings }}>
      {children}
    </SiteSettingsContext.Provider>
  )
}

import { useContext } from "react"
import SiteSettingsContext from "./siteSettingsStore"

export default function useSiteSettings() {
  return useContext(SiteSettingsContext)
}

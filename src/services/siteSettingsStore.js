import { createContext } from "react"

const SiteSettingsContext = createContext({ settings: null, loading: true, error: "", reloadSettings: () => {} })

export default SiteSettingsContext

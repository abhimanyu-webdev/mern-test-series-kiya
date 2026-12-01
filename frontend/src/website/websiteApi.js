import axios from "axios"

const websiteApi = axios.create({ baseURL: "/api/v1/public" })

export function getPublicCatalog(parameters = {}) {
  return websiteApi.get("/catalog", { params: parameters })
}

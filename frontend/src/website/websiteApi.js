
import axios from "axios";

const websiteApi = axios.create({
  baseURL: "/api/v1/public",
  timeout: 30000,
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
});

export function getPublicCatalog(parameters = {}) {
  return websiteApi.get("/catalog", {
    params: parameters,
  });
}

export default websiteApi;

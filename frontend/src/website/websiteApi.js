import axios from "axios";

const websiteApi = axios.create({
  baseURL: "https://api.kiyalearningtestseries.com/api/v1/public",
  timeout: 30000,
  headers: {
    Accept: "application/json",
  },
});

export function getPublicCatalog(parameters = {}) {
  return websiteApi.get("/catalog", {
    params: parameters,
  });
}

export function getPublicSettings() {
  return websiteApi.get("/settings");
}

export default websiteApi;

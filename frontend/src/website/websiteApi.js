
import axios from "axios";

const websiteApi = axios.create({
  // Requests will go through the Vercel rewrite
  baseURL: "/api/v1/public",

  timeout: 30000,

  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
});

// Get public test catalogue
export function getPublicCatalog(parameters = {}, config = {}) {
  return websiteApi.get("/catalog", {
    ...config,
    params: parameters,
  });
}

// Get public website settings
export function getPublicSettings(config = {}) {
  return websiteApi.get("/settings", {
    ...config,
  });
}

// Get a single public API endpoint
export function getPublicData(endpoint, parameters = {}, config = {}) {
  return websiteApi.get(endpoint, {
    ...config,
    params: parameters,
  });
}

// Common API error message helper
export function getApiErrorMessage(error) {
  if (error.response) {
    return (
      error.response.data?.message ||
      `Request failed with status code ${error.response.status}`
    );
  }

  if (error.request) {
    return "Unable to connect to the server. Please check your internet connection.";
  }

  return error.message || "Something went wrong. Please try again.";
}

export default websiteApi;


import { useEffect, useMemo, useState } from "react";
import { getPublicCatalog } from "../websiteApi";
import retryRateLimitedRequest from "../../services/retryRateLimitedRequest";

const emptyCatalog = {
  testSeries: [],
  categories: {
    countries: [],
    grades: [],
    curriculums: [],
    subjects: [],
    topics: [],
  },
  pagination: {
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 0,
  },
};

export default function usePublicCatalog(parameters = {}) {
  const query = useMemo(() => {
    const entries = Object.entries(parameters).filter(
      ([, value]) =>
        value !== "" &&
        value !== undefined &&
        value !== null
    );

    return new URLSearchParams(entries).toString();
  }, [parameters]);

  const [request, setRequest] = useState({
    query: null,
    catalog: emptyCatalog,
    loading: true,
    error: "",
  });

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const params = Object.fromEntries(
      new URLSearchParams(query)
    );

    setRequest((previous) => ({
      query,
      catalog: previous.catalog,
      loading: true,
      error: "",
    }));

    retryRateLimitedRequest(() =>
      getPublicCatalog(params, {
        signal: controller.signal,
      }))
      .then(({ data }) => {
        if (!active) return;

        if (data?.success === false) {
          throw new Error(
            data?.message || "Unable to load test catalogue."
          );
        }

        const catalogData = data?.data || {};

        setRequest({
          query,
          catalog: {
            ...emptyCatalog,
            ...catalogData,

            testSeries: Array.isArray(catalogData.testSeries)
              ? catalogData.testSeries
              : [],

            categories: {
              ...emptyCatalog.categories,
              ...(catalogData.categories || {}),
            },

            pagination:
              catalogData.pagination ||
              data?.pagination ||
              emptyCatalog.pagination,
          },
          loading: false,
          error: "",
        });
      })
      .catch((error) => {
        if (!active || error.code === "ERR_CANCELED") return;

        setRequest((previous) => ({
          query,
          catalog:
            previous.query === query
              ? previous.catalog
              : emptyCatalog,
          loading: false,
          error:
            (error.response?.status === 429
              ? "The test catalogue is temporarily busy. Please wait a moment and try again."
              : error.response?.data?.message) ||
            error.message ||
            "The test catalogue could not be loaded.",
        }));
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [query]);

  const isCurrentRequest = request.query === query;

  return {
    catalog: isCurrentRequest
      ? request.catalog
      : emptyCatalog,

    loading: !isCurrentRequest || request.loading,

    error: isCurrentRequest ? request.error : "",
  };
}

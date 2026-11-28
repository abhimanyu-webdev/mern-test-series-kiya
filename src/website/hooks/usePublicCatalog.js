import { useEffect, useMemo, useState } from "react"
import { getPublicCatalog } from "../websiteApi"

const emptyCatalog = {
  testSeries: [],
  categories: {
    countries: [],
    grades: [],
    curriculums: [],
    subjects: [],
    topics: [],
  },
  pagination: { page: 1, limit: 12, total: 0, totalPages: 0 },
}

export default function usePublicCatalog(parameters = {}) {
  const query = useMemo(() => {
    const entries = Object.entries(parameters).filter(([, value]) => value !== "" && value !== undefined && value !== null)
    return new URLSearchParams(entries).toString()
  }, [parameters])
  const [request, setRequest] = useState({ query: null, catalog: emptyCatalog, loading: true, error: "" })

  useEffect(() => {
    let active = true
    getPublicCatalog(Object.fromEntries(new URLSearchParams(query)))
      .then(({ data }) => {
        if (active) {
          setRequest({
            query,
            catalog: { ...data.data, pagination: data.pagination || emptyCatalog.pagination },
            loading: false,
            error: "",
          })
        }
      })
      .catch((requestError) => {
        if (!active) return
        setRequest({
          query,
          catalog: emptyCatalog,
          loading: false,
          error: requestError.response?.data?.message || "The test catalogue could not be loaded.",
        })
      })

    return () => {
      active = false
    }
  }, [query])

  const isCurrentRequest = request.query === query
  return {
    catalog: isCurrentRequest ? request.catalog : emptyCatalog,
    loading: !isCurrentRequest || request.loading,
    error: isCurrentRequest ? request.error : "",
  }
}

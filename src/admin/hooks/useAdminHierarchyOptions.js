import { useEffect, useState } from "react"
import {
  getCountryOptions,
  getCurriculumOptions,
  getGradeOptions,
  getSubjectOptions,
  getTestSeriesOptions,
  getTopicOptions,
} from "../services/adminApi"

function useChildOptions(parentId, request, resultKey) {
  const [state, setState] = useState({ parentId: "", options: [], errorFor: "", error: "" })

  useEffect(() => {
    if (!parentId) return undefined
    let active = true
    request(parentId)
      .then(({ data }) => {
        if (active) {
          setState({ parentId, options: data.data[resultKey], errorFor: "", error: "" })
        }
      })
      .catch((requestError) => {
        if (active) {
          setState({
            parentId: "",
            options: [],
            errorFor: parentId,
            error: requestError.response?.data?.message || `${resultKey} options could not be loaded.`,
          })
        }
      })

    return () => {
      active = false
    }
  }, [parentId, request, resultKey])

  return {
    options: state.parentId === parentId ? state.options : [],
    loading: Boolean(parentId) && state.parentId !== parentId && state.errorFor !== parentId,
    error: state.errorFor === parentId ? state.error : "",
  }
}

function useAdminHierarchyOptions({ country, grade, curriculum, subject, topic }) {
  const [countries, setCountries] = useState([])
  const [countriesLoading, setCountriesLoading] = useState(true)
  const [countryError, setCountryError] = useState("")

  useEffect(() => {
    let active = true
    getCountryOptions()
      .then(({ data }) => {
        if (active) setCountries(data.data.countries)
      })
      .catch((requestError) => {
        if (active) setCountryError(requestError.response?.data?.message || "Country options could not be loaded.")
      })
      .finally(() => {
        if (active) setCountriesLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const gradeOptions = useChildOptions(country, getGradeOptions, "grades")
  const curriculumOptions = useChildOptions(grade, getCurriculumOptions, "curriculums")
  const subjectOptions = useChildOptions(curriculum, getSubjectOptions, "subjects")
  const topicOptions = useChildOptions(subject, getTopicOptions, "topics")
  const testSeriesOptions = useChildOptions(topic, getTestSeriesOptions, "testSeries")

  return {
    countries,
    countriesLoading,
    countryError,
    grades: gradeOptions.options,
    gradesLoading: gradeOptions.loading,
    gradeError: gradeOptions.error,
    curriculums: curriculumOptions.options,
    curriculumsLoading: curriculumOptions.loading,
    curriculumError: curriculumOptions.error,
    subjects: subjectOptions.options,
    subjectsLoading: subjectOptions.loading,
    subjectError: subjectOptions.error,
    topics: topicOptions.options,
    topicsLoading: topicOptions.loading,
    topicError: topicOptions.error,
    testSeries: testSeriesOptions.options,
    testSeriesLoading: testSeriesOptions.loading,
    testSeriesError: testSeriesOptions.error,
  }
}

export default useAdminHierarchyOptions

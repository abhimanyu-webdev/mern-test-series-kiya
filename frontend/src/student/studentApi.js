import axios from "axios"
import apiBaseUrl from "../services/apiBaseUrl"

const studentApi = axios.create({
  baseURL: `${apiBaseUrl}/v1/student`,
  withCredentials: true,
})

export function getAvailableTestSeries(params) {
  return studentApi.get("/test-series", { params })
}

export function getStudentWallet() {
  return studentApi.get("/wallet")
}

export function getAvailableTestSeriesById(id) {
  return studentApi.get(`/test-series/${id}`)
}

export function startTestAttempt(id) {
  return studentApi.post(`/test-series/${id}/attempts`)
}

export function getStudentAttempts(params) {
  return studentApi.get("/attempts", { params })
}

export function getStudentAttempt(id) {
  return studentApi.get(`/attempts/${id}`).then((response) => {
    if (response.data.data.attempt.status !== "in_progress") {
      window.dispatchEvent(new Event("student-wallet-updated"))
    }
    return response
  })
}

export function refreshStudentAttempt(id) {
  return studentApi.get(`/attempts/${id}`)
}

export function saveStudentAnswer(id, answer) {
  return studentApi.patch(`/attempts/${id}/answers`, answer)
}

export function advanceStudentQuestion(id, questionId, automatic = false) {
  return studentApi.post(`/attempts/${id}/advance`, { questionId, automatic })
}

export function submitStudentAttempt(id) {
  return studentApi.post(`/attempts/${id}/submit`).then((response) => {
    window.dispatchEvent(new Event("student-wallet-updated"))
    return response
  })
}

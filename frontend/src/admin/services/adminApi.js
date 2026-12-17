
import axios from "axios"
import apiBaseUrl from "../../services/apiBaseUrl"

const adminApi = axios.create({
  baseURL: `${apiBaseUrl}/v1/admin`,
  withCredentials: true,
})

export function getAdminOverview() {
  return adminApi.get("/overview")
}

export function getCountries(params) {
  return adminApi.get("/countries", { params })
}

export function getCountryOptions() {
  return adminApi.get("/countries/options")
}

export function createCountry(data) {
  return adminApi.post("/countries", data)
}

export function updateCountry(id, data) {
  return adminApi.put(`/countries/${id}`, data)
}

export function deleteCountry(id) {
  return adminApi.delete(`/countries/${id}`)
}

export function getGrades(params) {
  return adminApi.get("/grades", { params })
}

export function getGradeOptions(country) {
  return adminApi.get("/grades/options", { params: { country } })
}

export function createGrade(data) {
  return adminApi.post("/grades", data)
}

export function updateGrade(id, data) {
  return adminApi.put(`/grades/${id}`, data)
}

export function deleteGrade(id) {
  return adminApi.delete(`/grades/${id}`)
}

export function getCurriculums(params) {
  return adminApi.get("/curriculums", { params })
}

export function getCurriculumOptions(grade) {
  return adminApi.get("/curriculums/options", { params: { grade } })
}

export function createCurriculum(data) {
  return adminApi.post("/curriculums", data)
}

export function updateCurriculum(id, data) {
  return adminApi.put(`/curriculums/${id}`, data)
}

export function deleteCurriculum(id) {
  return adminApi.delete(`/curriculums/${id}`)
}

export function getSubjects(params) {
  return adminApi.get("/subjects", { params })
}

export function createSubject(data) {
  return adminApi.post("/subjects", data)
}

export function updateSubject(id, data) {
  return adminApi.put(`/subjects/${id}`, data)
}

export function deleteSubject(id) {
  return adminApi.delete(`/subjects/${id}`)
}

export function getSubjectOptions(curriculum) {
  return adminApi.get("/subjects/options", { params: { curriculum } })
}

export function getTopics(params) {
  return adminApi.get("/topics", { params })
}

export function getTopicOptions(subject) {
  return adminApi.get("/topics/options", { params: { subject } })
}

export function createTopic(data) {
  return adminApi.post("/topics", data)
}

export function updateTopic(id, data) {
  return adminApi.put(`/topics/${id}`, data)
}

export function deleteTopic(id) {
  return adminApi.delete(`/topics/${id}`)
}

export function getTestSeries(params) {
  return adminApi.get("/test-series", { params })
}

export function startAdminTestAttempt(id) {
  return adminApi.post(`/test-series/${id}/attempts`)
}

export function getAdminTestAttempt(id) {
  return adminApi.get(`/test-series/attempts/${id}`)
}

export function saveAdminTestAnswer(id, answer) {
  return adminApi.patch(`/test-series/attempts/${id}/answers`, answer)
}

export function advanceAdminTestQuestion(id, questionId, automatic = false) {
  return adminApi.post(`/test-series/attempts/${id}/advance`, { questionId, automatic })
}

export function submitAdminTestAttempt(id) {
  return adminApi.post(`/test-series/attempts/${id}/submit`)
}

export function getTestSeriesOptions(topic) {
  return adminApi.get("/test-series/options", { params: { topic } })
}

export function getTestSeriesSetNumberPreview(topic, difficultyLevel) {
  return adminApi.get("/test-series/set-number-preview", { params: { topic, difficultyLevel } })
}

export function getTestSeriesById(id) {
  return adminApi.get(`/test-series/${id}`)
}

export function createTestSeries(data) {
  return adminApi.post("/test-series", data)
}

export function updateTestSeries(id, data) {
  return adminApi.put(`/test-series/${id}`, data)
}

export function deleteTestSeries(id) {
  return adminApi.delete(`/test-series/${id}`)
}

export function getQuestions(params) {
  return adminApi.get("/questions", { params })
}

export function getQuestionById(id) {
  return adminApi.get(`/questions/${id}`)
}

export function createQuestion(data) {
  return adminApi.post("/questions", getQuestionFormData(data))
}

export function updateQuestion(id, data) {
  return adminApi.put(`/questions/${id}`, getQuestionFormData(data))
}

function getQuestionFormData(data) {
  const formData = new FormData()
  const payload = { ...data }
  const questionImageFile = payload.questionImageFile
  const optionImageFiles = payload.optionImageFiles || {}
  delete payload.questionImageFile
  delete payload.optionImageFiles
  formData.append("payload", JSON.stringify(payload))
  if (questionImageFile) formData.append("questionImage", questionImageFile)
  Object.entries(optionImageFiles).forEach(([index, file]) => {
    if (file) formData.append(`optionImage${index}`, file)
  })
  return formData
}

export function duplicateQuestion(id) {
  return adminApi.post(`/questions/${id}/duplicate`)
}

export function deleteQuestion(id) {
  return adminApi.delete(`/questions/${id}`)
}

export function deleteQuestions(ids) {
  return adminApi.delete("/questions/bulk", { data: { ids } })
}

export function getAttemptReviews(params) {
  return adminApi.get("/attempt-reviews", { params })
}

export function getAttemptReview(id) {
  return adminApi.get(`/attempt-reviews/${id}`)
}

export function gradeAttemptReview(id, grades) {
  return adminApi.patch(`/attempt-reviews/${id}/grade`, { grades })
}

export function releaseAttemptReviewResults(id) {
  return adminApi.post(`/attempt-reviews/${id}/release`)
}

export function getWebsiteSettings() {
  return adminApi.get("/settings")
}

export function getWebsiteSettingsSection(section) {
  return adminApi.get(`/settings/${section}`)
}

export function updateWebsiteSettingsSection(section, settings) {
  return adminApi.put(`/settings/${section}`, settings)
}

export function sendSettingsTestEmail(recipient) {
  return adminApi.post("/settings/email/test", { recipient })
}

export function uploadWebsiteSettingsImage(asset, file) {
  const formData = new FormData()
  formData.append("asset", asset)
  formData.append("file", file)
  return adminApi.post("/settings/branding/upload", formData)
}

export function getAdminRoles() {
  return adminApi.get("/roles")
}

export function getAdminAccounts() {
  return adminApi.get("/roles/accounts")
}

export function createAdminRole(data) {
  return adminApi.post("/roles", data)
}

export function updateAdminRole(id, data) {
  return adminApi.put(`/roles/${id}`, data)
}

export function deleteAdminRole(id) {
  return adminApi.delete(`/roles/${id}`)
}

export function assignAdminRole(accountId, adminRole) {
  return adminApi.patch(`/roles/accounts/${accountId}`, { adminRole })
}

export function createAdminStudent(data) {
  return adminApi.post("/students", data)
}

export function getAdminStudents(params) {
  return adminApi.get("/students", { params })
}

export function getStudentCreationOptions() {
  return adminApi.get("/students/options")
}

export function updateAdminStudent(id, data) {
  return adminApi.put(`/students/${id}`, data)
}

export function deleteAdminStudent(id) {
  return adminApi.delete(`/students/${id}`)
}

export function getAdminStudentWallet(id) {
  return adminApi.get(`/students/${id}/wallet`)
}

export function grantAdminStudentTokens(id, data) {
  return adminApi.post(`/students/${id}/wallet/grants`, data)
}

export function getAssignableTestSeries(params) {
  return adminApi.get("/students/assignable-test-series", { params })
}

export function getAssignableStudents(params) {
  return adminApi.get("/students/assignable-students", { params })
}

export function assignAdminStudentTest(id, testSeriesId) {
  return adminApi.post(`/students/${id}/test-assignments`, { testSeriesId })
}

export function revokeAdminStudentTest(id, assignmentId) {
  return adminApi.delete(`/students/${id}/test-assignments/${assignmentId}`)
}

export function createAdminTeacher(data) {
  return adminApi.post("/teachers", data)
}

export function getAdminTeachers(params) {
  return adminApi.get("/teachers", { params })
}

export function updateAdminTeacher(id, data) {
  return adminApi.put(`/teachers/${id}`, data)
}

export function deleteAdminTeacher(id) {
  return adminApi.delete(`/teachers/${id}`)
}

export function getUserCreationOptions() {
  return adminApi.get("/users/options")
}

export function createProvisionedUser(data) {
  return adminApi.post("/users", data)
}

export function getProvisionedUsers(params) {
  return adminApi.get("/users", { params })
}

export function updateProvisionedUser(id, data) {
  return adminApi.put(`/users/${id}`, data)
}

export function deleteProvisionedUser(id) {
  return adminApi.delete(`/users/${id}`)
}

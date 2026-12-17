import { Navigate, Route, Routes, useLocation } from "react-router-dom"
import AdminDashboard from "../pages/dashboard/AdminDashboard"
import CountryList from "../pages/countries/CountryList"
import CurriculumList from "../pages/curriculums/CurriculumList"
import GradeList from "../pages/grades/GradeList"
import SubjectList from "../pages/subjects/SubjectList"
import TopicList from "../pages/topics/TopicList"
import TestSeriesList from "../pages/test-series/TestSeriesList"
import TestSeriesFormPage from "../pages/test-series/TestSeriesFormPage"
import QuestionList from "../pages/question-bank/QuestionList"
import QuestionFormPage from "../pages/question-bank/QuestionFormPage"
import AdminLayout from "../layouts/AdminLayout"
import AdminPermissionGate from "../layouts/AdminPermissionGate"
import AttemptReviewList from "../pages/attempt-reviews/AttemptReviewList"
import AttemptReviewDetail from "../pages/attempt-reviews/AttemptReviewDetail"
import SettingsSectionPage from "../pages/settings/SettingsSectionPage"
import { settingsSections } from "../pages/settings/settingsMetadata"
import RolePermissionPage from "../pages/roles/RolePermissionPage"
import RoleEditorPage from "../pages/roles/RoleEditorPage"
import CreateUserPage from "../pages/accounts/CreateUserPage"
import UsersListPage from "../pages/accounts/UsersListPage"
import TeacherCreatePage from "../pages/teachers/TeacherCreatePage"
import TeachersListPage from "../pages/teachers/TeachersListPage"
import StudentsListPage from "../pages/students/StudentsListPage"
import StudentCreatePage from "../pages/students/StudentCreatePage"
import AdminTestAttemptLauncher from "../pages/test-series/AdminTestAttemptLauncher"
import AdminTestAttemptPage from "../pages/test-series/AdminTestAttemptPage"
import "../styles/admin.css"

function guard(permission, element) {
  return <AdminPermissionGate permission={permission}>{element}</AdminPermissionGate>
}

function AdminRoutes() {
  const location = useLocation()
  const basePath = `/${location.pathname.split("/")[1] || "admin"}`
  return (
    <Routes>
      <Route element={<AdminLayout />}>
        <Route index element={guard("dashboard.view", <AdminDashboard />)} />
        <Route path="countries" element={guard("countries.view", <CountryList />)} />
        <Route path="grades" element={guard("grades.view", <GradeList />)} />
        <Route path="curriculums" element={guard("curriculums.view", <CurriculumList />)} />
        <Route path="subjects" element={guard("subjects.view", <SubjectList />)} />
        <Route path="topics" element={guard("topics.view", <TopicList />)} />
        <Route path="test-library" element={guard("testLibrary.view", <TestSeriesList libraryView />)} />
        <Route path="test-library/:id/attempt" element={guard("testLibrary.takeTest", <AdminTestAttemptLauncher />)} />
        <Route path="test-attempt/:id" element={guard("testLibrary.takeTest", <AdminTestAttemptPage />)} />
        <Route path="test-series" element={guard("testSeries.view", <TestSeriesList />)} />
        <Route path="test-series/new" element={guard("testSeries.create", <TestSeriesFormPage mode="create" />)} />
        <Route path="test-series/:id/edit" element={guard("testSeries.update", <TestSeriesFormPage mode="edit" />)} />
        <Route path="test-series/:id/view" element={guard("testSeries.view", <TestSeriesFormPage mode="view" />)} />
        <Route path="questions" element={guard("questions.view", <QuestionList />)} />
        <Route path="questions/new" element={guard("questions.create", <QuestionFormPage mode="create" />)} />
        <Route path="questions/:id/edit" element={guard("questions.update", <QuestionFormPage mode="edit" />)} />
        <Route path="questions/:id/view" element={guard("questions.view", <QuestionFormPage mode="view" />)} />
        <Route path="attempt-reviews" element={guard("attemptReviews.view", <AttemptReviewList />)} />
        <Route path="attempt-reviews/:id" element={guard("attemptReviews.view", <AttemptReviewDetail />)} />
        <Route path="roles-permissions" element={<AdminPermissionGate superAdmin><RolePermissionPage /></AdminPermissionGate>} />
        <Route path="roles-permissions/new" element={<AdminPermissionGate superAdmin><RoleEditorPage /></AdminPermissionGate>} />
        <Route path="roles-permissions/:id/edit" element={<AdminPermissionGate superAdmin><RoleEditorPage /></AdminPermissionGate>} />
        <Route path="students" element={guard("students.view", <StudentsListPage />)} />
        <Route path="students/new" element={guard("students.create", <StudentCreatePage />)} />
        <Route path="teachers" element={guard("teachers.view", <TeachersListPage />)} />
        <Route path="teachers/new" element={guard("teachers.create", <TeacherCreatePage />)} />
        <Route path="users" element={<AdminPermissionGate superAdmin><UsersListPage /></AdminPermissionGate>} />
        <Route path="users/new" element={<AdminPermissionGate superAdmin><CreateUserPage /></AdminPermissionGate>} />
        {settingsSections.map((section) => (
          <Route
            key={section.key}
            path={`settings/${section.key}`}
            element={guard("settings.view", <SettingsSectionPage section={section.key} />)}
          />
        ))}
        <Route path="*" element={<Navigate to={basePath} replace />} />
      </Route>
    </Routes>
  )
}

export default AdminRoutes

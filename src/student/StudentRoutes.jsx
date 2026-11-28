import { Navigate, Route, Routes } from "react-router-dom"
import StudentAttemptPage from "./pages/StudentAttemptPage"
import StudentAttemptsPage from "./pages/StudentAttemptsPage"
import StudentCertificatesPage from "./pages/StudentCertificatesPage"
import StudentDashboard from "./pages/StudentDashboard"
import StudentProfilePage from "./pages/StudentProfilePage"
import StudentTestDetailsPage from "./pages/StudentTestDetailsPage"
import StudentWalletPage from "./pages/StudentWalletPage"
import StudentLayout from "./StudentLayout"

function StudentRoutes() {
  return (
    <Routes>
      <Route element={<StudentLayout />}>
        <Route index element={<StudentDashboard />} />
        <Route path="library" element={<StudentDashboard library />} />
        <Route path="tests/:id" element={<StudentTestDetailsPage />} />
        <Route path="attempts" element={<StudentAttemptsPage />} />
        <Route path="attempts/:id" element={<StudentAttemptPage />} />
        <Route path="certificates" element={<StudentCertificatesPage />} />
        <Route path="wallet" element={<StudentWalletPage />} />
        <Route path="profile" element={<StudentProfilePage />} />
        <Route path="*" element={<Navigate to="/student" replace />} />
      </Route>
    </Routes>
  )
}

export default StudentRoutes

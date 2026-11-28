import { lazy, Suspense } from "react"
import { BrowserRouter, Route, Routes } from "react-router-dom"
import AdminRoutes from "./admin/routes/AdminRoutes"
import Dashboard from "./pages/Dashboard"
import Login from "./pages/Login"
import Register from "./pages/Register"
import StudentRoutes from "./student/StudentRoutes"
import { SiteSettingsProvider } from "./services/SiteSettingsContext.jsx"

const WebsiteRoutes = lazy(() => import("./website/WebsiteRoutes"))

function App() {
  return (
    <BrowserRouter>
      <SiteSettingsProvider>
        <Routes>
          <Route path="/register" element={<Register />} />
          <Route path="/login" element={<Login />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/admin/*" element={<AdminRoutes />} />
          <Route path="/coordinator/*" element={<AdminRoutes />} />
          <Route path="/manager/*" element={<AdminRoutes />} />
          <Route path="/student/*" element={<StudentRoutes />} />
          <Route path="/teacher/*" element={<AdminRoutes />} />
          <Route path="/tutor/*" element={<AdminRoutes />} />
          <Route
            path="/*"
            element={(
              <Suspense fallback={<div className="app-shell p-5 text-center" role="status">Loading website...</div>}>
                <WebsiteRoutes />
              </Suspense>
            )}
          />
        </Routes>
      </SiteSettingsProvider>
    </BrowserRouter>
  )
}

export default App
import { Link, Route, Routes, useParams } from "react-router-dom"
import PublicLegalPage from "./pages/PublicLegalPage"
import WebsiteLayout from "./WebsiteLayout"
import WebsiteCategoryIndexPage from "./pages/WebsiteCategoryIndexPage"
import WebsiteCategoryPage from "./pages/WebsiteCategoryPage"
import WebsiteHomePage from "./pages/WebsiteHomePage"
import WebsiteTestDetailsPage from "./pages/WebsiteTestDetailsPage"
import WebsiteTestSeriesPage from "./pages/WebsiteTestSeriesPage"

function WebsiteNotFound() {
  return (
    <div className="web-container web-empty-state web-not-found">
      <span aria-hidden="true">404</span>
      <h1>We couldn't find that page</h1>
      <p>It may have moved, or it may not be available right now.</p>
      <Link className="web-button" to="/">Back to home</Link>
    </div>
  )
}

function CategoryPageRoute({ type }) {
  const { id } = useParams()
  return <WebsiteCategoryPage key={`${type}-${id}`} type={type} />
}

function WebsiteRoutes() {
  return (
    <Routes>
      <Route element={<WebsiteLayout />}>
        <Route index element={<WebsiteHomePage />} />
        <Route path="countries" element={<WebsiteCategoryIndexPage type="countries" />} />
        <Route path="countries/:id" element={<CategoryPageRoute type="countries" />} />
        <Route path="grades" element={<WebsiteCategoryIndexPage type="grades" />} />
        <Route path="grades/:id" element={<CategoryPageRoute type="grades" />} />
        <Route path="curriculums" element={<WebsiteCategoryIndexPage type="curriculums" />} />
        <Route path="curriculums/:id" element={<CategoryPageRoute type="curriculums" />} />
        <Route path="subjects" element={<WebsiteCategoryIndexPage type="subjects" />} />
        <Route path="subjects/:id" element={<CategoryPageRoute type="subjects" />} />
        <Route path="topics" element={<WebsiteCategoryIndexPage type="topics" />} />
        <Route path="topics/:id" element={<CategoryPageRoute type="topics" />} />
        <Route path="test-series" element={<WebsiteTestSeriesPage />} />
        <Route path="test-series/:id" element={<WebsiteTestDetailsPage />} />
        <Route path="legal/:page" element={<PublicLegalPage />} />
        <Route path="*" element={<WebsiteNotFound />} />
      </Route>
    </Routes>
  )
}

export default WebsiteRoutes

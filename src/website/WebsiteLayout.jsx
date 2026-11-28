import { Outlet } from "react-router-dom"
import WebsiteFooter from "./components/WebsiteFooter"
import WebsiteHeader from "./components/WebsiteHeader"
import "./website.css"

function WebsiteLayout() {
  return (
    <div className="web-site">
      <WebsiteHeader />
      <main className="web-main"><Outlet /></main>
      <WebsiteFooter />
    </div>
  )
}

export default WebsiteLayout

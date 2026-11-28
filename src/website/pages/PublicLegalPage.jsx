import { useParams } from "react-router-dom"
import useSiteSettings from "../../services/useSiteSettings"

const publicPages = {
  about: { title: "About Us", field: "aboutUs" },
  "privacy-policy": { title: "Privacy Policy", field: "privacyPolicy" },
  "terms-and-conditions": { title: "Terms & Conditions", field: "termsAndConditions" },
  "refund-policy": { title: "Refund Policy", field: "refundPolicy" },
}

function PublicLegalPage() {
  const { page } = useParams()
  const pageInfo = publicPages[page]
  const { settings, loading } = useSiteSettings()
  const siteName = settings?.general?.websiteName || "Kiya Learning"
  const content = settings?.legal?.[pageInfo?.field]

  if (!pageInfo) return null

  return (
    <div className="web-page">
      <article className="public-legal-content">
        <span className="public-legal-eyebrow">{siteName}</span>
        <h1>{pageInfo.title}</h1>
        {loading ? (
          <p>Loading published content…</p>
        ) : (
          <div className="public-legal-copy">
            {content || "This information has not been published yet."}
          </div>
        )}
      </article>
    </div>
  )
}

export default PublicLegalPage

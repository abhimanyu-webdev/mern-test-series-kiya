import { Link } from "react-router-dom"
import useSiteSettings from "../../services/useSiteSettings"

const socialFields = [
  ["Facebook", "facebookUrl"],
  ["Instagram", "instagramUrl"],
  ["YouTube", "youtubeUrl"],
  ["X", "xUrl"],
  ["LinkedIn", "linkedinUrl"],
]
const currentYear = new Date().getFullYear()

function WebsiteFooter() {
  const { settings } = useSiteSettings()
  const websiteName = settings?.general?.websiteName || "Kiya Learning"
  const contact = settings?.contact
  const legal = settings?.legal
  const socials = socialFields.filter(([, key]) => settings?.social?.[key])
  const whatsapp = contact?.whatsappNumber?.replace(/\D/g, "")

  return (
    <>
      <footer className="web-footer">
        <div className="web-container web-footer-grid">
          <div className="web-footer-about">
            <Link className="web-footer-brand" to="/">
              <img src={settings?.branding?.logoUrl || "/kiya-learning-logo.jpg"} alt={websiteName} />
            </Link>
            <p>{legal?.footerDescription || settings?.general?.description || "Explore published test series and make every practice session count."}</p>
            <div className="web-footer-socials">
              {socials.map(([label, key]) => (
                <a key={key} href={settings.social[key]} target="_blank" rel="noreferrer" aria-label={label}>
                  {label.slice(0, 1)}
                </a>
              ))}
            </div>
          </div>

          <nav className="web-footer-column" aria-label="Quick links">
            <h2>Quick links</h2>
            <Link to="/">Home</Link>
            <Link to="/countries">Countries</Link>
            <Link to="/subjects">Subjects</Link>
            <Link to="/topics">Test topics</Link>
            <Link to="/register">Create account</Link>
          </nav>

          <nav className="web-footer-column" aria-label="Learning levels">
            <h2>Explore</h2>
            <Link to="/grades">Grades</Link>
            <Link to="/curriculums">Curriculums</Link>
            <Link to="/legal/about">About us</Link>
            <Link to="/legal/privacy-policy">Privacy policy</Link>
            <Link to="/legal/terms-and-conditions">Terms &amp; conditions</Link>
          </nav>

          <div className="web-footer-column web-footer-contact">
            <h2>Contact us</h2>
            {contact?.officeAddress && <p><span aria-hidden="true">⌖</span>{contact.officeAddress}</p>}
            {contact?.phoneNumber && <a href={`tel:${contact.phoneNumber}`}><span aria-hidden="true">☎</span>{contact.phoneNumber}</a>}
            {contact?.contactEmail && <a href={`mailto:${contact.contactEmail}`}><span aria-hidden="true">✉</span>{contact.contactEmail}</a>}
            {contact?.googleMapsUrl && <a href={contact.googleMapsUrl} target="_blank" rel="noreferrer">View map</a>}
            {contact?.supportEmail && <a className="web-button web-button--contact" href={`mailto:${contact.supportEmail}`}>Contact support <span aria-hidden="true">→</span></a>}
          </div>
        </div>
        <div className="web-container web-footer-bottom">
          <small>{legal?.copyrightText || `© ${currentYear} ${websiteName}. All rights reserved.`}</small>
          <div>
            <Link to="/legal/privacy-policy">Privacy</Link>
            <Link to="/legal/refund-policy">Refund policy</Link>
          </div>
        </div>
      </footer>

      {(whatsapp || contact?.phoneNumber) && (
        <div className="web-floating-contact" aria-label="Quick contact">
          {whatsapp && (
            <a className="web-floating-contact--whatsapp" href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp">
              W
            </a>
          )}
          {contact?.phoneNumber && (
            <a className="web-floating-contact--phone" href={`tel:${contact.phoneNumber}`} aria-label="Call us">
              ☎
            </a>
          )}
        </div>
      )}
    </>
  )
}

export default WebsiteFooter

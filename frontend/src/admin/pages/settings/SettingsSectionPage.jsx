import { useCallback, useEffect, useMemo, useState } from "react"
import { NavLink } from "react-router-dom"
import PageHeader from "../../components/PageHeader"
import useAdminPermissions from "../../hooks/useAdminPermissions"
import useSiteSettings from "../../../services/useSiteSettings"
import {
  getCountryOptions,
  getWebsiteSettingsSection,
  sendSettingsTestEmail,
  updateWebsiteSettingsSection,
  uploadWebsiteSettingsImage,
} from "../../services/adminApi"
import { settingsSectionByKey, settingsSections } from "./settingsMetadata"

function getErrorMessage(error) {
  return error.response?.data?.message || "Settings could not be saved. Please try again."
}

function SettingsField({
  field,
  value,
  values,
  errors,
  countries,
  clearSecrets,
  uploading,
  readOnly,
  onChange,
  onClearSecret,
  onUpload,
}) {
  const fieldError = errors[field.key]
  const descriptionId = `${field.key}-description`
  const errorId = `${field.key}-error`
  const valueForInput = value ?? ""

  if (field.type === "toggle") {
    return (
      <div className="settings-field settings-field--toggle">
        <label className="settings-toggle">
          <input
            type="checkbox"
            checked={Boolean(value)}
            onChange={(event) => onChange(field.key, event.target.checked)}
            disabled={readOnly}
            aria-describedby={field.description ? descriptionId : undefined}
          />
          <span className="settings-toggle-track" aria-hidden="true" />
          <span className="settings-toggle-copy">
            <strong>{field.label}</strong>
            {field.description && <small id={descriptionId}>{field.description}</small>}
          </span>
        </label>
      </div>
    )
  }

  if (field.type === "upload") {
    const accept = field.asset === "favicon" ? "image/png,image/x-icon" : "image/png,image/jpeg,image/webp"
    return (
      <div className="settings-field settings-field--upload">
        <label htmlFor={field.key}>{field.label}</label>
        {valueForInput && (
          <div className="settings-image-preview">
            <img src={valueForInput} alt={`${field.label} preview`} />
          </div>
        )}
        <input
          id={field.key}
          className="admin-input"
          type="file"
          accept={accept}
          onChange={(event) => onUpload(field.asset, event.target.files?.[0])}
          disabled={uploading || readOnly}
          aria-describedby={field.description ? descriptionId : undefined}
        />
        {uploading && <small className="settings-field-help">Uploading image…</small>}
        {field.description && <small className="settings-field-help" id={descriptionId}>{field.description}</small>}
        {fieldError && <small className="admin-field-error" id={errorId}>{fieldError}</small>}
      </div>
    )
  }

  const isSecret = field.type === "secret"
  const isConfigured = isSecret && Boolean(values[field.secretConfiguredKey])
  let control

  if (field.type === "textarea") {
    control = (
      <textarea
        id={field.key}
        className={`admin-input admin-textarea${fieldError ? " admin-input--invalid" : ""}`}
        value={valueForInput}
        onChange={(event) => onChange(field.key, event.target.value)}
        required={field.required}
        readOnly={field.readOnly || readOnly}
        aria-invalid={Boolean(fieldError)}
        aria-describedby={[field.description && descriptionId, fieldError && errorId].filter(Boolean).join(" ") || undefined}
      />
    )
  } else if (field.type === "select" || field.type === "country") {
    const options = field.type === "country"
      ? countries.map((country) => [country.name, country.name])
      : field.options
    const hasCurrentOption = options.some(([optionValue]) => optionValue === valueForInput)
    control = (
      <select
        id={field.key}
        className={`admin-select${fieldError ? " admin-input--invalid" : ""}`}
        value={valueForInput}
        onChange={(event) => onChange(field.key, event.target.value)}
        required={field.required}
        disabled={readOnly}
        aria-invalid={Boolean(fieldError)}
        aria-describedby={[field.description && descriptionId, fieldError && errorId].filter(Boolean).join(" ") || undefined}
      >
        {!hasCurrentOption && valueForInput && <option value={valueForInput}>{valueForInput}</option>}
        {!field.required && <option value="">Select an option</option>}
        {options.map(([optionValue, label]) => (
          <option value={optionValue} key={optionValue}>{label}</option>
        ))}
      </select>
    )
  } else {
    const inputType = field.type === "secret" ? "password" : field.type || "text"
    control = (
      <input
        id={field.key}
        className={`admin-input${fieldError ? " admin-input--invalid" : ""}`}
        type={inputType}
        value={valueForInput}
        onChange={(event) => onChange(
          field.key,
          field.type === "number" && event.target.value !== "" ? Number(event.target.value) : event.target.value,
        )}
        required={field.required && (!isSecret || !isConfigured)}
        readOnly={field.readOnly || readOnly}
        min={field.type === "number" ? (field.key === "smtpPort" ? 1 : 3) : undefined}
        max={field.type === "number" ? (field.key === "smtpPort" ? 65535 : field.key === "maximumLoginAttempts" ? 20 : 1440) : undefined}
        aria-invalid={Boolean(fieldError)}
        aria-describedby={[field.description && descriptionId, fieldError && errorId].filter(Boolean).join(" ") || undefined}
        placeholder={isSecret
          ? isConfigured ? "Saved securely — enter a new value to replace it" : "Not configured"
          : field.placeholder}
        autoComplete={isSecret ? "new-password" : undefined}
      />
    )
  }

  return (
    <div className={`settings-field${field.type === "textarea" ? " settings-field--wide" : ""}`}>
      <label htmlFor={field.key}>{field.label}{field.required && !isConfigured && <span aria-hidden="true"> *</span>}</label>
      {control}
      {field.description && <small className="settings-field-help" id={descriptionId}>{field.description}</small>}
      {isSecret && isConfigured && (
        <label className="settings-secret-clear">
          <input
            type="checkbox"
            checked={Boolean(clearSecrets[field.clearKey])}
            onChange={(event) => onClearSecret(field.clearKey, event.target.checked)}
            disabled={readOnly}
          />
          Remove saved credential
        </label>
      )}
      {fieldError && <small className="admin-field-error" id={errorId}>{fieldError}</small>}
    </div>
  )
}

function SettingsSectionPage({ section: sectionKey }) {
  const { can } = useAdminPermissions()
  const { reloadSettings } = useSiteSettings()
  const section = settingsSectionByKey[sectionKey]
  const readOnly = !can("settings.update")
  const [values, setValues] = useState(null)
  const [loadedSection, setLoadedSection] = useState("")
  const [countries, setCountries] = useState([])
  const [countryError, setCountryError] = useState("")
  const [errors, setErrors] = useState({})
  const [notice, setNotice] = useState(null)
  const [saving, setSaving] = useState(false)
  const [uploadingAsset, setUploadingAsset] = useState("")
  const [clearSecrets, setClearSecrets] = useState({})
  const [testRecipient, setTestRecipient] = useState("")
  const [testingEmail, setTestingEmail] = useState(false)

  const isEmailSection = sectionKey === "email"
  const sectionTitle = section?.label || "Settings"
  const sectionFields = useMemo(() => section?.fields || [], [section])
  const loading = loadedSection !== sectionKey
  const visibleNotice = notice?.sectionKey === sectionKey ? notice : null

  const showNotice = useCallback((type, text) => {
    setNotice({ sectionKey, type, text })
  }, [sectionKey])

  useEffect(() => {
    let active = true
    getWebsiteSettingsSection(sectionKey)
      .then(({ data }) => {
        if (!active) return
        const sectionValues = data.data.settings
        setValues(sectionValues)
        setErrors({})
        setClearSecrets({})
        setLoadedSection(sectionKey)
        if (sectionKey === "email") setTestRecipient(sectionValues.fromEmail || "")
      })
      .catch((requestError) => {
        if (!active) return
        setValues(null)
        setLoadedSection(sectionKey)
        showNotice("error", getErrorMessage(requestError))
      })

    return () => {
      active = false
    }
  }, [sectionKey, showNotice])

  useEffect(() => {
    if (sectionKey !== "general") return undefined
    let active = true
    getCountryOptions()
      .then(({ data }) => {
        if (active) setCountries(data.data.countries.filter((country) => country.status === "active"))
      })
      .catch(() => {
        if (active) setCountryError("Country options are currently unavailable. The saved country value is preserved.")
      })
    return () => {
      active = false
    }
  }, [sectionKey])

  function updateField(key, value) {
    setValues((current) => ({ ...current, [key]: value }))
    setErrors((current) => ({ ...current, [key]: "" }))
    setNotice(null)
    const secretField = sectionFields.find((field) => field.key === key && field.clearKey)
    if (secretField) setClearSecrets((current) => ({ ...current, [secretField.clearKey]: false }))
  }

  function updateClearSecret(key, value) {
    setClearSecrets((current) => ({ ...current, [key]: value }))
    setNotice(null)
  }

  async function handleUpload(asset, file) {
    if (!file) return
    setUploadingAsset(asset)
    setNotice(null)
    try {
      const { data } = await uploadWebsiteSettingsImage(asset, file)
      setValues((current) => ({ ...current, ...data.data.settings }))
      showNotice("success", "Image uploaded and saved successfully.")
      reloadSettings()
    } catch (requestError) {
      showNotice("error", getErrorMessage(requestError))
    } finally {
      setUploadingAsset("")
    }
  }

  async function handleSave(event) {
    event.preventDefault()
    setSaving(true)
    setErrors({})
    setNotice(null)

    const payload = {}
    sectionFields.forEach((field) => {
      if (field.readOnly || field.type === "upload") return
      if (field.type === "secret") {
        if (clearSecrets[field.clearKey]) payload[field.clearKey] = true
        else if (values[field.key]) payload[field.key] = values[field.key]
        return
      }
      payload[field.key] = values[field.key]
    })

    try {
      const { data } = await updateWebsiteSettingsSection(sectionKey, payload)
      setValues(data.data.settings)
      setClearSecrets({})
      showNotice("success", data.message || "Settings saved successfully.")
      reloadSettings()
    } catch (requestError) {
      const details = requestError.response?.data?.details
      if (details) {
        setErrors(Object.fromEntries(
          Object.entries(details).map(([key, message]) => [key.split(".").pop(), message]),
        ))
      }
      showNotice("error", getErrorMessage(requestError))
    } finally {
      setSaving(false)
    }
  }

  async function handleTestEmail(event) {
    event.preventDefault()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(testRecipient.trim())) {
      showNotice("error", "Enter a valid recipient email address.")
      return
    }

    setTestingEmail(true)
    setNotice(null)
    try {
      const { data } = await sendSettingsTestEmail(testRecipient)
      showNotice("success", data.message)
    } catch (requestError) {
      showNotice("error", getErrorMessage(requestError))
    } finally {
      setTestingEmail(false)
    }
  }

  if (!section) return null

  return (
    <>
      <PageHeader
        title="Website Settings"
        description={section.description}
        parent="Website Settings"
        current={section.label}
      />
      <div className="settings-layout">
        <nav className="settings-navigation" aria-label="Website settings sections">
          <p>SETTINGS MENU</p>
          {settingsSections.map((item) => (
            <NavLink
              key={item.key}
              to={`/admin/settings/${item.key}`}
              className={({ isActive }) => `settings-navigation-link${isActive ? " settings-navigation-link--active" : ""}`}
            >
              <span>{item.label}</span>
              <span aria-hidden="true">›</span>
            </NavLink>
          ))}
        </nav>

        <section className="settings-card" aria-labelledby="settings-section-title">
          <header className="settings-card-header">
            <div>
              <span className="settings-eyebrow">KIYA LEARNING · WEBSITE CONFIGURATION</span>
              <h2 id="settings-section-title">{sectionTitle}</h2>
              <p>Changes are saved to the shared website settings.</p>
            </div>
            <span className="settings-card-icon" aria-hidden="true">⚙</span>
          </header>

          {visibleNotice && (
            <div className={`settings-alert settings-alert--${visibleNotice.type}`} role={visibleNotice.type === "error" ? "alert" : "status"}>
              {visibleNotice.text}
            </div>
          )}

          {loading ? (
            <div className="settings-loading" role="status">Loading saved settings…</div>
          ) : !values ? (
            <div className="settings-loading" role="alert">Settings could not be loaded.</div>
          ) : (
            <>
              {sectionKey === "payment" && (
                <div className="settings-capability settings-capability--warning">
                  Online checkout is not integrated. Credentials are encrypted and status is reported, but payments cannot be enabled or processed.
                </div>
              )}
              {sectionKey === "notifications" && (
                <div className="settings-capability">
                  Payment-success notifications are unavailable because this project has no payment integration.
                </div>
              )}
              {sectionKey === "security" && (
                <>
                  <div className="settings-capability">
                    CAPTCHA is not configured in this project, so no non-functional CAPTCHA switch is shown.
                  </div>
                  {values.websiteStatus === "maintenance" && !values.allowAdminAccessDuringMaintenance && (
                    <div className="settings-capability settings-capability--warning">
                      Admin API access is disabled during maintenance. Set the website back to Active before saving other settings.
                    </div>
                  )}
                </>
              )}
              {countryError && sectionKey === "general" && (
                <div className="settings-capability">{countryError}</div>
              )}

              {sectionKey === "payment" && (
                <div className="settings-payment-status">
                  <span className="settings-status-dot" />
                  <div>
                    <strong>
                      Credentials: {values.apiKeyConfigured && values.apiSecretConfigured ? "Configured" : "Not configured"}
                    </strong>
                    <small>Checkout integration is unavailable; credentials alone cannot accept payments.</small>
                  </div>
                  <span className="settings-status-pill">Not integrated</span>
                </div>
              )}

              <form className="settings-form" onSubmit={handleSave}>
                <div className="settings-fields">
                  {sectionFields.map((field) => (
                    <SettingsField
                      key={field.key}
                      field={field}
                      value={values[field.key]}
                      values={values}
                      errors={errors}
                      countries={field.type === "country" ? countries : []}
                      clearSecrets={clearSecrets}
                      uploading={uploadingAsset === field.asset}
                      readOnly={readOnly}
                      onChange={updateField}
                      onClearSecret={updateClearSecret}
                      onUpload={handleUpload}
                    />
                  ))}
                </div>
                {isEmailSection && !readOnly && (
                  <div className="settings-test-email">
                    <div>
                      <strong>Test SMTP delivery</strong>
                      <p>Verifies the saved SMTP connection and sends a real test message.</p>
                    </div>
                    <div className="settings-test-email-controls">
                      <input
                        className="admin-input"
                        type="email"
                        value={testRecipient}
                        onChange={(event) => setTestRecipient(event.target.value)}
                        placeholder="Recipient email"
                        aria-label="Test email recipient"
                      />
                      <button
                        className="admin-button admin-button--subtle"
                        type="button"
                        onClick={handleTestEmail}
                        disabled={testingEmail}
                      >
                        {testingEmail ? "Sending…" : "Send test"}
                      </button>
                    </div>
                  </div>
                )}
                <footer className="settings-form-footer">
                  <span>{readOnly ? "You have read-only access to these settings." : "Your unsaved changes stay on this page."}</span>
                  {!readOnly && (
                    <button className="admin-button admin-button--primary" type="submit" disabled={saving || Boolean(uploadingAsset)}>
                      {saving ? "Saving…" : "Save Changes"}
                    </button>
                  )}
                </footer>
              </form>
            </>
          )}
        </section>
      </div>
    </>
  )
}

export default SettingsSectionPage

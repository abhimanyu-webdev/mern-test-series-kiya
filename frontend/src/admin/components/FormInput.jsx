function FormInput({ id, label, error, ...inputProps }) {
  return (
    <div className="admin-form-field">
      <label htmlFor={id}>{label}{inputProps.required && <span aria-hidden="true"> *</span>}</label>
      <input
        id={id}
        className={error ? "admin-input admin-input--invalid" : "admin-input"}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        {...inputProps}
      />
      {error && <small className="admin-field-error" id={`${id}-error`}>{error}</small>}
    </div>
  )
}

export default FormInput

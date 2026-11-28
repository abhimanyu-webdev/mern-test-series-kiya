function FormSelect({ id, label, error, children, ...selectProps }) {
  return (
    <div className="admin-form-field">
      <label htmlFor={id}>{label}{selectProps.required && <span aria-hidden="true"> *</span>}</label>
      <select
        id={id}
        className={error ? "admin-select admin-input--invalid" : "admin-select"}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        {...selectProps}
      >
        {children}
      </select>
      {error && <small className="admin-field-error" id={`${id}-error`}>{error}</small>}
    </div>
  )
}

export default FormSelect

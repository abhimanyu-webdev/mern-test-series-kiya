import Breadcrumb from "./Breadcrumb"

function PageHeader({ title, description, current, parent, parentTo, action }) {
  return (
    <section className="admin-page-heading">
      <div>
        <Breadcrumb current={current} parent={parent} parentTo={parentTo} />
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </section>
  )
}

export default PageHeader

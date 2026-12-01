function normalizeRoleName(name) {
  return typeof name === "string" ? name.trim().toLowerCase() : ""
}

function getWorkspaceBasePath(user) {
  const roleName = normalizeRoleName(user?.adminRole?.name)
  if (!user?.isSuperAdmin && ["coordinator", "manager"].includes(roleName)) {
    return `/${roleName}`
  }

  if (user?.role === "tutor") return "/teacher"

  return "/admin"
}

export default getWorkspaceBasePath

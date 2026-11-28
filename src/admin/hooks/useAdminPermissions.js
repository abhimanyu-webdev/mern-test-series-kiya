import { useOutletContext } from "react-router-dom"

function useAdminPermissions() {
  const { user } = useOutletContext()
  return {
    can: (permission) => user.isSuperAdmin || user.permissions?.includes(permission),
  }
}

export default useAdminPermissions

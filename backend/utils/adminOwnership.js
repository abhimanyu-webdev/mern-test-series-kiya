export function getOwnershipFilter(req) {
  if (req.adminAccess?.accountRole !== 'tutor') return {}
  return { createdBy: req.userId }
}

export function withOwnershipFilter(req, filter = {}) {
  return { ...filter, ...getOwnershipFilter(req) }
}

export function getCreatorField(req) {
  return { createdBy: req.userId }
}

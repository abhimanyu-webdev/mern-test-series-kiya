import { getStudentWalletSummary } from '../../services/studentAssignments.js'

export async function getStudentWallet(req, res) {
  const wallet = await getStudentWalletSummary(req.userId)
  return res.status(200).json({ success: true, data: { wallet } })
}

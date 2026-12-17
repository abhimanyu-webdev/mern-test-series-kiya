import StudentAttemptPage from "../../../student/pages/StudentAttemptPage"
import {
  advanceAdminTestQuestion,
  getAdminTestAttempt,
  saveAdminTestAnswer,
  submitAdminTestAttempt,
} from "../../services/adminApi"

const attemptApi = {
  isAdmin: true,
  getAttempt: getAdminTestAttempt,
  refreshAttempt: getAdminTestAttempt,
  saveAnswer: saveAdminTestAnswer,
  advanceQuestion: advanceAdminTestQuestion,
  submitAttempt: submitAdminTestAttempt,
}

export default function AdminTestAttemptPage() {
  return <StudentAttemptPage attemptApi={attemptApi} />
}

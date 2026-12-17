export const adminPermissionGroups = [
  { key: 'dashboard', label: 'Dashboard', permissions: [{ key: 'dashboard.view', label: 'View' }] },
  {
    key: 'countries',
    label: 'Countries',
    permissions: [
      { key: 'countries.view', label: 'View' },
      { key: 'countries.create', label: 'Create' },
      { key: 'countries.update', label: 'Update' },
      { key: 'countries.delete', label: 'Delete' },
    ],
  },
  {
    key: 'grades',
    label: 'Grades',
    permissions: [
      { key: 'grades.view', label: 'View' },
      { key: 'grades.create', label: 'Create' },
      { key: 'grades.update', label: 'Update' },
      { key: 'grades.delete', label: 'Delete' },
    ],
  },
  {
    key: 'curriculums',
    label: 'Curriculums',
    permissions: [
      { key: 'curriculums.view', label: 'View' },
      { key: 'curriculums.create', label: 'Create' },
      { key: 'curriculums.update', label: 'Update' },
      { key: 'curriculums.delete', label: 'Delete' },
    ],
  },
  {
    key: 'subjects',
    label: 'Subjects',
    permissions: [
      { key: 'subjects.view', label: 'View' },
      { key: 'subjects.create', label: 'Create' },
      { key: 'subjects.update', label: 'Update' },
      { key: 'subjects.delete', label: 'Delete' },
    ],
  },
  {
    key: 'topics',
    label: 'Test topics',
    permissions: [
      { key: 'topics.view', label: 'View' },
      { key: 'topics.create', label: 'Create' },
      { key: 'topics.update', label: 'Update' },
      { key: 'topics.delete', label: 'Delete' },
    ],
  },
  {
    key: 'testSeries',
    label: 'Test series & Test Library',
    permissions: [
      { key: 'testSeries.view', label: 'View' },
      { key: 'testSeries.create', label: 'Create' },
      { key: 'testSeries.update', label: 'Update' },
      { key: 'testSeries.delete', label: 'Delete' },
      { key: 'testSeries.assignStudents', label: 'Assign tests to students' },
    ],
  },
  {
    key: 'testLibrary',
    label: 'Test Library panel',
    permissions: [
      { key: 'testLibrary.view', label: 'View Test Library' },
      { key: 'testLibrary.takeTest', label: 'Take tests in Test Library' },
    ],
  },
  {
    key: 'questions',
    label: 'Question bank',
    permissions: [
      { key: 'questions.view', label: 'View' },
      { key: 'questions.create', label: 'Create' },
      { key: 'questions.update', label: 'Update' },
      { key: 'questions.delete', label: 'Delete' },
    ],
  },
  {
    key: 'attemptReviews',
    label: 'Attempt reviews & results',
    permissions: [
      { key: 'attemptReviews.view', label: 'View' },
      { key: 'attemptReviews.grade', label: 'Grade attempts' },
      { key: 'attemptReviews.release', label: 'Release results' },
    ],
  },
  {
    key: 'settings',
    label: 'Website Settings',
    permissions: [
      { key: 'settings.view', label: 'View' },
      { key: 'settings.update', label: 'Update' },
    ],
  },
  {
    key: 'users',
    label: 'User management (Super Admin only)',
    assignable: false,
    permissions: [
      { key: 'users.view', label: 'Access module' },
      { key: 'users.create', label: 'Create accounts' },
    ],
  },
  {
    key: 'rolesPermissions',
    label: 'Roles & Permissions (Super Admin only)',
    assignable: false,
    permissions: [],
  },
  {
    key: 'students',
    label: 'Students',
    permissions: [
      { key: 'students.view', label: 'View' },
      { key: 'students.create', label: 'Create' },
      { key: 'students.update', label: 'Update' },
      { key: 'students.delete', label: 'Delete' },
    ],
  },
  {
    key: 'teachers',
    label: 'Teachers',
    permissions: [
      { key: 'teachers.view', label: 'View' },
      { key: 'teachers.create', label: 'Create' },
      { key: 'teachers.update', label: 'Update' },
      { key: 'teachers.delete', label: 'Delete' },
    ],
  },
]

export const adminPermissionKeys = new Set(
  adminPermissionGroups
    .filter((group) => group.assignable !== false)
    .flatMap((group) => group.permissions.map((permission) => permission.key)),
)

export function getAllAdminPermissionKeys() {
  return [...adminPermissionKeys]
}

export function getAssignableAdminPermissions(permissions) {
  return permissions.filter((permission) => adminPermissionKeys.has(permission))
}

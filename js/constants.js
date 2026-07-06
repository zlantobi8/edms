/* ============================================================
   CONSTANTS
   Central place for storage keys, roles, statuses and defaults.
   Loaded first — everything else depends on window.App existing.
   ============================================================ */
window.App = window.App || {};

App.STORAGE_PREFIX = 'emdms_v1_';

App.KEYS = {
  INIT_FLAG:   App.STORAGE_PREFIX + 'initialized',
  USERS:       App.STORAGE_PREFIX + 'users',
  DEPARTMENTS: App.STORAGE_PREFIX + 'departments',
  COURSES:     App.STORAGE_PREFIX + 'courses',
  SESSIONS:    App.STORAGE_PREFIX + 'sessions',
  EXAMS:       App.STORAGE_PREFIX + 'exams',
  RESULTS:     App.STORAGE_PREFIX + 'results',
  CASES:       App.STORAGE_PREFIX + 'cases',
  NOTIFICATIONS: App.STORAGE_PREFIX + 'notifications',
  SETTINGS:    App.STORAGE_PREFIX + 'settings',
  SESSION_USER: App.STORAGE_PREFIX + 'session_user_id',
  ID_SEQ:      App.STORAGE_PREFIX + 'id_seq'
};

App.ROLES = {
  ADMIN: 'admin',
  INVIGILATOR: 'invigilator',
  STUDENT: 'student'
};

App.USER_STATUS = {
  ACTIVE: 'Active',
  DISABLED: 'Disabled'
};

App.SESSION_STATUS = {
  SCHEDULED: 'Scheduled',
  ONGOING: 'Ongoing',
  COMPLETED: 'Completed'
};

App.CASE_STATUS = {
  PENDING: 'Pending',
  REVIEW: 'Under Review',
  RESOLVED: 'Resolved',
  DISMISSED: 'Dismissed'
};

App.EXAM_STATUS = {
  DRAFT: 'Draft',
  PUBLISHED: 'Published'
};

App.DEFAULT_SETTINGS = {
  institutionName: 'Federal Polytechnic Ado-Ekiti',
  systemName: 'Examination Malpractice Detection & Management System',
  violationThreshold: 3,
  hallSeats: 24,
  hallName: 'Hall A'
};

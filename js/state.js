/* ============================================================
   STATE
   One object instead of scattered globals. Anything that needs
   to survive a page refresh belongs in App.DB, not here — this
   is purely transient UI state for the current session.
   ============================================================ */
App.State = {
  currentUser: null,      // full user record, refreshed from DB on login/render
  view: null,
  selectedCaseId: null,
  selectedSessionId: null,
  prefillReport: null,
  casesFilter: 'all',

  // live hall-monitoring simulation (invigilator)
  activeFlags: [],        // {seat, reason, time}
  feed: [],

  // active CBT attempt (student)
  examAttempt: null,      // {sessionId, examId, answers, currentQ, violations, secondsLeft, locked}
  lastResult: null,
  lastViolationCaseId: null,

  pendingLoginRole: App.ROLES.ADMIN
};

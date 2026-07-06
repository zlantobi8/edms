/* ============================================================
   DATABASE
   Every screen goes through this module — nothing above this
   layer touches App.Storage directly. Each collection has its
   own storage key and its own get/save pair, plus small CRUD
   helpers built on top.
   ============================================================ */
App.DB = (function(){
  const S = App.Storage;
  const K = App.KEYS;

  /* ---------- generic collection accessors ---------- */
  function getUsers(){ return S.readRaw(K.USERS, []); }
  function saveUsers(list){ return S.writeRaw(K.USERS, list); }

  function getDepartments(){ return S.readRaw(K.DEPARTMENTS, []); }
  function saveDepartments(list){ return S.writeRaw(K.DEPARTMENTS, list); }

  function getCourses(){ return S.readRaw(K.COURSES, []); }
  function saveCourses(list){ return S.writeRaw(K.COURSES, list); }

  function getSessions(){ return S.readRaw(K.SESSIONS, []); }
  function saveSessions(list){ return S.writeRaw(K.SESSIONS, list); }

  function getExams(){ return S.readRaw(K.EXAMS, []); }
  function saveExams(list){ return S.writeRaw(K.EXAMS, list); }

  function getResults(){ return S.readRaw(K.RESULTS, []); }
  function saveResults(list){ return S.writeRaw(K.RESULTS, list); }

  function getCases(){ return S.readRaw(K.CASES, []); }
  function saveCases(list){ return S.writeRaw(K.CASES, list); }

  function getNotifications(){ return S.readRaw(K.NOTIFICATIONS, []); }
  function saveNotifications(list){ return S.writeRaw(K.NOTIFICATIONS, list); }

  function getSettings(){
    return Object.assign({}, App.DEFAULT_SETTINGS, S.readRaw(K.SETTINGS, {}));
  }
  function saveSettings(patch){
    const merged = Object.assign({}, getSettings(), patch);
    S.writeRaw(K.SETTINGS, merged);
    return merged;
  }

  /* ---------- lookups ---------- */
  function findUser(id){ return getUsers().find(u => u.id === id) || null; }
  function findUserByIdentifier(identifier){
    const v = String(identifier||'').trim().toLowerCase();
    return getUsers().find(u =>
      (u.email && u.email.toLowerCase() === v) ||
      (u.matric && u.matric.toLowerCase() === v) ||
      (u.staffId && u.staffId.toLowerCase() === v)
    ) || null;
  }
  function getStudents(){ return getUsers().filter(u => u.role === App.ROLES.STUDENT); }
  function getInvigilators(){ return getUsers().filter(u => u.role === App.ROLES.INVIGILATOR); }
  function getAdmins(){ return getUsers().filter(u => u.role === App.ROLES.ADMIN); }
  function findDepartment(id){ return getDepartments().find(d => d.id === id) || null; }
  function findCourse(id){ return getCourses().find(c => c.id === id) || null; }
  function findSession(id){ return getSessions().find(s => s.id === id) || null; }
  function findExamBySession(sessionId){ return getExams().find(e => e.sessionId === sessionId) || null; }
  function findExam(id){ return getExams().find(e => e.id === id) || null; }
  function findCase(id){ return getCases().find(c => c.id === id) || null; }

  /* ---------- user CRUD ---------- */
  function addUser(user){
    const users = getUsers();
    const prefix = user.role === App.ROLES.STUDENT ? 'STU' : user.role === App.ROLES.INVIGILATOR ? 'INV' : 'ADM';
    user.id = user.id || App.Utils.nextId(prefix);
    user.status = user.status || App.USER_STATUS.ACTIVE;
    user.createdDate = user.createdDate || App.Utils.todayISO();
    user.lastLogin = user.lastLogin || null;
    users.push(user);
    saveUsers(users);
    addNotification(user.id, 'Welcome to EMDMS. Your account was created by the registry.');
    return user;
  }
  function updateUser(id, patch){
    const users = getUsers();
    const idx = users.findIndex(u => u.id === id);
    if(idx === -1) return null;
    users[idx] = Object.assign({}, users[idx], patch);
    saveUsers(users);
    return users[idx];
  }
  function deleteUser(id){
    saveUsers(getUsers().filter(u => u.id !== id));
  }

  /* ---------- department / course CRUD ---------- */
  function addDepartment(dept){
    const list = getDepartments();
    dept.id = dept.id || App.Utils.nextId('DEPT');
    list.push(dept);
    saveDepartments(list);
    return dept;
  }
  function deleteDepartment(id){
    saveDepartments(getDepartments().filter(d => d.id !== id));
  }
  function addCourse(course){
    const list = getCourses();
    course.id = course.id || App.Utils.nextId('CRS');
    list.push(course);
    saveCourses(list);
    return course;
  }
  function updateCourse(id, patch){
    const list = getCourses();
    const idx = list.findIndex(c => c.id === id);
    if(idx === -1) return null;
    list[idx] = Object.assign({}, list[idx], patch);
    saveCourses(list);
    return list[idx];
  }
  function deleteCourse(id){
    saveCourses(getCourses().filter(c => c.id !== id));
  }

  /* ---------- session CRUD ---------- */
  function addSession(session){
    const list = getSessions();
    session.id = session.id || App.Utils.nextId('S');
    session.status = session.status || App.SESSION_STATUS.SCHEDULED;
    list.push(session);
    saveSessions(list);
    addNotification('all', 'A new exam session has been scheduled: ' + (findCourse(session.courseId)||{}).code + ' on ' + App.Utils.fmtDate(session.date) + '.');
    return session;
  }
  function updateSession(id, patch){
    const list = getSessions();
    const idx = list.findIndex(s => s.id === id);
    if(idx === -1) return null;
    list[idx] = Object.assign({}, list[idx], patch);
    saveSessions(list);
    addNotification('all', 'Exam session ' + id + ' was updated by the registry.');
    return list[idx];
  }
  function deleteSession(id){
    saveSessions(getSessions().filter(s => s.id !== id));
  }

  /* ---------- exam / question CRUD ---------- */
  function addExam(exam){
    const list = getExams();
    exam.id = exam.id || App.Utils.nextId('EXAM');
    exam.status = exam.status || App.EXAM_STATUS.DRAFT;
    exam.questions = exam.questions || [];
    exam.durationMinutes = exam.durationMinutes || 30;
    list.push(exam);
    saveExams(list);
    return exam;
  }
  function updateExam(id, patch){
    const list = getExams();
    const idx = list.findIndex(e => e.id === id);
    if(idx === -1) return null;
    list[idx] = Object.assign({}, list[idx], patch);
    saveExams(list);
    return list[idx];
  }
  function setExamPublished(id, published){
    const exam = updateExam(id, { status: published ? App.EXAM_STATUS.PUBLISHED : App.EXAM_STATUS.DRAFT });
    if(exam && published){
      const sess = findSession(exam.sessionId);
      const course = sess ? findCourse(sess.courseId) : null;
      addNotification('all', 'A computer-based test is now available' + (course ? ' for ' + course.code : '') + '.');
    }
    return exam;
  }
  function addQuestion(examId, question){
    const list = getExams();
    const exam = list.find(e => e.id === examId);
    if(!exam) return null;
    question.id = examId + '-Q' + (exam.questions.length + 1);
    exam.questions.push(question);
    saveExams(list);
    return question;
  }
  function updateQuestion(examId, questionId, patch){
    const list = getExams();
    const exam = list.find(e => e.id === examId);
    if(!exam) return null;
    const q = exam.questions.find(q => q.id === questionId);
    if(!q) return null;
    Object.assign(q, patch);
    saveExams(list);
    return q;
  }
  function deleteQuestion(examId, questionId){
    const list = getExams();
    const exam = list.find(e => e.id === examId);
    if(!exam) return;
    exam.questions = exam.questions.filter(q => q.id !== questionId);
    saveExams(list);
  }
  function deleteExam(id){
    saveExams(getExams().filter(e => e.id !== id));
  }

  /* ---------- results ---------- */
  function addResult(result){
    const list = getResults();
    result.id = result.id || App.Utils.nextId('RES');
    list.push(result);
    saveResults(list);
    return result;
  }

  /* ---------- cases ---------- */
  function addCase(caseObj){
    const list = getCases();
    caseObj.id = caseObj.id || App.Utils.nextId('EMD-2026');
    caseObj.status = caseObj.status || App.CASE_STATUS.PENDING;
    caseObj.date = caseObj.date || App.Utils.todayISO();
    list.push(caseObj);
    saveCases(list);
    addNotification(caseObj.studentId, 'A malpractice case (' + caseObj.id + ') has been opened against your record.');
    return caseObj;
  }
  function updateCase(id, patch){
    const list = getCases();
    const idx = list.findIndex(c => c.id === id);
    if(idx === -1) return null;
    list[idx] = Object.assign({}, list[idx], patch);
    saveCases(list);
    if(patch.status){
      addNotification(list[idx].studentId, 'Your case ' + id + ' status changed to "' + patch.status + '".');
    }
    return list[idx];
  }

  /* ---------- notifications ---------- */
  function addNotification(target, message){
    const list = getNotifications();
    list.unshift({
      id: App.Utils.nextId('NOTI'),
      target: target,
      message: message,
      date: App.Utils.nowISO(),
      read: false
    });
    saveNotifications(list.slice(0, 200)); // cap growth
  }
  function getNotificationsFor(userId){
    return getNotifications().filter(n => n.target === 'all' || n.target === userId);
  }
  function markAllRead(userId){
    const list = getNotifications().map(n=>{
      if(n.target === 'all' || n.target === userId) return Object.assign({}, n, {read:true});
      return n;
    });
    saveNotifications(list);
  }

  /* ---------- seed / reset ---------- */
  function isInitialized(){
    return !!S.readRaw(K.INIT_FLAG, false);
  }

  function seed(){
    const depts = [
      {id:'DEPT-0001', name:'Computer Science'},
      {id:'DEPT-0002', name:'Software Development'}
    ];
    const courses = [
      {id:'CRS-0001', code:'CSC 301', title:'Data Structures & Algorithms', departmentId:'DEPT-0001', level:'HND1'},
      {id:'CRS-0002', code:'CSC 305', title:'Database Management Systems', departmentId:'DEPT-0001', level:'HND1'},
      {id:'CRS-0003', code:'SWE 302', title:'Software Testing', departmentId:'DEPT-0002', level:'HND2'},
      {id:'CRS-0004', code:'CSC 201', title:'Computer Architecture', departmentId:'DEPT-0001', level:'HND1'}
    ];
    const users = [
      {id:'ADM-0001', name:'Registry Administrator', email:'admin@fpaedu.ng', staffId:'ADM-001', password:'admin123', role:'admin', department:null, status:'Active', createdDate:'2026-01-10', lastLogin:null},

      {id:'INV-0001', name:'Mrs Abiodun O.A.', email:'abiodun.oa@fpaedu.ng', staffId:'INV-001', password:'invig123', role:'invigilator', department:'DEPT-0001', status:'Active', createdDate:'2026-01-12', lastLogin:null},
      {id:'INV-0002', name:'Mr Femi Oladele', email:'femi.oladele@fpaedu.ng', staffId:'INV-002', password:'invig123', role:'invigilator', department:'DEPT-0001', status:'Active', createdDate:'2026-01-12', lastLogin:null},
      {id:'INV-0003', name:'Mrs Grace Iheanacho', email:'grace.iheanacho@fpaedu.ng', staffId:'INV-003', password:'invig123', role:'invigilator', department:'DEPT-0002', status:'Active', createdDate:'2026-01-12', lastLogin:null},
      {id:'INV-0004', name:'Mr Suleiman Bako', email:'suleiman.bako@fpaedu.ng', staffId:'INV-004', password:'invig123', role:'invigilator', department:'DEPT-0002', status:'Active', createdDate:'2026-01-12', lastLogin:null},

      {id:'STU-0001', name:'Omotoso Olamide Emmanuel', email:'omotoso.olamide@fpaedu.ng', matric:'FPA/CS/24/3-0086', password:'student123', role:'student', department:'DEPT-0001', level:'HND1', status:'Active', createdDate:'2026-02-01', lastLogin:null},
      {id:'STU-0002', name:'Osasona Ayomide Victor', email:'osasona.ayomide@fpaedu.ng', matric:'FPA/CS/24/3-0076', password:'student123', role:'student', department:'DEPT-0001', level:'HND1', status:'Active', createdDate:'2026-02-01', lastLogin:null},
      {id:'STU-0003', name:'Bello Toyeeb', email:'bello.toyeeb@fpaedu.ng', matric:'FPA/CS/24/3-0094', password:'student123', role:'student', department:'DEPT-0001', level:'HND1', status:'Active', createdDate:'2026-02-01', lastLogin:null},
      {id:'STU-0004', name:'Chukwuemeka Grace Ada', email:'chukwuemeka.grace@fpaedu.ng', matric:'FPA/CS/23/2-0041', password:'student123', role:'student', department:'DEPT-0001', level:'HND2', status:'Active', createdDate:'2026-02-01', lastLogin:null},
      {id:'STU-0005', name:'Fatima Sule Abdullahi', email:'fatima.sule@fpaedu.ng', matric:'FPA/SW/24/3-0112', password:'student123', role:'student', department:'DEPT-0002', level:'HND1', status:'Active', createdDate:'2026-02-01', lastLogin:null},
      {id:'STU-0006', name:'Peter Ikechukwu Obi', email:'peter.ikechukwu@fpaedu.ng', matric:'FPA/SW/23/2-0027', password:'student123', role:'student', department:'DEPT-0002', level:'HND2', status:'Active', createdDate:'2026-02-01', lastLogin:null}
    ];
    const sessions = [
      {id:'S-0001', courseId:'CRS-0001', date:'2026-07-08', time:'09:00', venue:'Hall A', invigilatorId:'INV-0001', status:'Scheduled'},
      {id:'S-0002', courseId:'CRS-0002', date:'2026-07-08', time:'13:00', venue:'Hall B', invigilatorId:'INV-0002', status:'Scheduled'},
      {id:'S-0003', courseId:'CRS-0003', date:'2026-07-09', time:'09:00', venue:'Hall A', invigilatorId:'INV-0003', status:'Scheduled'},
      {id:'S-0004', courseId:'CRS-0004', date:'2026-06-30', time:'09:00', venue:'Hall C', invigilatorId:'INV-0004', status:'Completed'}
    ];
    const exams = [
      {id:'EXAM-0001', sessionId:'S-0001', durationMinutes:15, status:'Published', questions:[
        {id:'EXAM-0001-Q1', text:'Which data structure follows a Last-In-First-Out (LIFO) order?', options:['Queue','Stack','Array','Graph'], correct:1},
        {id:'EXAM-0001-Q2', text:'What is the worst-case time complexity of binary search on a sorted array?', options:['O(n)','O(log n)','O(n log n)','O(1)'], correct:1},
        {id:'EXAM-0001-Q3', text:'Which of these is not a linear data structure?', options:['Linked list','Stack','Tree','Queue'], correct:2},
        {id:'EXAM-0001-Q4', text:'A hash table is primarily optimised for fast:', options:['Sequential access','Sorting','Key-based lookup','Recursion'], correct:2},
        {id:'EXAM-0001-Q5', text:'Which sorting algorithm has the best average-case time complexity?', options:['Bubble sort','Merge sort','Selection sort','Insertion sort'], correct:1}
      ]}
    ];
    const cases = [
      {id:'EMD-2026-0011', studentId:'STU-0003', sessionId:'S-0004', reportedByUserId:'INV-0004', reportedByName:'Mr Suleiman Bako', date:'2026-06-30', description:'Handwritten notes found concealed inside calculator case during CSC 201.', evidence:'Physical item seized', severity:'High', status:'Resolved', action:'Warning letter issued; script cancelled for the affected paper.'},
      {id:'EMD-2026-0012', studentId:'STU-0006', sessionId:'S-0004', reportedByUserId:'INV-0004', reportedByName:'Mr Suleiman Bako', date:'2026-06-30', description:'Signal exchange with adjacent candidate observed on two occasions.', evidence:'Invigilator observation', severity:'Medium', status:'Under Review', action:''},
      {id:'EMD-2026-0013', studentId:'STU-0004', sessionId:'S-0004', reportedByUserId:'INV-0004', reportedByName:'Mr Suleiman Bako', date:'2026-05-14', description:'Alleged whispering to neighbouring candidate; reviewed against hall recording.', evidence:'CCTV review', severity:'Low', status:'Dismissed', action:'No infraction found on review; record cleared.'},
      {id:'EMD-2026-0014', studentId:'STU-0002', sessionId:'S-0002', reportedByUserId:'INV-0002', reportedByName:'Mr Femi Oladele', date:'2026-04-02', description:'Unauthorised phone found in bag beside candidate, powered off.', evidence:'Physical item seized', severity:'Medium', status:'Resolved', action:'Formal caution recorded; parent/guardian notified.'},
      {id:'EMD-2026-0015', studentId:'STU-0005', sessionId:'S-0002', reportedByUserId:'INV-0003', reportedByName:'Mrs Grace Iheanacho', date:'2026-02-19', description:'Multiple unexplained absences from seat during CBT session.', evidence:'System login trail', severity:'High', status:'Pending', action:''}
    ];
    const notifications = [
      {id:'NOTI-0001', target:'all', message:'Welcome to the Examination Malpractice Detection & Management System.', date:'2026-01-10T09:00:00.000Z', read:false}
    ];

    saveDepartments(depts);
    saveCourses(courses);
    saveUsers(users);
    saveSessions(sessions);
    saveExams(exams);
    saveResults([]);
    saveCases(cases);
    saveNotifications(notifications);
    saveSettings({});

    // pre-set id sequence so future admin-created records don't collide with seed IDs
    S.writeRaw(K.ID_SEQ, {
      ADM:1, INV:4, STU:6, DEPT:2, CRS:4, S:4, EXAM:1, RES:0,
      'EMD-2026':15, NOTI:1
    });

    S.writeRaw(K.INIT_FLAG, true);
  }

  function init(){
    if(!isInitialized()){
      seed();
    }
  }

  function resetToSeed(){
    S.clearAllAppKeys();
    seed();
  }

  return {
    init, resetToSeed, isInitialized,
    getUsers, saveUsers, findUser, findUserByIdentifier, getStudents, getInvigilators, getAdmins,
    addUser, updateUser, deleteUser,
    getDepartments, saveDepartments, findDepartment, addDepartment, deleteDepartment,
    getCourses, saveCourses, findCourse, addCourse, updateCourse, deleteCourse,
    getSessions, saveSessions, findSession, addSession, updateSession, deleteSession,
    getExams, saveExams, findExam, findExamBySession, addExam, updateExam, setExamPublished,
    addQuestion, updateQuestion, deleteQuestion, deleteExam,
    getResults, saveResults, addResult,
    getCases, saveCases, findCase, addCase, updateCase,
    getNotifications, getNotificationsFor, addNotification, markAllRead,
    getSettings, saveSettings
  };
})();

/* ============================================================
   ADMIN
   All registry/admin screens. Every mutation goes through
   App.DB, then re-renders from the DB so the UI can never drift
   from what is actually persisted.
   ============================================================ */
App.Admin = (function(){
  const DB = App.DB, U = App.Utils, C = App.Components;

  /* ---------------- OVERVIEW ---------------- */
  function renderOverview(){
    const students = DB.getStudents();
    const sessions = DB.getSessions();
    const cases = DB.getCases();
    const flagged = cases.filter(c => c.status==='Pending' || c.status==='Under Review').length;
    const resolved = cases.filter(c => c.status==='Resolved').length;
    const activeSessions = sessions.filter(s => s.status==='Scheduled').length;
    const recent = [...cases].sort((a,b)=> b.date.localeCompare(a.date)).slice(0,5);

    return `
    <div class="stat-grid">
      ${C.statCard('Enrolled students', students.length, DB.getDepartments().length + ' departments', 'navy')}
      ${C.statCard('Scheduled sessions', activeSessions, sessions.length + ' total on record', 'gold')}
      ${C.statCard('Cases needing action', flagged, 'Pending or under review', 'red')}
      ${C.statCard('Cases resolved', resolved, 'of ' + cases.length + ' total cases', 'green')}
    </div>
    <div class="grid-2">
      <div class="panel">
        ${C.panelHead('Recently reported cases', 'Latest entries across all halls', '<button class="btn btn-ghost btn-sm" onclick="App.Router.navigate(\'cases\')">View all</button>')}
        <div class="panel-body pad0">
          ${C.table(['Case','Student','Date','Status'], recent.map(cs=>{
            const st = DB.findUser(cs.studentId);
            return '<tr class="clickable" onclick="App.Admin.openCase(\''+cs.id+'\')"><td class="case-id">'+cs.id+'</td><td>'+U.esc(st?st.name:cs.studentId)+'</td><td>'+U.fmtDate(cs.date)+'</td><td>'+C.stamp(cs.status)+'</td></tr>';
          }), 'No cases reported yet.')}
        </div>
      </div>
      <div class="panel">
        ${C.panelHead('Case severity mix', 'Share of all reported cases')}
        <div class="panel-body">${C.severityBars(cases)}</div>
      </div>
    </div>`;
  }

  /* ---------------- SESSIONS ---------------- */
  function renderSessions(){
    const sessions = DB.getSessions();
    const courses = DB.getCourses();
    const invigilators = DB.getInvigilators();
    return `
    <div class="panel">
      ${C.panelHead('Examination sessions', sessions.length + ' sessions on record', '<button class="btn btn-primary btn-sm" onclick="App.Admin.openSessionModal()">+ New session</button>')}
      <div class="panel-body pad0">
        ${C.table(['Session','Course','Date','Venue','Invigilator','Status',''], sessions.map(s=>{
          const course = DB.findCourse(s.courseId);
          const inv = DB.findUser(s.invigilatorId);
          return '<tr><td class="mono">'+s.id+'</td>' +
            '<td><b>'+U.esc(course?course.code:'—')+'</b><br><span style="color:var(--ink-soft); font-size:11.5px;">'+U.esc(course?course.title:'')+'</span></td>' +
            '<td>'+U.fmtDate(s.date)+', '+U.esc(s.time)+'</td>' +
            '<td>'+U.esc(s.venue)+'</td>' +
            '<td>'+U.esc(inv?inv.name:'—')+'</td>' +
            '<td>'+C.stamp(s.status)+'</td>' +
            '<td><button class="btn btn-ghost btn-sm" onclick="App.Admin.openSessionModal(\''+s.id+'\')">Edit</button></td></tr>';
        }), 'No exam sessions yet — create one to get started.')}
      </div>
    </div>`;
  }
  function openSessionModal(sessionId){
    const s = sessionId ? DB.findSession(sessionId) : null;
    const courses = DB.getCourses();
    const invigilators = DB.getInvigilators();
    if(!courses.length){ U.toast('Add a course before creating a session.', 'error'); return; }
    const body = `
      <div class="form-grid">
        <div class="field full"><label>Course</label>
          <select id="sm-course">${courses.map(c=>'<option value="'+c.id+'" '+(s&&s.courseId===c.id?'selected':'')+'>'+U.esc(c.code+' — '+c.title)+'</option>').join('')}</select>
        </div>
        <div class="field"><label>Date</label><input type="date" id="sm-date" value="${s?s.date:''}"></div>
        <div class="field"><label>Time</label><input type="time" id="sm-time" value="${s?s.time:''}"></div>
        <div class="field"><label>Venue</label><input type="text" id="sm-venue" placeholder="e.g. Hall B" value="${s?U.esc(s.venue):''}"></div>
        <div class="field"><label>Invigilator</label>
          <select id="sm-invig">${invigilators.map(i=>'<option value="'+i.id+'" '+(s&&s.invigilatorId===i.id?'selected':'')+'>'+U.esc(i.name)+'</option>').join('')}</select>
        </div>
        ${s ? `<div class="field"><label>Status</label>
          <select id="sm-status">${Object.values(App.SESSION_STATUS).map(v=>'<option '+(s.status===v?'selected':'')+'>'+v+'</option>').join('')}</select>
        </div>` : ''}
      </div>`;
    const foot = `<button class="btn btn-ghost" onclick="App.Components.closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="App.Admin.saveSession(${s?"'"+s.id+"'":'null'})">${s?'Save changes':'Create session'}</button>`;
    C.showModal(s ? 'Edit exam session' : 'New exam session', body, foot);
  }
  function saveSession(sessionId){
    const courseId = document.getElementById('sm-course').value;
    const date = document.getElementById('sm-date').value;
    const time = document.getElementById('sm-time').value;
    const venue = document.getElementById('sm-venue').value.trim();
    const invigilatorId = document.getElementById('sm-invig').value;
    if(!date || !time || !venue){ U.toast('Please fill in date, time and venue.', 'error'); return; }
    if(sessionId){
      const statusEl = document.getElementById('sm-status');
      DB.updateSession(sessionId, { courseId, date, time, venue, invigilatorId, status: statusEl ? statusEl.value : undefined });
      U.toast('Session ' + sessionId + ' updated.');
    } else {
      const s = DB.addSession({ courseId, date, time, venue, invigilatorId });
      U.toast('Exam session ' + s.id + ' created.');
    }
    C.closeModal();
    App.Router.navigate('sessions');
  }

  /* ---------------- CBT QUESTION BANK ---------------- */
  function renderAdminExams(){
    const sessions = DB.getSessions();
    return `
    <div class="panel">
      ${C.panelHead('Computer-based test question bank', 'Attach a question set to each exam session')}
      <div class="panel-body pad0">
        ${C.table(['Session','Course','Date','Questions','Duration','Status',''], sessions.map(s=>{
          const exam = DB.findExamBySession(s.id);
          const course = DB.findCourse(s.courseId);
          const qCount = exam ? exam.questions.length : 0;
          return '<tr><td class="mono">'+s.id+'</td>' +
            '<td><b>'+U.esc(course?course.code:'—')+'</b><br><span style="color:var(--ink-soft); font-size:11.5px;">'+U.esc(course?course.title:'')+'</span></td>' +
            '<td>'+U.fmtDate(s.date)+'</td>' +
            '<td>'+(qCount ? qCount+' question'+(qCount===1?'':'s') : '<span style="color:var(--ink-faint);">Not configured</span>')+'</td>' +
            '<td>'+(exam ? exam.durationMinutes+' min' : '—')+'</td>' +
            '<td>'+(exam ? C.stamp(exam.status) : '—')+'</td>' +
            '<td><button class="btn btn-ghost btn-sm" onclick="App.Admin.openExamBuilder(\''+s.id+'\')">'+(exam?'Manage exam':'Create exam')+'</button></td></tr>';
        }), 'No exam sessions to attach a test to yet.')}
      </div>
    </div>`;
  }
  function openExamBuilder(sessionId){
    App.State.selectedSessionId = sessionId;
    let exam = DB.findExamBySession(sessionId);
    if(!exam) exam = DB.addExam({ sessionId, durationMinutes:30, status:'Draft', questions:[] });
    renderExamDrawer();
  }
  function renderExamDrawer(){
    const exam = DB.findExamBySession(App.State.selectedSessionId);
    const sess = DB.findSession(App.State.selectedSessionId);
    const course = DB.findCourse(sess.courseId);
    const html = `
      <div class="drawer-head">
        <div><h3>${U.esc(course?course.code:'')}</h3>
          <div style="font-size:12px; color:var(--ink-soft); margin-top:3px;">${U.esc(course?course.title:'')} &middot; ${U.fmtDate(sess.date)}</div>
        </div>
        <button class="close-x" onclick="App.Components.closeDrawer(); App.Router.navigate('admin-exams');">&times;</button>
      </div>
      <div class="drawer-body">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
          ${C.stamp(exam.status)}
          <button class="btn ${exam.status==='Published'?'btn-danger-outline':'btn-gold'} btn-sm" onclick="App.Admin.toggleExamPublish('${exam.id}')">${exam.status==='Published' ? 'Unpublish' : 'Publish to students'}</button>
        </div>
        <div class="field" style="display:flex; align-items:flex-end; gap:10px;">
          <div style="flex:1;"><label>Duration (minutes)</label><input type="number" id="exam-duration" min="5" max="180" value="${exam.durationMinutes}"></div>
          <button class="btn btn-ghost btn-sm" onclick="App.Admin.saveExamDuration('${exam.id}')">Save</button>
        </div>

        <label class="section-label">Questions (${exam.questions.length})</label>
        ${exam.questions.length === 0 ? '<div style="color:var(--ink-faint); font-size:12.5px; padding:10px 0;">No questions added yet.</div>' : exam.questions.map((q,i)=>`
          <div class="note-block" style="margin-top:${i===0?'0':'8px'};">
            <div style="display:flex; justify-content:space-between; gap:10px;">
              <b style="color:var(--ink); font-size:12.5px;">${i+1}. ${U.esc(q.text)}</b>
              <button class="close-x" style="font-size:15px;" onclick="App.Admin.deleteQuestion('${exam.id}','${q.id}')" title="Delete question">&times;</button>
            </div>
            <ul style="margin:8px 0 0 0; padding-left:18px;">
              ${q.options.map((o,oi)=>'<li style="color:'+(oi===q.correct?'var(--green)':'var(--ink-soft)')+'; font-weight:'+(oi===q.correct?'600':'400')+';">'+U.esc(o)+(oi===q.correct?' &nbsp;&#10003;':'')+'</li>').join('')}
            </ul>
          </div>
        `).join('')}

        <label class="section-label">Add a question</label>
        <div class="field"><label>Question text</label><textarea id="eq-text" rows="2"></textarea></div>
        <div class="field"><label>Option 1</label><input type="text" id="eq-opt0"></div>
        <div class="field"><label>Option 2</label><input type="text" id="eq-opt1"></div>
        <div class="field"><label>Option 3</label><input type="text" id="eq-opt2"></div>
        <div class="field"><label>Option 4</label><input type="text" id="eq-opt3"></div>
        <div class="field"><label>Correct option</label>
          <select id="eq-correct"><option value="0">Option 1</option><option value="1">Option 2</option><option value="2">Option 3</option><option value="3">Option 4</option></select>
        </div>
        <button class="btn btn-primary btn-sm" onclick="App.Admin.addQuestion('${exam.id}')">Add question</button>
      </div>
      <div class="drawer-foot"><button class="btn btn-ghost" onclick="App.Components.closeDrawer(); App.Router.navigate('admin-exams');">Done</button></div>
    `;
    C.showDrawer(html);
  }
  function saveExamDuration(examId){
    const v = parseInt(document.getElementById('exam-duration').value, 10);
    if(!isNaN(v) && v > 0) DB.updateExam(examId, { durationMinutes: v });
    U.toast('Duration updated.');
    renderExamDrawer();
  }
  function toggleExamPublish(examId){
    const exam = DB.findExam(examId);
    if(exam.status === 'Published'){
      DB.setExamPublished(examId, false);
      U.toast('Exam unpublished — students can no longer see it.');
    } else {
      if(!exam.questions.length){ U.toast('Add at least one question before publishing.', 'error'); return; }
      DB.setExamPublished(examId, true);
      U.toast('Exam published — visible to students now.');
    }
    renderExamDrawer();
  }
  function addQuestion(examId){
    const text = document.getElementById('eq-text').value.trim();
    const opts = [0,1,2,3].map(i=>document.getElementById('eq-opt'+i).value.trim());
    if(!text || opts.some(o=>!o)){ U.toast('Fill in the question and all four options.', 'error'); return; }
    DB.addQuestion(examId, { text, options: opts, correct: parseInt(document.getElementById('eq-correct').value,10) });
    U.toast('Question added.');
    renderExamDrawer();
  }
  function deleteQuestion(examId, questionId){
    C.confirmAndRun('Delete this question?', ()=>{ DB.deleteQuestion(examId, questionId); renderExamDrawer(); });
  }

  /* ---------------- CASES ---------------- */
  function renderCases(){
    const filter = App.State.casesFilter;
    const rows = DB.getCases().filter(c => filter==='all' ? true : c.status===filter);
    return `
    <div class="panel">
      ${C.panelHead('Malpractice cases', rows.length + ' of ' + DB.getCases().length + ' shown', `
        <div class="toolbar"><select onchange="App.State.casesFilter=this.value; App.Router.render();">
          <option value="all">All statuses</option>
          <option ${filter==='Pending'?'selected':''}>Pending</option>
          <option ${filter==='Under Review'?'selected':''}>Under Review</option>
          <option ${filter==='Resolved'?'selected':''}>Resolved</option>
          <option ${filter==='Dismissed'?'selected':''}>Dismissed</option>
        </select></div>`)}
      <div class="panel-body pad0">
        ${C.table(['Case','Student','Course','Date','Severity','Status'], rows.map(cs=>{
          const st = DB.findUser(cs.studentId);
          const sess = DB.findSession(cs.sessionId);
          const course = sess ? DB.findCourse(sess.courseId) : null;
          return '<tr class="clickable" onclick="App.Admin.openCase(\''+cs.id+'\')"><td class="case-id">'+cs.id+'</td><td>'+U.esc(st?st.name:cs.studentId)+'</td><td>'+U.esc(course?course.code:'—')+'</td><td>'+U.fmtDate(cs.date)+'</td><td>'+C.sevPill(cs.severity)+'</td><td>'+C.stamp(cs.status)+'</td></tr>';
        }), 'No cases match this filter.')}
      </div>
    </div>`;
  }
  function openCase(caseId){
    App.State.selectedCaseId = caseId;
    const cs = DB.findCase(caseId);
    const st = DB.findUser(cs.studentId);
    const sess = DB.findSession(cs.sessionId);
    const course = sess ? DB.findCourse(sess.courseId) : null;
    const html = `
      <div class="drawer-head">
        <div><div class="case-id" style="font-size:16px;">${cs.id}</div><div style="margin-top:4px;">${C.stamp(cs.status)}</div></div>
        <button class="close-x" onclick="App.Components.closeDrawer()">&times;</button>
      </div>
      <div class="drawer-body">
        <div class="row"><span class="k">Student</span><span class="v">${U.esc(st?st.name:cs.studentId)}</span></div>
        <div class="row"><span class="k">Matric no.</span><span class="v mono">${U.esc(st?st.matric:cs.studentId)}</span></div>
        <div class="row"><span class="k">Department</span><span class="v">${U.esc(st && DB.findDepartment(st.department) ? DB.findDepartment(st.department).name : '—')}</span></div>
        <div class="row"><span class="k">Course</span><span class="v">${U.esc(course ? course.code+' — '+course.title : '—')}</span></div>
        <div class="row"><span class="k">Date reported</span><span class="v">${U.fmtDate(cs.date)}</span></div>
        <div class="row"><span class="k">Reported by</span><span class="v">${U.esc(cs.reportedByName)}</span></div>
        <div class="row"><span class="k">Evidence type</span><span class="v">${U.esc(cs.evidence)}</span></div>
        <div class="row"><span class="k">Severity</span><span class="v">${C.sevPill(cs.severity)}</span></div>
        <div style="margin-top:14px;"><label class="section-label" style="margin:0 0 6px 0;">Incident description</label><div class="note-block">${U.esc(cs.description)}</div></div>
        ${cs.action ? '<div style="margin-top:14px;"><label class="section-label" style="margin:0 0 6px 0;">Disciplinary action on file</label><div class="note-block">'+U.esc(cs.action)+'</div></div>' : ''}
        <div style="margin-top:18px;">
          <label class="section-label" style="margin-bottom:6px; display:block;">Update status</label>
          <select id="case-status-select" style="width:100%; padding:9px 10px; border:1px solid var(--line); border-radius:4px; font-family:inherit; font-size:13px;">
            ${Object.values(App.CASE_STATUS).map(v=>'<option '+(cs.status===v?'selected':'')+'>'+v+'</option>').join('')}
          </select>
        </div>
        <div class="field" style="margin-top:10px;"><label>Disciplinary note (optional)</label><textarea id="case-action-note" rows="3">${U.esc(cs.action||'')}</textarea></div>
      </div>
      <div class="drawer-foot">
        <button class="btn btn-ghost" onclick="App.Components.closeDrawer()">Close</button>
        <button class="btn btn-primary" onclick="App.Admin.saveCaseUpdate()">Save changes</button>
      </div>`;
    C.showDrawer(html);
  }
  function saveCaseUpdate(){
    const status = document.getElementById('case-status-select').value;
    const action = document.getElementById('case-action-note').value.trim();
    DB.updateCase(App.State.selectedCaseId, { status, action });
    C.closeDrawer();
    U.toast('Case ' + App.State.selectedCaseId + ' updated to "' + status + '".');
    App.Router.render();
  }

  /* ---------------- RESULTS ---------------- */
  function renderResults(){
    const results = [...DB.getResults()].sort((a,b)=> b.date.localeCompare(a.date));
    return `
    <div class="panel">
      ${C.panelHead('Computer-based test results', results.length + ' attempts recorded')}
      <div class="panel-body pad0">
        ${C.table(['Student','Course','Date','Score','Outcome'], results.map(r=>{
          const st = DB.findUser(r.studentId);
          const sess = DB.findSession(r.sessionId);
          const course = sess ? DB.findCourse(sess.courseId) : null;
          const pct = Math.round((r.score/r.total)*100);
          return '<tr><td>'+U.esc(st?st.name:r.studentId)+'</td><td>'+U.esc(course?course.code:'—')+'</td><td>'+U.fmtDate(r.date)+'</td><td class="mono">'+r.score+'/'+r.total+' ('+pct+'%)</td><td>'+(r.auto?'<span style="color:var(--ink-faint); font-size:11.5px;">Auto-submitted</span>':'Completed')+'</td></tr>';
        }), 'No computer-based tests have been completed yet.')}
      </div>
    </div>`;
  }

  /* ---------------- STUDENTS ---------------- */
  function renderStudents(){
    const students = DB.getStudents();
    return `
    <div class="panel">
      ${C.panelHead('Students', students.length + ' enrolled', '<button class="btn btn-primary btn-sm" onclick="App.Admin.openUserModal(\'student\')">+ Add student</button>')}
      <div class="panel-body pad0">
        ${C.table(['Matric no.','Name','Department','Level','Status',''], students.map(s=>{
          const dept = DB.findDepartment(s.department);
          return '<tr><td class="mono">'+U.esc(s.matric)+'</td><td>'+U.esc(s.name)+'</td><td>'+U.esc(dept?dept.name:'—')+'</td><td>'+U.esc(s.level)+'</td><td>'+C.stamp(s.status)+'</td>' +
            '<td style="white-space:nowrap;"><button class="btn btn-ghost btn-sm" onclick="App.Admin.openUserModal(\'student\',\''+s.id+'\')">Edit</button> ' +
            '<button class="btn btn-ghost btn-sm" onclick="App.Admin.toggleUserStatus(\''+s.id+'\')">'+(s.status==='Active'?'Disable':'Enable')+'</button> ' +
            '<button class="btn btn-danger-outline btn-sm" onclick="App.Admin.deleteUserConfirm(\''+s.id+'\')">Delete</button></td></tr>';
        }), 'No students enrolled yet.')}
      </div>
    </div>`;
  }

  /* ---------------- INVIGILATORS ---------------- */
  function renderInvigilators(){
    const invigilators = DB.getInvigilators();
    return `
    <div class="panel">
      ${C.panelHead('Invigilators', invigilators.length + ' on roster', '<button class="btn btn-primary btn-sm" onclick="App.Admin.openUserModal(\'invigilator\')">+ Add invigilator</button>')}
      <div class="panel-body pad0">
        ${C.table(['Staff ID','Name','Department','Status',''], invigilators.map(i=>{
          const dept = DB.findDepartment(i.department);
          return '<tr><td class="mono">'+U.esc(i.staffId)+'</td><td>'+U.esc(i.name)+'</td><td>'+U.esc(dept?dept.name:'—')+'</td><td>'+C.stamp(i.status)+'</td>' +
            '<td style="white-space:nowrap;"><button class="btn btn-ghost btn-sm" onclick="App.Admin.openUserModal(\'invigilator\',\''+i.id+'\')">Edit</button> ' +
            '<button class="btn btn-ghost btn-sm" onclick="App.Admin.toggleUserStatus(\''+i.id+'\')">'+(i.status==='Active'?'Disable':'Enable')+'</button> ' +
            '<button class="btn btn-danger-outline btn-sm" onclick="App.Admin.deleteUserConfirm(\''+i.id+'\')">Delete</button></td></tr>';
        }), 'No invigilators on the roster yet.')}
      </div>
    </div>`;
  }

  /* shared add/edit modal for students + invigilators */
  function openUserModal(role, userId){
    const u = userId ? DB.findUser(userId) : null;
    const depts = DB.getDepartments();
    const isStudent = role === 'student';
    const body = `
      <div class="field"><label>Full name</label><input type="text" id="um-name" value="${u?U.esc(u.name):''}"></div>
      <div class="field"><label>Email</label><input type="email" id="um-email" value="${u?U.esc(u.email):''}"></div>
      <div class="field"><label>${isStudent?'Matric number':'Staff ID'}</label><input type="text" id="um-idfield" value="${u?U.esc(isStudent?u.matric:u.staffId):''}" placeholder="${isStudent?'e.g. FPA/CS/25/1-0001':'e.g. INV-005'}"></div>
      <div class="form-grid">
        <div class="field"><label>Department</label>
          <select id="um-dept">${depts.map(d=>'<option value="'+d.id+'" '+(u&&u.department===d.id?'selected':'')+'>'+U.esc(d.name)+'</option>').join('')}</select>
        </div>
        ${isStudent ? `<div class="field"><label>Level</label><input type="text" id="um-level" placeholder="HND1" value="${u?U.esc(u.level):''}"></div>` : '<div></div>'}
      </div>
      <div class="field"><label>${u?'Reset password (leave blank to keep current)':'Temporary password'}</label><input type="text" id="um-password" placeholder="${u?'••••••••':'e.g. student123'}"></div>
    `;
    const foot = `<button class="btn btn-ghost" onclick="App.Components.closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="App.Admin.saveUser('${role}'${u?",'"+u.id+"'":''})">${u?'Save changes':'Add '+role}</button>`;
    C.showModal((u?'Edit ':'Add ') + (isStudent?'student':'invigilator'), body, foot);
  }
  function saveUser(role, userId){
    const name = document.getElementById('um-name').value.trim();
    const email = document.getElementById('um-email').value.trim();
    const idField = document.getElementById('um-idfield').value.trim();
    const department = document.getElementById('um-dept').value;
    const levelEl = document.getElementById('um-level');
    const password = document.getElementById('um-password').value.trim();

    if(!name || !email || !idField){ U.toast('Please fill in all required fields.', 'error'); return; }
    if(!U.isValidEmail(email)){ U.toast('Please enter a valid email address.', 'error'); return; }

    const existing = DB.findUserByIdentifier(email) || DB.findUserByIdentifier(idField);
    if(existing && existing.id !== userId){ U.toast('Another user already uses that email or ID.', 'error'); return; }

    if(userId){
      const patch = { name, email, department };
      if(role==='student'){ patch.matric = idField; patch.level = levelEl ? levelEl.value.trim() : DB.findUser(userId).level; }
      else patch.staffId = idField;
      if(password) patch.password = password;
      DB.updateUser(userId, patch);
      U.toast('Details updated.');
    } else {
      if(!password){ U.toast('Please set a temporary password.', 'error'); return; }
      const newUser = { name, email, department, password, role };
      if(role==='student'){ newUser.matric = idField; newUser.level = levelEl ? levelEl.value.trim() : ''; }
      else newUser.staffId = idField;
      DB.addUser(newUser);
      U.toast((role==='student'?'Student':'Invigilator') + ' added — they can now log in.');
    }
    C.closeModal();
    App.Router.navigate(role==='student' ? 'students' : 'invigilators');
  }
  function toggleUserStatus(userId){
    const u = DB.findUser(userId);
    const next = u.status === 'Active' ? 'Disabled' : 'Active';
    C.confirmAndRun((next==='Disabled' ? 'Disable' : 'Re-enable') + ' ' + u.name + '\'s account?', ()=>{
      DB.updateUser(userId, { status: next });
      U.toast(u.name + ' is now ' + next.toLowerCase() + '.');
      App.Router.render();
    });
  }
  function deleteUserConfirm(userId){
    const u = DB.findUser(userId);
    C.confirmAndRun('Permanently delete ' + u.name + '? This cannot be undone.', ()=>{
      DB.deleteUser(userId);
      U.toast(u.name + ' was removed.');
      App.Router.render();
    });
  }

  /* ---------------- COURSES & DEPARTMENTS ---------------- */
  function renderCourses(){
    const depts = DB.getDepartments();
    const courses = DB.getCourses();
    return `
    <div class="grid-2">
      <div class="panel">
        ${C.panelHead('Departments', depts.length + ' on record', '<button class="btn btn-primary btn-sm" onclick="App.Admin.openDeptModal()">+ Add department</button>')}
        <div class="panel-body pad0">
          ${C.table(['Name',''], depts.map(d=>'<tr><td>'+U.esc(d.name)+'</td><td><button class="btn btn-danger-outline btn-sm" onclick="App.Admin.deleteDeptConfirm(\''+d.id+'\')">Delete</button></td></tr>'), 'No departments yet.')}
        </div>
      </div>
      <div class="panel">
        ${C.panelHead('Courses', courses.length + ' on record', '<button class="btn btn-primary btn-sm" onclick="App.Admin.openCourseModal()">+ Add course</button>')}
        <div class="panel-body pad0">
          ${C.table(['Code','Title','Department','Level',''], courses.map(c=>{
            const dept = DB.findDepartment(c.departmentId);
            return '<tr><td class="mono">'+U.esc(c.code)+'</td><td>'+U.esc(c.title)+'</td><td>'+U.esc(dept?dept.name:'—')+'</td><td>'+U.esc(c.level)+'</td>' +
              '<td><button class="btn btn-ghost btn-sm" onclick="App.Admin.openCourseModal(\''+c.id+'\')">Edit</button></td></tr>';
          }), 'No courses yet.')}
        </div>
      </div>
    </div>`;
  }
  function openDeptModal(){
    C.showModal('Add department', '<div class="field"><label>Department name</label><input type="text" id="dm-name" placeholder="e.g. Mass Communication"></div>',
      '<button class="btn btn-ghost" onclick="App.Components.closeModal()">Cancel</button><button class="btn btn-primary" onclick="App.Admin.saveDepartment()">Add department</button>');
  }
  function saveDepartment(){
    const name = document.getElementById('dm-name').value.trim();
    if(!name){ U.toast('Please enter a department name.', 'error'); return; }
    DB.addDepartment({ name });
    C.closeModal();
    U.toast('Department added.');
    App.Router.navigate('courses');
  }
  function deleteDeptConfirm(id){
    if(DB.getCourses().some(c=>c.departmentId===id)){ U.toast('Move or delete this department\'s courses first.', 'error'); return; }
    C.confirmAndRun('Delete this department?', ()=>{ DB.deleteDepartment(id); App.Router.render(); });
  }
  function openCourseModal(courseId){
    const c = courseId ? DB.findCourse(courseId) : null;
    const depts = DB.getDepartments();
    if(!depts.length){ U.toast('Add a department first.', 'error'); return; }
    const body = `
      <div class="field"><label>Course code</label><input type="text" id="cm-code" placeholder="e.g. CSC 310" value="${c?U.esc(c.code):''}"></div>
      <div class="field"><label>Course title</label><input type="text" id="cm-title" value="${c?U.esc(c.title):''}"></div>
      <div class="form-grid">
        <div class="field"><label>Department</label><select id="cm-dept">${depts.map(d=>'<option value="'+d.id+'" '+(c&&c.departmentId===d.id?'selected':'')+'>'+U.esc(d.name)+'</option>').join('')}</select></div>
        <div class="field"><label>Level</label><input type="text" id="cm-level" placeholder="HND1" value="${c?U.esc(c.level):''}"></div>
      </div>`;
    const foot = `<button class="btn btn-ghost" onclick="App.Components.closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="App.Admin.saveCourse(${c?"'"+c.id+"'":'null'})">${c?'Save changes':'Add course'}</button>`;
    C.showModal(c?'Edit course':'Add course', body, foot);
  }
  function saveCourse(courseId){
    const code = document.getElementById('cm-code').value.trim();
    const title = document.getElementById('cm-title').value.trim();
    const departmentId = document.getElementById('cm-dept').value;
    const level = document.getElementById('cm-level').value.trim();
    if(!code || !title || !level){ U.toast('Please fill in all fields.', 'error'); return; }
    if(courseId) DB.updateCourse(courseId, { code, title, departmentId, level });
    else DB.addCourse({ code, title, departmentId, level });
    C.closeModal();
    U.toast('Course saved.');
    App.Router.navigate('courses');
  }

  /* ---------------- ANALYTICS ---------------- */
  function renderAnalytics(){
    const cases = DB.getCases();
    const now = new Date();
    const months = [];
    for(let i=5;i>=0;i--){
      const d = new Date(now.getFullYear(), now.getMonth()-i, 1);
      months.push({ key: d.toISOString().slice(0,7), label: d.toLocaleDateString('en-GB',{month:'short'}) });
    }
    const counts = months.map(m => cases.filter(c=>c.date.startsWith(m.key)).length);
    const maxCount = Math.max(...counts, 1);
    return `
    <div class="grid-2">
      <div class="panel">
        ${C.panelHead('Cases reported by month', months[0].label + ' – ' + months[months.length-1].label)}
        <div class="panel-body">
          <div class="bars">${counts.map((v,i)=>'<div class="bar-col"><div class="bar" style="height:'+Math.max((v/maxCount)*100,4)+'%;"><span class="val">'+v+'</span></div><div class="bar-label">'+months[i].label+'</div></div>').join('')}</div>
        </div>
      </div>
      <div class="panel">${C.panelHead('Severity breakdown', 'All-time distribution')}<div class="panel-body">${C.severityBars(cases)}</div></div>
    </div>
    <div class="panel">
      ${C.panelHead('Status distribution', 'Where every case currently stands')}
      <div class="panel-body">
        <div class="stat-grid" style="margin-bottom:0;">
          ${Object.values(App.CASE_STATUS).map(s => C.statCard(s, cases.filter(c=>c.status===s).length)).join('')}
        </div>
      </div>
    </div>`;
  }

  /* ---------------- SETTINGS ---------------- */
  function renderSettings(){
    const s = DB.getSettings();
    return `
    <div class="panel" style="max-width:560px;">
      ${C.panelHead('Institution & system settings', 'Applies across every account immediately')}
      <div class="panel-body">
        <div class="field"><label>Institution name</label><input type="text" id="set-institution" value="${U.esc(s.institutionName)}"></div>
        <div class="form-grid">
          <div class="field"><label>Tab-switch warnings before auto-report</label><input type="number" min="1" max="10" id="set-threshold" value="${s.violationThreshold}"></div>
          <div class="field"><label>Monitored hall seats</label><input type="number" min="4" max="60" id="set-seats" value="${s.hallSeats}"></div>
        </div>
        <button class="btn btn-primary" onclick="App.Admin.saveSettings()">Save settings</button>
      </div>
    </div>
    <div class="panel" style="max-width:560px;">
      ${C.panelHead('Demo data', 'For project defence / repeat demonstrations only')}
      <div class="panel-body">
        <p style="font-size:12.5px; color:var(--ink-soft); line-height:1.6; margin-top:0;">This wipes everything currently stored in this browser and restores the original seed data (students, invigilators, sessions, cases). Use this between demo runs.</p>
        <button class="btn btn-danger-outline" onclick="App.Admin.resetDemoData()">Reset to demo data</button>
      </div>
    </div>`;
  }
  function saveSettings(){
    const institutionName = document.getElementById('set-institution').value.trim();
    const violationThreshold = parseInt(document.getElementById('set-threshold').value,10) || 3;
    const hallSeats = parseInt(document.getElementById('set-seats').value,10) || 24;
    DB.saveSettings({ institutionName, violationThreshold, hallSeats });
    App.Main.applyBranding();
    U.toast('Settings saved.');
  }
  function resetDemoData(){
    C.confirmAndRun('This will erase all current data in this browser and restore the demo dataset. Continue?', ()=>{
      DB.resetToSeed();
      U.toast('Demo data restored. Signing out…');
      setTimeout(()=>{ App.Main.logout(); }, 900);
    });
  }

  App.Router.register('overview', renderOverview);
  App.Router.register('sessions', renderSessions);
  App.Router.register('admin-exams', renderAdminExams);
  App.Router.register('cases', renderCases);
  App.Router.register('results', renderResults);
  App.Router.register('students', renderStudents);
  App.Router.register('invigilators', renderInvigilators);
  App.Router.register('courses', renderCourses);
  App.Router.register('analytics', renderAnalytics);
  App.Router.register('settings', renderSettings);

  return {
    openSessionModal, saveSession,
    openExamBuilder, saveExamDuration, toggleExamPublish, addQuestion, deleteQuestion,
    openCase, saveCaseUpdate,
    openUserModal, saveUser, toggleUserStatus, deleteUserConfirm,
    openDeptModal, saveDepartment, deleteDeptConfirm, openCourseModal, saveCourse,
    saveSettings, resetDemoData
  };
})();

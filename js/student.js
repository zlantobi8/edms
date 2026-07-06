/* ============================================================
   STUDENT
   Every screen here is scoped to App.State.currentUser — a
   student can never see another student's record because
   nothing is fetched by anything other than their own id.
   ============================================================ */
App.Student = (function(){
  const DB = App.DB, U = App.Utils, C = App.Components;

  function renderSchedule(){
    const sessions = [...DB.getSessions()].sort((a,b)=> a.date.localeCompare(b.date));
    return `
    <div class="panel">
      ${C.panelHead('Your examination schedule', 'All sessions on the current timetable')}
      <div class="panel-body pad0">
        ${C.table(['Course','Date','Venue','Status'], sessions.map(s=>{
          const course = DB.findCourse(s.courseId);
          return '<tr><td><b>'+U.esc(course?course.code:'—')+'</b><br><span style="color:var(--ink-soft); font-size:11.5px;">'+U.esc(course?course.title:'')+'</span></td><td>'+U.fmtDate(s.date)+', '+U.esc(s.time)+'</td><td>'+U.esc(s.venue)+'</td><td>'+C.stamp(s.status)+'</td></tr>';
        }), 'No examination sessions have been scheduled yet.')}
      </div>
    </div>`;
  }

  function renderRecord(){
    const me = App.State.currentUser;
    const cases = DB.getCases().filter(c => c.studentId === me.id);
    return `
    <div class="panel">
      ${C.panelHead('Integrity record — ' + me.name, me.matric)}
      <div class="panel-body">
        ${cases.length === 0 ? `
          <div class="clean-record">
            <div class="ico">&#10003;</div>
            <h3 style="margin-bottom:6px;">No cases on file</h3>
            <p style="font-size:13px; margin:0;">There are no reported malpractice cases linked to your matric number.</p>
          </div>` : C.table(['Case','Date','Status'], cases.map(c=>'<tr><td class="case-id">'+c.id+'</td><td>'+U.fmtDate(c.date)+'</td><td>'+C.stamp(c.status)+'</td></tr>'))}
      </div>
    </div>`;
  }

  function renderGuidelines(){
    const settings = DB.getSettings();
    const items = [
      {t:'No unauthorised materials', d:'Do not bring notes, phones, or any electronic device into the examination hall unless expressly permitted for the paper.'},
      {t:'Remain in your assigned seat', d:'Leaving your seat without permission, or exchanging materials with another candidate, is treated as misconduct.'},
      {t:'No impersonation', d:'Sitting an examination on behalf of another candidate, or allowing someone to sit for you, leads to immediate disqualification.'},
      {t:'Report faults, do not self-correct scripts', d:'Alert an invigilator immediately if you notice an error on your script or question paper.'},
      {t:'Monitoring is in effect', d:'Halls used for computer-based tests are monitored for unusual activity as part of the examination integrity system. Leaving the test tab is recorded automatically.'}
    ];
    return `
    <div class="panel">
      ${C.panelHead('Conduct expected of every candidate', settings.institutionName + ' examination policy')}
      <div class="panel-body">
        ${items.map((it,i)=>'<div class="guideline-item"><div class="guideline-num">'+String(i+1).padStart(2,'0')+'</div><div><h4>'+U.esc(it.t)+'</h4><p>'+U.esc(it.d)+'</p></div></div>').join('')}
      </div>
    </div>`;
  }

  function renderCbtList(){
    const me = App.State.currentUser;
    const published = DB.getExams().filter(e => e.status === 'Published' && e.questions.length > 0);
    const myResults = DB.getResults().filter(r => r.studentId === me.id);
    const attemptedExamIds = new Set(myResults.map(r=>r.examId));
    return `
    <div class="info-box">Leaving this tab during a live test is recorded. ${DB.getSettings().violationThreshold} warnings within one attempt files an automatic report to the examination office and ends the test.</div>
    <div class="panel">
      ${C.panelHead('Available computer-based tests', 'Published by the registry')}
      <div class="panel-body pad0">
        ${C.table(['Course','Date','Questions','Duration',''], published.map(exam=>{
          const sess = DB.findSession(exam.sessionId);
          const course = sess ? DB.findCourse(sess.courseId) : null;
          const done = attemptedExamIds.has(exam.id);
          return '<tr><td><b>'+U.esc(course?course.code:'—')+'</b><br><span style="color:var(--ink-soft); font-size:11.5px;">'+U.esc(course?course.title:'')+'</span></td>' +
            '<td>'+(sess?U.fmtDate(sess.date):'—')+'</td><td>'+exam.questions.length+'</td><td>'+exam.durationMinutes+' min</td>' +
            '<td>'+(done ? '<span style="color:var(--ink-faint); font-size:12px;">Completed</span>' : '<button class="btn btn-primary btn-sm" onclick="App.CBT.startCbt(\''+exam.id+'\')">Start exam</button>')+'</td></tr>';
        }), 'No computer-based test has been published yet. Check back closer to your exam date.')}
      </div>
    </div>
    ${myResults.length ? `
    <div class="panel">
      ${C.panelHead('Your past attempts', 'Scores from tests you have completed')}
      <div class="panel-body pad0">
        ${C.table(['Course','Date','Score'], myResults.map(r=>{
          const sess = DB.findSession(r.sessionId);
          const course = sess ? DB.findCourse(sess.courseId) : null;
          return '<tr><td>'+U.esc(course?course.code:'—')+'</td><td>'+U.fmtDate(r.date)+'</td><td>'+r.score+'/'+r.total+(r.auto?' <span style="color:var(--ink-faint); font-size:11px;">(auto-submitted)</span>':'')+'</td></tr>';
        }))}
      </div>
    </div>` : ''}`;
  }

  App.Router.register('student-schedule', renderSchedule);
  App.Router.register('student-record', renderRecord);
  App.Router.register('student-guidelines', renderGuidelines);
  App.Router.register('student-cbt', renderCbtList);

  return {};
})();

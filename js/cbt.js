/* ============================================================
   CBT
   The actual computer-based test experience: timer, question
   navigation, tab-switch detection, and automatic case filing
   once the configured warning threshold is reached.
   ============================================================ */
App.CBT = (function(){
  const DB = App.DB, U = App.Utils, C = App.Components;

  function startCbt(examId){
    const exam = DB.findExam(examId);
    if(!exam || exam.status !== 'Published' || !exam.questions.length){
      U.toast('This test is not currently available.', 'error');
      return;
    }
    const me = App.State.currentUser;
    if(DB.getResults().some(r => r.examId === examId && r.studentId === me.id)){
      U.toast('You have already completed this test.', 'error');
      return;
    }
    App.State.examAttempt = {
      examId, sessionId: exam.sessionId, answers:{}, currentQ:0, violations:0,
      secondsLeft: exam.durationMinutes*60, locked:false
    };
    attachMonitoring();
    App.Router.navigate('student-cbt-test');
    startTimer();
  }

  function attachMonitoring(){
    document.addEventListener('visibilitychange', onVisibilityChange);
  }
  function detachMonitoring(){
    document.removeEventListener('visibilitychange', onVisibilityChange);
  }
  function onVisibilityChange(){
    if(document.hidden) registerViolation('switched away from the exam tab');
  }
  function registerViolation(reason){
    const attempt = App.State.examAttempt;
    if(!attempt || attempt.locked) return;
    attempt.violations++;
    const threshold = DB.getSettings().violationThreshold;
    if(attempt.violations >= threshold){
      fileViolationCase();
    } else {
      U.toast('Warning ' + attempt.violations + '/' + threshold + ' — you ' + reason + '. Reaching the limit files an automatic report.', 'error');
      if(App.State.view === 'student-cbt-test') App.Router.render();
    }
  }
  function fileViolationCase(){
    const attempt = App.State.examAttempt;
    const sess = DB.findSession(attempt.sessionId);
    const course = sess ? DB.findCourse(sess.courseId) : null;
    const me = App.State.currentUser;
    const exam = DB.findExam(attempt.examId);

    let score = 0;
    exam.questions.forEach(q => { if(attempt.answers[q.id] === q.correct) score++; });
    const result = DB.addResult({
      examId: exam.id, sessionId: exam.sessionId, studentId: me.id,
      score, total: exam.questions.length, date: U.todayISO(), auto: true
    });
    App.State.lastResult = result;

    const c = DB.addCase({
      studentId: me.id,
      sessionId: attempt.sessionId,
      reportedByUserId: null,
      reportedByName: 'Automated CBT Monitor',
      description: 'Candidate left the examination tab ' + DB.getSettings().violationThreshold + ' times during the computer-based test for ' + (course?course.code:'this session') + '. Test was locked and auto-submitted.',
      evidence: 'System flag',
      severity: 'High'
    });
    App.State.lastViolationCaseId = c.id;
    attempt.locked = true;
    clearInterval(window._cbtTimerInterval);
    detachMonitoring();
    App.Router.navigate('student-cbt-lock');
    App.State.examAttempt = null;
  }
  function startTimer(){
    clearInterval(window._cbtTimerInterval);
    window._cbtTimerInterval = setInterval(()=>{
      const attempt = App.State.examAttempt;
      if(!attempt || attempt.locked){ clearInterval(window._cbtTimerInterval); return; }
      attempt.secondsLeft--;
      const el = document.getElementById('cbt-timer');
      if(el) el.innerText = U.formatSecs(attempt.secondsLeft);
      if(attempt.secondsLeft <= 0){
        clearInterval(window._cbtTimerInterval);
        U.toast('Time up — submitting your answers automatically.');
        submitCbt(true);
      }
    }, 1000);
  }

  function renderTest(){
    const attempt = App.State.examAttempt;
    if(!attempt) return '<p>No active exam. Return to "Take CBT exam" to start one.</p>';
    const exam = DB.findExam(attempt.examId);
    const sess = DB.findSession(attempt.sessionId);
    const course = sess ? DB.findCourse(sess.courseId) : null;
    const idx = attempt.currentQ;
    const q = exam.questions[idx];
    const chosen = attempt.answers[q.id];
    const answeredCount = Object.keys(attempt.answers).length;
    const threshold = DB.getSettings().violationThreshold;
    return `
    <div class="panel" style="max-width:680px;">
      <div class="panel-head">
        <div><h3>${U.esc(course?course.code:'')} &mdash; Computer-based test</h3><div class="desc">Question ${idx+1} of ${exam.questions.length} &middot; ${answeredCount} answered</div></div>
        <div style="text-align:right;">
          <div class="mono" id="cbt-timer" style="font-size:18px; font-weight:600; color:var(--navy);">${U.formatSecs(attempt.secondsLeft)}</div>
          <div style="font-size:10.5px; color:var(--ink-soft);">Time remaining</div>
        </div>
      </div>
      <div class="panel-body">
        ${attempt.violations > 0 ? '<div class="info-box" style="background:var(--red-bg); color:var(--red); border-color:#E3C3BE;">Tab-switch warnings: '+attempt.violations+'/'+threshold+'</div>' : ''}
        <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:18px;">
          ${exam.questions.map((qq,i)=>'<button class="btn btn-sm '+(i===idx?'btn-primary':'btn-ghost')+'" style="min-width:34px; padding:6px;" onclick="App.CBT.goToQuestion('+i+')">'+(attempt.answers[qq.id]!==undefined?'&#10003;':i+1)+'</button>').join('')}
        </div>
        <h4 style="font-size:15px; margin-bottom:14px; line-height:1.5;">${U.esc(q.text)}</h4>
        <div>
          ${q.options.map((o,oi)=>`
            <label style="display:flex; align-items:center; gap:10px; padding:11px 12px; border:1px solid ${chosen===oi?'var(--navy-3)':'var(--line)'}; background:${chosen===oi?'#EEF2F8':'var(--card)'}; border-radius:5px; margin-bottom:8px; cursor:pointer; font-size:13.5px;">
              <input type="radio" name="cbt-opt" ${chosen===oi?'checked':''} onchange="App.CBT.selectAnswer('${q.id}', ${oi})">
              ${U.esc(o)}
            </label>`).join('')}
        </div>
        <div style="display:flex; justify-content:space-between; margin-top:20px;">
          <div style="display:flex; gap:8px;">
            <button class="btn btn-ghost btn-sm" ${idx===0?'disabled':''} onclick="App.CBT.goToQuestion(${idx-1})">Previous</button>
            <button class="btn btn-ghost btn-sm" ${idx===exam.questions.length-1?'disabled':''} onclick="App.CBT.goToQuestion(${idx+1})">Next</button>
          </div>
          <button class="btn btn-gold btn-sm" onclick="App.CBT.confirmSubmit()">Submit exam</button>
        </div>
      </div>
    </div>`;
  }
  function goToQuestion(i){ App.State.examAttempt.currentQ = i; App.Router.render(); }
  function selectAnswer(qId, idx){ App.State.examAttempt.answers[qId] = idx; App.Router.render(); }
  function confirmSubmit(){
    if(U.confirmAction('Submit your answers now? You will not be able to change them afterward.')) submitCbt(false);
  }
  function submitCbt(auto){
    const attempt = App.State.examAttempt;
    if(!attempt) return;
    clearInterval(window._cbtTimerInterval);
    detachMonitoring();
    const exam = DB.findExam(attempt.examId);
    let score = 0;
    exam.questions.forEach(q => { if(attempt.answers[q.id] === q.correct) score++; });
    const result = DB.addResult({
      examId: exam.id, sessionId: exam.sessionId, studentId: App.State.currentUser.id,
      score, total: exam.questions.length, date: U.todayISO(), auto: !!auto
    });
    App.State.lastResult = result;
    App.State.examAttempt = null;
    App.Router.navigate('student-cbt-result');
    U.toast(auto ? 'Exam auto-submitted.' : 'Exam submitted.');
  }

  function renderResult(){
    const r = App.State.lastResult;
    if(!r) return '<p>No result to show yet.</p>';
    const sess = DB.findSession(r.sessionId);
    const course = sess ? DB.findCourse(sess.courseId) : null;
    const pct = Math.round((r.score/r.total)*100);
    return `
    <div class="panel" style="max-width:520px;">
      <div class="panel-head"><div><h3>${U.esc(course?course.code:'')} &mdash; result</h3><div class="desc">Submitted ${U.fmtDate(r.date)}${r.auto?' &middot; auto-submitted on time expiry':''}</div></div></div>
      <div class="panel-body" style="text-align:center; padding:34px 20px;">
        <div style="font-family:var(--font-display); font-size:44px; font-weight:700; color:var(--navy);">${r.score}<span style="font-size:22px; color:var(--ink-faint);">/${r.total}</span></div>
        <div style="color:var(--ink-soft); font-size:13px; margin-top:6px;">${pct}% correct</div>
        <button class="btn btn-ghost btn-sm" style="margin-top:22px;" onclick="App.Router.navigate('student-cbt')">Back to available tests</button>
      </div>
    </div>`;
  }
  function renderLock(){
    return `
    <div class="panel" style="max-width:520px;">
      <div class="panel-body" style="text-align:center; padding:40px 24px;">
        <div class="clean-record" style="padding:0;">
          <div class="ico" style="border-color:var(--red); color:var(--red);">!</div>
          <h3 style="margin-bottom:8px;">This test has been locked</h3>
          <p style="font-size:13px; line-height:1.6; margin-bottom:16px;">Repeated tab switches were detected during your session. Your answers up to that point were submitted automatically and a case has been opened for review.</p>
          <div class="case-id" style="font-size:15px;">${App.State.lastViolationCaseId || ''}</div>
          ${C.stamp('Pending')}
          <div style="margin-top:20px;"><button class="btn btn-ghost btn-sm" onclick="App.Router.navigate('student-record')">View my integrity record</button></div>
        </div>
      </div>
    </div>`;
  }

  App.Router.register('student-cbt-test', renderTest);
  App.Router.register('student-cbt-result', renderResult);
  App.Router.register('student-cbt-lock', renderLock);

  return { startCbt, goToQuestion, selectAnswer, confirmSubmit, submitCbt, detachMonitoring };
})();

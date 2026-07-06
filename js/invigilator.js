/* ============================================================
   INVIGILATOR
   Duty roster, the live hall-monitoring demo, and incident
   reporting. Reports are just cases with reportedByUserId set
   to the current invigilator — "my reports" is a DB query, not
   a separate list, so it can never drift out of sync.
   ============================================================ */
App.Invigilator = (function(){
  const DB = App.DB, U = App.Utils, C = App.Components;

  const FLAG_REASONS = [
    'Repeated glances toward neighbouring script',
    'Unusual hand movement below desk level',
    'Prolonged departure from assigned seat',
    'Two device signals detected in seating zone',
    'Answer pattern flagged against session baseline',
    'Extended pause followed by rapid response burst'
  ];

  function mySessions(){
    const me = App.State.currentUser;
    return DB.getSessions().filter(s => s.invigilatorId === me.id);
  }
  function seatToStudent(seat){
    const students = DB.getStudents();
    if(!students.length) return null;
    return students[(seat - 1) % students.length];
  }

  function renderOverview(){
    const sessions = mySessions().filter(s => s.status !== 'Completed');
    return `
    <div class="grid-2">
      <div class="panel">
        ${C.panelHead('Your duty roster', 'Upcoming assigned sessions')}
        <div class="panel-body pad0">
          ${C.table(['Course','Date','Venue','Status'], sessions.map(s=>{
            const course = DB.findCourse(s.courseId);
            return '<tr><td><b>'+U.esc(course?course.code:'—')+'</b><br><span style="color:var(--ink-soft); font-size:11.5px;">'+U.esc(course?course.title:'')+'</span></td><td>'+U.fmtDate(s.date)+', '+U.esc(s.time)+'</td><td>'+U.esc(s.venue)+'</td><td>'+C.stamp(s.status)+'</td></tr>';
          }), 'No sessions currently assigned to you.')}
        </div>
      </div>
      <div class="panel">
        ${C.panelHead('Detection activity', 'Latest system flags this session')}
        <div class="panel-body"><div class="feed" id="feed">${feedMarkup()}</div></div>
      </div>
    </div>
    <div class="panel">
      ${C.panelHead('Live hall monitoring — ' + DB.getSettings().hallName, 'Automated flagging of unusual candidate activity')}
      <div class="panel-body">
        <div class="hall" id="hall-grid">${hallMarkup()}</div>
        <div class="legend">
          <span class="sw"><span class="box"></span> Normal</span>
          <span class="sw"><span class="box flag"></span> Flagged &mdash; click to open a report</span>
        </div>
      </div>
    </div>`;
  }

  function hallMarkup(){
    const seats = DB.getSettings().hallSeats;
    let html = '';
    for(let s=1; s<=seats; s++){
      const flag = App.State.activeFlags.find(f=>f.seat===s);
      html += '<div class="seat ' + (flag?'flagged':'') + '" ' + (flag ? 'onclick="App.Invigilator.handleFlagClick(' + s + ')" tabindex="0"' : '') +
        ' title="' + (flag ? U.esc(flag.reason) : 'Seat ' + s) + '"><span class="n">' + s + '</span></div>';
    }
    return html;
  }
  function feedMarkup(){
    if(!App.State.feed.length) return '<div style="color:var(--ink-faint); font-size:12.5px; padding:10px 0;">No activity yet. The monitor checks the hall periodically.</div>';
    return App.State.feed.slice(0,8).map(f=>'<div class="feed-item"><span class="t">'+f.time+'</span><span class="m">'+U.esc(f.msg)+'</span></div>').join('');
  }
  function startMonitoring(){
    clearInterval(window._monitorInterval);
    window._monitorInterval = setInterval(()=>{
      if(App.State.view !== 'invig-overview') return;
      if(App.State.activeFlags.length > 3) App.State.activeFlags.shift();
      if(Math.random() < 0.7){
        const seats = DB.getSettings().hallSeats;
        const seat = Math.floor(Math.random()*seats)+1;
        if(!App.State.activeFlags.find(f=>f.seat===seat)){
          const reason = FLAG_REASONS[Math.floor(Math.random()*FLAG_REASONS.length)];
          App.State.activeFlags.push({ seat, reason, time: U.nowStr() });
          App.State.feed.unshift({ time: U.nowStr(), msg: 'Seat ' + seat + ' flagged — ' + reason });
        }
      }
      const hall = document.getElementById('hall-grid');
      const feed = document.getElementById('feed');
      if(hall) hall.innerHTML = hallMarkup();
      if(feed) feed.innerHTML = feedMarkup();
    }, 4000);
  }
  function handleFlagClick(seat){
    const flag = App.State.activeFlags.find(f=>f.seat===seat);
    if(!flag) return;
    const student = seatToStudent(seat);
    if(!student){ U.toast('No students on record to attribute this flag to.', 'error'); return; }
    App.State.prefillReport = {
      studentId: student.id,
      description: 'Automated monitor flagged seat ' + seat + ': ' + flag.reason + '.',
      evidence: 'System flag'
    };
    App.Router.navigate('invig-report');
  }

  function renderReportForm(){
    const pre = App.State.prefillReport;
    App.State.prefillReport = null;
    const students = DB.getStudents();
    const sessions = mySessions();
    return `
    <div class="panel" style="max-width:640px;">
      ${C.panelHead('New incident report', 'This will create a case for the registry to review')}
      <div class="panel-body">
        ${pre ? '<div class="info-box">Pre-filled from an automated monitoring flag. Review the details before submitting.</div>' : ''}
        ${!students.length || !sessions.length ? '<div class="info-box" style="background:var(--red-bg); color:var(--red); border-color:#E3C3BE;">No students or assigned sessions are on record yet — ask the registry to set these up first.</div>' : `
        <div class="form-grid">
          <div class="field full"><label>Student</label>
            <select id="rp-student">${students.map(s=>'<option value="'+s.id+'" '+(pre&&pre.studentId===s.id?'selected':'')+'>'+U.esc(s.name)+' — '+U.esc(s.matric)+'</option>').join('')}</select>
          </div>
          <div class="field"><label>Exam session</label>
            <select id="rp-session">${sessions.map(s=>{const c=DB.findCourse(s.courseId); return '<option value="'+s.id+'">'+U.esc(c?c.code:s.id)+' — '+U.fmtDate(s.date)+'</option>';}).join('')}</select>
          </div>
          <div class="field"><label>Severity</label><select id="rp-severity"><option>Low</option><option selected>Medium</option><option>High</option></select></div>
          <div class="field full"><label>Evidence type</label>
            <select id="rp-evidence">
              <option ${pre&&pre.evidence==='System flag'?'selected':''}>System flag</option>
              <option>Invigilator observation</option><option>Physical item seized</option><option>CCTV review</option><option>System login trail</option>
            </select>
          </div>
          <div class="field full"><label>Description of incident</label><textarea id="rp-desc" rows="4" placeholder="Describe exactly what was observed, when, and where.">${pre?U.esc(pre.description):''}</textarea></div>
        </div>
        <button class="btn btn-primary" onclick="App.Invigilator.submitReport()">Submit report</button>`}
      </div>
    </div>`;
  }
  function submitReport(){
    const desc = document.getElementById('rp-desc').value.trim();
    if(!desc){ U.toast('Please describe what was observed.', 'error'); return; }
    const me = App.State.currentUser;
    const c = DB.addCase({
      studentId: document.getElementById('rp-student').value,
      sessionId: document.getElementById('rp-session').value,
      reportedByUserId: me.id,
      reportedByName: me.name,
      description: desc,
      evidence: document.getElementById('rp-evidence').value,
      severity: document.getElementById('rp-severity').value
    });
    U.toast('Report ' + c.id + ' submitted to the registry.');
    App.Router.navigate('invig-myreports');
  }

  function renderMyReports(){
    const me = App.State.currentUser;
    const rows = DB.getCases().filter(c => c.reportedByUserId === me.id).sort((a,b)=>b.date.localeCompare(a.date));
    return `
    <div class="panel">
      ${C.panelHead('Reports you have filed', rows.length + ' total')}
      <div class="panel-body pad0">
        ${C.table(['Case','Student','Severity','Status'], rows.map(c=>{
          const st = DB.findUser(c.studentId);
          return '<tr><td class="case-id">'+c.id+'</td><td>'+U.esc(st?st.name:c.studentId)+'</td><td>'+C.sevPill(c.severity)+'</td><td>'+C.stamp(c.status)+'</td></tr>';
        }), 'You have not filed any reports yet. Use "Report an incident" to file one.')}
      </div>
    </div>`;
  }

  App.Router.register('invig-overview', renderOverview);
  App.Router.register('invig-report', renderReportForm);
  App.Router.register('invig-myreports', renderMyReports);

  return { startMonitoring, handleFlagClick, submitReport };
})();

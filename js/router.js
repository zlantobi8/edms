/* ============================================================
   ROUTER
   Sidebar construction, navigation, and the render dispatch
   table. Screens themselves live in admin.js / invigilator.js /
   student.js / cbt.js — this module just wires them up.
   ============================================================ */
App.Router = (function(){

  const NAV = {
    admin: [
      {label:'Monitoring', items:[{id:'overview', text:'Overview'}]},
      {label:'Examinations', items:[
        {id:'sessions', text:'Exam sessions'},
        {id:'admin-exams', text:'CBT question bank'},
        {id:'cases', text:'Malpractice cases'},
        {id:'results', text:'Results'}
      ]},
      {label:'Institution', items:[
        {id:'students', text:'Students'},
        {id:'invigilators', text:'Invigilators'},
        {id:'courses', text:'Courses & departments'},
        {id:'analytics', text:'Analytics'},
        {id:'settings', text:'Settings'}
      ]}
    ],
    invigilator: [
      {label:'My duty', items:[
        {id:'invig-overview', text:'Assigned sessions'},
        {id:'invig-report', text:'Report an incident'},
        {id:'invig-myreports', text:'My submitted reports'}
      ]}
    ],
    student: [
      {label:'Examination', items:[{id:'student-cbt', text:'Take CBT exam'}]},
      {label:'My records', items:[
        {id:'student-schedule', text:'Exam schedule'},
        {id:'student-record', text:'Integrity record'},
        {id:'student-guidelines', text:'Examination guidelines'}
      ]}
    ]
  };

  const TITLES = {
    overview:['Overview','Institution-wide examination integrity snapshot'],
    sessions:['Exam sessions','Scheduled and completed examination sittings'],
    'admin-exams':['CBT question bank','Create and manage computer-based test questions per session'],
    cases:['Malpractice cases','All reported cases across departments'],
    results:['Results','Computer-based test scores across all students'],
    students:['Students','Registry of enrolled students'],
    invigilators:['Invigilators','Staff assigned to invigilate examinations'],
    courses:['Courses & departments','Academic structure used across the system'],
    analytics:['Analytics','Trends and severity breakdown across reported cases'],
    settings:['Settings','Institution details and system behaviour'],
    'invig-overview':['Assigned sessions','Your examination duty roster and live hall monitoring'],
    'invig-report':['Report an incident','Submit a new malpractice report for review'],
    'invig-myreports':['My submitted reports','Reports you have filed and their current status'],
    'student-schedule':['Exam schedule','Your upcoming and completed examination sittings'],
    'student-record':['Integrity record','Status of any malpractice cases linked to your matric number'],
    'student-guidelines':['Examination guidelines','Conduct expected of every candidate'],
    'student-cbt':['Take CBT exam','Available computer-based tests for your scheduled sessions'],
    'student-cbt-test':['Computer-based test','Answer every question before the timer elapses'],
    'student-cbt-result':['Test result','Your computer-based test outcome'],
    'student-cbt-lock':['Exam locked','This session has been reported to the examination office']
  };

  const RENDERERS = {}; // populated by admin.js / invigilator.js / student.js / cbt.js via register()

  function register(view, fn){
    RENDERERS[view] = fn;
  }

  function buildSidebar(){
    const user = App.State.currentUser;
    const nav = document.getElementById('sidebar-nav');
    const groups = NAV[user.role];
    nav.innerHTML = groups.map(g => (
      '<div class="nav-group"><div class="nav-label">' + App.Utils.esc(g.label) + '</div>' +
      g.items.map(it => '<button class="nav-item" id="nav-' + it.id + '" onclick="App.Router.navigate(\'' + it.id + '\')"><span class="dot"></span>' + App.Utils.esc(it.text) + '</button>').join('') +
      '</div>'
    )).join('');

    document.getElementById('who-name').innerText = user.name;
    const idBit = user.matric || user.staffId || user.id;
    document.getElementById('who-role').innerText = user.role.charAt(0).toUpperCase() + user.role.slice(1) + ' · ' + idBit;
    document.getElementById('who-av').innerText = user.name.trim().charAt(0).toUpperCase();
  }

  function homeViewFor(role){
    return { admin:'overview', invigilator:'invig-overview', student:'student-cbt' }[role];
  }

  function navigate(view){
    // an in-progress CBT attempt should not be silently abandoned by a stray nav click
    if(App.State.examAttempt && !App.State.examAttempt.locked && view !== 'student-cbt-test'){
      if(!App.Utils.confirmAction('You have a computer-based test in progress. Leaving will submit your current answers. Continue?')){
        return;
      }
      App.CBT.submitCbt(false);
      return;
    }
    App.State.view = view;
    document.querySelectorAll('.nav-item').forEach(b=>b.classList.remove('active'));
    const btn = document.getElementById('nav-' + view);
    if(btn) btn.classList.add('active');
    document.getElementById('page-title').innerText = TITLES[view] ? TITLES[view][0] : '';
    document.getElementById('page-sub').innerText = TITLES[view] ? TITLES[view][1] : '';
    render();
    renderNotifications();
  }

  function render(){
    const c = document.getElementById('content');
    const fn = RENDERERS[App.State.view];
    c.innerHTML = fn ? fn() : '<p>Not found.</p>';
  }

  function renderNotifications(){
    const badge = document.getElementById('notif-badge');
    const user = App.State.currentUser;
    if(!badge || !user) return;
    const unread = App.DB.getNotificationsFor(user.id).filter(n=>!n.read).length;
    badge.style.display = unread ? 'inline-flex' : 'none';
    badge.innerText = unread;
  }

  function toggleNotifications(){
    const panel = document.getElementById('notif-panel');
    const user = App.State.currentUser;
    if(!panel || !user) return;
    const items = App.DB.getNotificationsFor(user.id).slice(0, 12);
    panel.innerHTML = '<div class="notif-head">Notifications<button class="btn btn-ghost btn-sm" onclick="App.DB.markAllRead(App.State.currentUser.id); App.Router.renderNotifications(); App.Router.toggleNotifications();">Mark all read</button></div>' +
      (items.length ? items.map(n=>'<div class="notif-item ' + (n.read?'':'unread') + '"><div class="m">' + App.Utils.esc(n.message) + '</div><div class="t">' + App.Utils.fmtDateTime(n.date) + '</div></div>').join('')
        : '<div style="padding:16px; color:var(--ink-faint); font-size:12.5px;">No notifications yet.</div>');
    panel.classList.toggle('active');
  }

  function startClock(){
    const tick = ()=>{
      const el = document.getElementById('clock');
      if(el) el.innerText = new Date().toLocaleString('en-GB', {weekday:'short', day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit', second:'2-digit'});
    };
    tick();
    clearInterval(window._clockInterval);
    window._clockInterval = setInterval(tick, 1000);
  }

  return { register, buildSidebar, navigate, render, homeViewFor, renderNotifications, toggleNotifications, startClock, TITLES };
})();

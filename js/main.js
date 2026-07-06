/* ============================================================
   MAIN
   Bootstraps the app: initialises the database, restores an
   existing session if one exists, and wires the login screen.
   This is the only file that should run top-level code.
   ============================================================ */
App.Main = (function(){
  const DB = App.DB, U = App.Utils;

  function applyBranding(){
    const s = DB.getSettings();
    const brandTitle = document.getElementById('brand-title');
    const brandEyebrow = document.getElementById('brand-eyebrow');
    const sidebarInst = document.getElementById('sidebar-institution');
    if(brandTitle) brandTitle.innerText = s.systemName;
    if(brandEyebrow) brandEyebrow.innerText = s.institutionName;
    if(sidebarInst) sidebarInst.innerText = s.institutionName;
    document.title = s.systemName + ' — ' + s.institutionName;
  }

  function selectRole(role){
    App.State.pendingLoginRole = role;
    document.querySelectorAll('.role-tab').forEach(b=>b.classList.toggle('active', b.dataset.role===role));
    const labels = { admin:'Email or Staff ID', invigilator:'Email or Staff ID', student:'Email or Matric Number' };
    const placeholders = { admin:'admin@fpaedu.ng', invigilator:'e.g. INV-001', student:'e.g. FPA/CS/24/3-0086' };
    document.getElementById('id-label').innerText = labels[role];
    document.getElementById('login-id').placeholder = placeholders[role];
    document.getElementById('login-error').style.display = 'none';
    renderDemoHint(role);
  }

  function renderDemoHint(role){
    const box = document.getElementById('login-hint');
    if(!box) return;
    const hints = {
      admin: 'admin@fpaedu.ng / admin123',
      invigilator: 'abiodun.oa@fpaedu.ng / invig123',
      student: 'omotoso.olamide@fpaedu.ng / student123'
    };
    box.innerHTML = 'Demo account for this role: <b>' + hints[role] + '</b>';
  }

  function handleLogin(e){
    if(e && e.preventDefault) e.preventDefault();
    const id = document.getElementById('login-id').value.trim();
    const pass = document.getElementById('login-pass').value.trim();
    const err = document.getElementById('login-error');
    const result = App.Auth.login(id, pass, App.State.pendingLoginRole);
    if(!result.ok){
      err.innerText = result.error;
      err.style.display = 'block';
      return false;
    }
    err.style.display = 'none';
    enterApp(result.user);
    return false;
  }

  function enterApp(user){
    App.State.currentUser = user;
    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('app-shell').classList.add('active');
    App.Router.buildSidebar();
    App.Router.startClock();
    App.Router.renderNotifications();
    App.Router.navigate(App.Router.homeViewFor(user.role));
    if(user.role === App.ROLES.INVIGILATOR) App.Invigilator.startMonitoring();
  }

  function logout(){
    clearInterval(window._monitorInterval);
    clearInterval(window._clockInterval);
    clearInterval(window._cbtTimerInterval);
    App.CBT.detachMonitoring();
    App.Auth.logout();
    Object.assign(App.State, {
      currentUser:null, view:null, selectedCaseId:null, selectedSessionId:null,
      prefillReport:null, casesFilter:'all', activeFlags:[], feed:[],
      examAttempt:null, lastResult:null, lastViolationCaseId:null
    });
    document.getElementById('app-shell').classList.remove('active');
    document.getElementById('login-screen').style.display = 'flex';
    document.getElementById('login-id').value = '';
    document.getElementById('login-pass').value = '';
    document.getElementById('notif-panel').classList.remove('active');
  }

  function boot(){
    DB.init();
    applyBranding();
    renderDemoHint(App.State.pendingLoginRole);
    if(!App.Storage.available){
      U.toast('This browser is blocking local storage, so nothing will be saved between sessions.', 'error');
    }

    const existing = App.Auth.getCurrentUser();
    if(existing){
      // keep the login screen's role tab in sync in case the user logs out later
      App.State.pendingLoginRole = existing.role;
      enterApp(existing);
    }

    // close the notifications dropdown when clicking outside it
    document.addEventListener('click', (e)=>{
      const wrap = document.querySelector('.notif-wrap');
      const panel = document.getElementById('notif-panel');
      if(wrap && panel && panel.classList.contains('active') && !wrap.contains(e.target)){
        panel.classList.remove('active');
      }
    });
  }

  return { boot, selectRole, handleLogin, logout, applyBranding };
})();

document.addEventListener('DOMContentLoaded', App.Main.boot);

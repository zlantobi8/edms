/* ============================================================
   UTILS
   Small, dependency-free helper functions used across modules.
   ============================================================ */
App.Utils = (function(){

  function fmtDate(d){
    if(!d) return '—';
    const dt = new Date(d + 'T00:00:00');
    if(isNaN(dt.getTime())) return d;
    return dt.toLocaleDateString('en-GB', {day:'2-digit', month:'short', year:'numeric'});
  }

  function fmtDateTime(iso){
    if(!iso) return '—';
    const dt = new Date(iso);
    if(isNaN(dt.getTime())) return iso;
    return dt.toLocaleString('en-GB', {day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit'});
  }

  function nowStr(){
    return new Date().toLocaleString('en-GB', {hour:'2-digit', minute:'2-digit', second:'2-digit'});
  }

  function todayISO(){
    return new Date().toISOString().slice(0,10);
  }

  function nowISO(){
    return new Date().toISOString();
  }

  function formatSecs(s){
    s = Math.max(0, s|0);
    const m = Math.floor(s/60), sec = s%60;
    return String(m).padStart(2,'0') + ':' + String(sec).padStart(2,'0');
  }

  /* Sequential, human-readable, collision-safe IDs backed by a counter in storage. */
  function nextId(prefix){
    const seq = App.Storage.readRaw(App.KEYS.ID_SEQ, {});
    const n = (seq[prefix] || 0) + 1;
    seq[prefix] = n;
    App.Storage.writeRaw(App.KEYS.ID_SEQ, seq);
    return prefix + '-' + String(n).padStart(4, '0');
  }

  function esc(str){
    if(str === null || str === undefined) return '';
    const d = document.createElement('div');
    d.innerText = String(str);
    return d.innerHTML;
  }

  function toast(msg, type){
    const wrap = document.getElementById('toast-wrap');
    if(!wrap) return;
    const t = document.createElement('div');
    t.className = 'toast' + (type === 'error' ? ' toast-error' : '');
    t.innerHTML = '<span>' + esc(msg) + '</span>';
    wrap.appendChild(t);
    setTimeout(()=>{
      t.style.opacity = '0';
      t.style.transition = 'opacity .3s';
      setTimeout(()=>t.remove(), 300);
    }, 3200);
  }

  function confirmAction(message){
    return window.confirm(message);
  }

  function openOverlay(id){
    const el = document.getElementById(id);
    if(el) el.classList.add('active');
  }

  function closeOverlay(id){
    const el = document.getElementById(id);
    if(el) el.classList.remove('active');
  }

  function emptyRow(colspan, message){
    return '<tr class="empty-row"><td colspan="' + colspan + '">' + esc(message) + '</td></tr>';
  }

  function isValidEmail(v){
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v||'').trim());
  }

  return {
    fmtDate, fmtDateTime, nowStr, todayISO, nowISO, formatSecs,
    nextId, esc, toast, confirmAction, openOverlay, closeOverlay,
    emptyRow, isValidEmail
  };
})();

/* ============================================================
   STORAGE
   Thin, defensive wrapper around localStorage. Nothing above
   this layer should call localStorage directly.
   ============================================================ */
App.Storage = (function(){

  function isAvailable(){
    try{
      const t = '__emdms_test__';
      localStorage.setItem(t, '1');
      localStorage.removeItem(t);
      return true;
    }catch(e){
      return false;
    }
  }

  const available = isAvailable();
  if(!available){
    console.warn('localStorage is unavailable in this context (some browsers restrict it for file:// pages). Falling back to in-memory storage for this tab — your data will NOT survive a refresh.');
  }

  // In-memory fallback keeps the app fully functional for the current tab
  // even if the browser refuses real localStorage (e.g. certain file:// or
  // privacy-mode restrictions). Data just won't survive a reload in that case.
  const memoryStore = {};

  function readRaw(key, fallback){
    try{
      const raw = available ? localStorage.getItem(key) : (Object.prototype.hasOwnProperty.call(memoryStore, key) ? memoryStore[key] : null);
      if(raw === null || raw === undefined) return fallback;
      return JSON.parse(raw);
    }catch(e){
      console.error('Storage read failed for', key, e);
      return fallback;
    }
  }

  function writeRaw(key, value){
    try{
      const json = JSON.stringify(value);
      if(available) localStorage.setItem(key, json);
      else memoryStore[key] = json;
      return true;
    }catch(e){
      console.error('Storage write failed for', key, e);
      return false;
    }
  }

  function removeRaw(key){
    if(available) localStorage.removeItem(key);
    else delete memoryStore[key];
  }

  function clearAllAppKeys(){
    if(available){
      Object.keys(localStorage)
        .filter(k => k.indexOf(App.STORAGE_PREFIX) === 0)
        .forEach(k => localStorage.removeItem(k));
    } else {
      Object.keys(memoryStore)
        .filter(k => k.indexOf(App.STORAGE_PREFIX) === 0)
        .forEach(k => delete memoryStore[k]);
    }
  }

  return { available, readRaw, writeRaw, removeRaw, clearAllAppKeys };
})();

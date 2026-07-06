/* ============================================================
   AUTH
   Validates credentials against App.DB users, persists the
   logged-in session across refreshes, and exposes the current
   user to the rest of the app.
   ============================================================ */
App.Auth = (function(){

  function login(identifier, password, roleHint){
    identifier = String(identifier || '').trim();
    password = String(password || '');
    if(!identifier || !password){
      return { ok:false, error:'Please enter both fields to continue.' };
    }
    const user = App.DB.findUserByIdentifier(identifier);
    if(!user || user.role !== roleHint){
      return { ok:false, error:'No ' + roleHint + ' account was found with those details.' };
    }
    if(user.password !== password){
      return { ok:false, error:'Incorrect password.' };
    }
    if(user.status !== App.USER_STATUS.ACTIVE){
      return { ok:false, error:'This account has been disabled. Contact the registry.' };
    }
    App.DB.updateUser(user.id, { lastLogin: App.Utils.nowISO() });
    App.Storage.writeRaw(App.KEYS.SESSION_USER, user.id);
    return { ok:true, user: App.DB.findUser(user.id) };
  }

  function logout(){
    App.Storage.removeRaw(App.KEYS.SESSION_USER);
  }

  /* Always re-reads from the DB so an admin edit (disable, rename,
     department change) is reflected the moment the page re-renders,
     without needing a fresh login. */
  function getCurrentUser(){
    const id = App.Storage.readRaw(App.KEYS.SESSION_USER, null);
    if(!id) return null;
    const user = App.DB.findUser(id);
    if(!user || user.status !== App.USER_STATUS.ACTIVE){
      logout();
      return null;
    }
    return user;
  }

  return { login, logout, getCurrentUser };
})();

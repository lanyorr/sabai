const AUTH_USERS_KEY = 'sabaismile_users';
const AUTH_CURRENT_USER_KEY = 'sabaismile_current_user';
const AUTH_REDIRECT_KEY = 'sabaismile_auth_redirect';
const AUTH_PENDING_CART_KEY = 'sabaismile_pending_cart_item';

function getStoredUsers(){
  return JSON.parse(localStorage.getItem(AUTH_USERS_KEY) || '[]');
}

function saveStoredUsers(users){
  localStorage.setItem(AUTH_USERS_KEY, JSON.stringify(users));
}

function normalizeEmail(email){
  return String(email || '').trim().toLowerCase();
}

function getCurrentUser(){
  return JSON.parse(localStorage.getItem(AUTH_CURRENT_USER_KEY) || 'null');
}

function isLoggedIn(){
  return !!getCurrentUser();
}

function setCurrentUser(user){
  localStorage.setItem(AUTH_CURRENT_USER_KEY, JSON.stringify(user));
}

function clearCurrentUser(){
  localStorage.removeItem(AUTH_CURRENT_USER_KEY);
}

function getCurrentPath(){
  const fileName = window.location.pathname.split('/').pop() || 'index.html';
  const search = window.location.search || '';
  const hash = window.location.hash || '';
  return fileName + search + hash;
}

function saveAuthRedirect(path){
  localStorage.setItem(AUTH_REDIRECT_KEY, path || getCurrentPath());
}

function consumeAuthRedirect(){
  const redirect = localStorage.getItem(AUTH_REDIRECT_KEY) || 'index.html';
  localStorage.removeItem(AUTH_REDIRECT_KEY);
  return redirect;
}

function savePendingCartItem(item){
  localStorage.setItem(AUTH_PENDING_CART_KEY, JSON.stringify(item));
}

function consumePendingCartItem(){
  const item = JSON.parse(localStorage.getItem(AUTH_PENDING_CART_KEY) || 'null');
  localStorage.removeItem(AUTH_PENDING_CART_KEY);
  return item;
}

async function hashPassword(password){
  if(!window.crypto || !window.crypto.subtle){
    return btoa(unescape(encodeURIComponent(password)));
  }

  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map(byte => byte.toString(16).padStart(2, '0'))
    .join('');
}

async function signupUser(name, email, password){
  const trimmedName = String(name || '').trim();
  const normalizedEmail = normalizeEmail(email);
  const rawPassword = String(password || '');

  if(trimmedName.length < 2){
    throw new Error('Enter your full name.');
  }
  if(!normalizedEmail || !normalizedEmail.includes('@')){
    throw new Error('Enter a valid email address.');
  }
  if(rawPassword.length < 6){
    throw new Error('Password must be at least 6 characters.');
  }

  const users = getStoredUsers();
  if(users.some(user => user.email === normalizedEmail)){
    throw new Error('An account with this email already exists.');
  }

  const passwordHash = await hashPassword(rawPassword);
  const createdUser = {
    id: 'USR-' + Date.now(),
    name: trimmedName,
    email: normalizedEmail,
    passwordHash,
    createdAt: new Date().toISOString()
  };

  users.push(createdUser);
  saveStoredUsers(users);

  const sessionUser = {
    id: createdUser.id,
    name: createdUser.name,
    email: createdUser.email,
    loggedInAt: new Date().toISOString()
  };

  setCurrentUser(sessionUser);
  return sessionUser;
}

async function loginUser(email, password){
  const normalizedEmail = normalizeEmail(email);
  const rawPassword = String(password || '');

  if(!normalizedEmail || !rawPassword){
    throw new Error('Enter your email and password.');
  }

  const users = getStoredUsers();
  const user = users.find(item => item.email === normalizedEmail);
  if(!user){
    throw new Error('No account found with that email.');
  }

  const passwordHash = await hashPassword(rawPassword);
  if(user.passwordHash !== passwordHash){
    throw new Error('Incorrect password.');
  }

  const sessionUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    loggedInAt: new Date().toISOString()
  };

  setCurrentUser(sessionUser);
  return sessionUser;
}

function logoutUser(redirectTo = 'index.html'){
  clearCurrentUser();
  window.location.href = redirectTo;
}

function requireAuth(redirectTo = 'login.html'){
  if(isLoggedIn()){
    return true;
  }

  saveAuthRedirect(getCurrentPath());
  window.location.href = redirectTo;
  return false;
}

function setupAuthUI(){
  const authLinks = document.getElementById('auth-links');
  const authGreeting = document.getElementById('auth-greeting');
  const user = getCurrentUser();

  if(authGreeting){
    authGreeting.textContent = user ? 'Hi, ' + user.name.split(' ')[0] : 'Guest';
  }

  if(!authLinks) return;

  if(user){
    if(!document.getElementById('auth-dd-style')){
      const s = document.createElement('style');
      s.id = 'auth-dd-style';
      s.textContent = `
.auth-dropdown-wrap{position:relative;display:inline-block}
.auth-user-btn{font-family:Poppins,sans-serif;font-size:14px;font-weight:600;color:#e0e7ff;background:transparent;border:1px solid rgba(255,255,255,0.2);border-radius:999px;padding:7px 16px;cursor:pointer;display:flex;align-items:center;gap:7px}
.auth-user-btn:hover{background:rgba(255,255,255,0.08)}
.auth-user-btn svg{transition:transform .2s}
.auth-user-btn.open svg{transform:rotate(180deg)}
.auth-dropdown{display:none;position:absolute;right:0;top:calc(100% + 10px);background:rgba(15,23,42,0.97);border:1px solid rgba(255,255,255,0.1);border-radius:14px;padding:8px;min-width:170px;z-index:100;backdrop-filter:blur(16px);box-shadow:0 16px 40px rgba(0,0,0,0.5)}
.auth-dropdown.open{display:block}
.auth-dropdown a,.auth-dropdown button{display:block;width:100%;text-align:left;padding:10px 14px;border-radius:10px;font-family:Poppins,sans-serif;font-size:13px;font-weight:500;color:#e0e7ff;text-decoration:none;background:transparent;border:none;cursor:pointer}
.auth-dropdown a:hover,.auth-dropdown button:hover{background:rgba(255,255,255,0.08);color:#fff}
.dropdown-divider{height:1px;background:rgba(255,255,255,0.08);margin:6px 4px}
.logout-btn{color:#fca5a5!important}
.logout-btn:hover{background:rgba(252,165,165,0.08)!important;color:#fca5a5!important}
      `;
      document.head.appendChild(s);
    }

    authLinks.innerHTML = `
      <div class="auth-dropdown-wrap" id="auth-dd-wrap">
        <button class="auth-user-btn" id="auth-user-btn" onclick="toggleAuthDropdown(event)">
          ${user.name.split(' ')[0]}
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M2 4l4 4 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        <div class="auth-dropdown" id="auth-dropdown">
          <a href="dashboard.html">Dashboard</a>
          <a href="settings.html">Settings</a>
          <div class="dropdown-divider"></div>
          <button class="logout-btn" onclick="logoutUser()">Log out</button>
        </div>
      </div>`;

    document.addEventListener('click', function(e){
      const wrap = document.getElementById('auth-dd-wrap');
      if(wrap && !wrap.contains(e.target)){
        const dd = document.getElementById('auth-dropdown');
        const btn = document.getElementById('auth-user-btn');
        if(dd) dd.classList.remove('open');
        if(btn) btn.classList.remove('open');
      }
    });
  } else {
    authLinks.innerHTML = '<a href="login.html" class="auth-button">Create Account</a>';
  }
}

function toggleAuthDropdown(e){
  e.stopPropagation();
  const dd = document.getElementById('auth-dropdown');
  const btn = document.getElementById('auth-user-btn');
  if(dd) dd.classList.toggle('open');
  if(btn) btn.classList.toggle('open');
}

async function updateUserProfile(fields){
  const currentUser = getCurrentUser();
  if(!currentUser) throw new Error('Not logged in.');

  const users = getStoredUsers();
  const idx = users.findIndex(u => u.id === currentUser.id);
  if(idx === -1) throw new Error('User not found.');

  if(fields.newPassword){
    if(!fields.currentPassword) throw new Error('Enter your current password to change it.');
    const currentHash = await hashPassword(fields.currentPassword);
    if(users[idx].passwordHash !== currentHash) throw new Error('Current password is incorrect.');
    if(fields.newPassword.length < 6) throw new Error('New password must be at least 6 characters.');
    users[idx].passwordHash = await hashPassword(fields.newPassword);
  }

  const allowed = ['name','email','phone','address','city','country','zip'];
  for(const key of allowed){
    if(fields[key] !== undefined) users[idx][key] = String(fields[key]).trim();
  }

  saveStoredUsers(users);
  const updated = { ...currentUser, name: users[idx].name, email: users[idx].email };
  setCurrentUser(updated);
  return updated;
}

window.getCurrentUser = getCurrentUser;
window.isLoggedIn = isLoggedIn;
window.signupUser = signupUser;
window.loginUser = loginUser;
window.logoutUser = logoutUser;
window.requireAuth = requireAuth;
window.setupAuthUI = setupAuthUI;
window.toggleAuthDropdown = toggleAuthDropdown;
window.updateUserProfile = updateUserProfile;
window.saveAuthRedirect = saveAuthRedirect;
window.consumeAuthRedirect = consumeAuthRedirect;
window.savePendingCartItem = savePendingCartItem;
window.consumePendingCartItem = consumePendingCartItem;

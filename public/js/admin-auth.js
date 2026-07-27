// ── ADMIN AUTH — Isolated from customer localStorage ──
// Uses sessionStorage + 'mk_admin_' prefix so admin login never
// shows up on the customer-facing site
const Auth = {
  getToken() { return sessionStorage.getItem('mk_admin_token') || localStorage.getItem('mk_admin_token'); },
  getUser() {
    try {
      return JSON.parse(sessionStorage.getItem('mk_admin_user') || localStorage.getItem('mk_admin_user') || 'null');
    } catch(e) { return null; }
  },
  setAuth(token, user) {
    // sessionStorage = this tab only; also write to localStorage so page refresh works
    sessionStorage.setItem('mk_admin_token', token);
    sessionStorage.setItem('mk_admin_user', JSON.stringify(user));
    localStorage.setItem('mk_admin_token', token);
    localStorage.setItem('mk_admin_user', JSON.stringify(user));
  },
  logout() {
    sessionStorage.removeItem('mk_admin_token');
    sessionStorage.removeItem('mk_admin_user');
    localStorage.removeItem('mk_admin_token');
    localStorage.removeItem('mk_admin_user');
    window.location.href = '/admin/login';
  },
  isLoggedIn() { return !!Auth.getToken(); }
};

// API helper for admin (uses admin token)
async function api(path, method = 'GET', body = null) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + Auth.getToken() }
  };
  if (body) opts.body = JSON.stringify(body);
  try {
    const r = await fetch('/api' + path, opts);
    return await r.json();
  } catch(e) { return { error: e.message }; }
}

function showToast(msg) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3000);
}

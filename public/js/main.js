// ── STORE CONFIG ──
const STORE = {
  name: 'MithaiKrishna',
  phone: '9032275566',
  email: 'mithaikrishna.sales@gmail.com',
  address: 'Opposite ANR Shopping Mall, Dwaraka Nagar, Visakhapatnam, Andhra Pradesh 530016',
  hours: 'Mon–Sun: 8 AM – 10 PM'
};

// ── CART ──
const Cart = {
  get() { return JSON.parse(localStorage.getItem('mk_cart') || '[]'); },
  save(items) { localStorage.setItem('mk_cart', JSON.stringify(items)); Cart.updateBadge(); },
  add(product, qty = 1) {
    const items = Cart.get();
    const existing = items.find(i => i.product_id === product.id);
    if (existing) existing.quantity += qty;
    else items.push({ product_id: product.id, name: product.name, price: product.price, quantity: qty, weight: product.weight || '', image: product.image || '' });
    Cart.save(items);
    showToast(`✅ ${product.name} added to cart!`);
  },
  remove(product_id) { Cart.save(Cart.get().filter(i => i.product_id !== product_id)); },
  updateQty(product_id, qty) { Cart.save(Cart.get().map(i => i.product_id === product_id ? {...i, quantity: qty} : i).filter(i => i.quantity > 0)); },
  total() { return Cart.get().reduce((s, i) => s + i.price * i.quantity, 0); },
  count() { return Cart.get().reduce((s, i) => s + i.quantity, 0); },
  clear() { Cart.save([]); },
  updateBadge() { document.querySelectorAll('.cart-count').forEach(el => { el.textContent = Cart.count(); }); }
};

// ── AUTH ──
const Auth = {
  getToken() { return localStorage.getItem('mk_token'); },
  getUser() { try { return JSON.parse(localStorage.getItem('mk_user') || 'null'); } catch(e) { return null; } },
  setAuth(token, user) { localStorage.setItem('mk_token', token); localStorage.setItem('mk_user', JSON.stringify(user)); },
  logout(redirect=true) { localStorage.removeItem('mk_token'); localStorage.removeItem('mk_user'); if(redirect) window.location.href = '/'; },
  isLoggedIn() { return !!Auth.getToken(); }
};;

// ── API ──
async function api(path, method = 'GET', body = null) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  const token = Auth.getToken();
  if (token) opts.headers['Authorization'] = `Bearer ${token}`;
  if (body) opts.body = JSON.stringify(body);
  try {
    const res = await fetch('/api' + path, opts);
    const data = await res.json();
    // Token expired or invalid — clear auth and redirect to login
    if (res.status === 401 || data.error === 'Invalid token' || data.error === 'Unauthorized') {
      Auth.logout(false); // don't redirect to '/', we redirect below
      const returnPath = window.location.pathname;
      window.location.href = '/account?return=' + returnPath + '&expired=1';
      return { error: 'Session expired' };
    }
    return data;
  } catch(e) { return { error: e.message }; }
}

// ── TOAST ──
function showToast(msg, duration = 3000) {
  let toast = document.getElementById('toast');
  if (!toast) { toast = document.createElement('div'); toast.id = 'toast'; toast.className = 'toast'; document.body.appendChild(toast); }
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove('show'), duration);
}

// ── MODAL ──
function openModal(id) { const el = document.getElementById(id); if (el) el.classList.add('open'); }
function closeModal(id) { const el = document.getElementById(id); if (el) el.classList.remove('open'); }

// ── NAV ICONS (SVG icon bar like modern e-commerce) ──
function getNavHTML(activePage) {
  return `
<nav>
  <a href="/" class="logo">
    <img src="/images/logo.png" class="logo-img" onerror="this.style.display='none'" alt="MK"/>
    <div><div class="logo-text">Mithai<span class="logo-krishna">Krishna</span></div><div class="logo-sub">A TRADITIONAL 1950 PURE GHEE SWEETS</div></div>
  </a>
  <ul class="nav-links">
    <li><a href="/" ${activePage==='home'?'class="active"':''}>Home</a></li>
    <li><a href="/shop" ${activePage==='shop'?'class="active"':''}>Shop</a></li>
    <li><a href="/orders" ${activePage==='orders'?'class="active"':''}>My Orders</a></li>
    <li><a href="/contact" ${activePage==='contact'?'class="active"':''}>Contact</a></li>
  </ul>
  <div class="nav-icons">
    <!-- Instagram -->
    <a href="https://instagram.com" target="_blank" class="nav-icon-btn" title="Follow us on Instagram" aria-label="Instagram">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/>
      </svg>
    </a>
    <!-- Search -->
    <a href="/search" class="nav-icon-btn ${activePage==='search'?'active':''}" title="Search" aria-label="Search">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
      </svg>
    </a>
    <!-- Account -->
    <button class="nav-icon-btn" id="nav-auth-btn" onclick="openModal('auth-modal')" title="Account" aria-label="Account">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>
      </svg>
      <span class="nav-icon-label" id="nav-user-label"></span>
    </button>
    <!-- Cart -->
    <a href="/cart" class="nav-icon-btn nav-cart-icon ${activePage==='cart'?'active':''}" title="Cart" aria-label="Cart">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
        <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/>
      </svg>
      <span class="cart-badge cart-count" style="position:absolute;top:-6px;right:-6px">0</span>
    </a>
  </div>
</nav>`;
}

// ── NAV AUTH ──
function renderNavAuth() {
  const user = Auth.getUser();
  const token = Auth.getToken();
  const btn = document.getElementById('nav-auth-btn');
  const label = document.getElementById('nav-user-label');
  if (!btn) return;
  const isAdmin = user && ['admin','manager','staff'].includes(user.role);
  if (user && token) {
    if (label) { label.textContent = user.name.split(' ')[0]; label.style.display = 'block'; }
    if (isAdmin) btn.style.color = 'var(--gold)';
    btn.onclick = () => {
      let dd = document.getElementById('user-dropdown');
      if (dd) { dd.remove(); return; }
      dd = document.createElement('div');
      dd.id = 'user-dropdown';
      dd.style.cssText = 'position:fixed;top:72px;right:20px;background:white;border-radius:16px;box-shadow:0 8px 40px rgba(0,0,0,0.18);z-index:2000;min-width:210px;overflow:hidden;border:1px solid #f0e0d0';
      dd.innerHTML = `
        <div style="padding:16px 18px;border-bottom:1px solid #f5ede0;background:${isAdmin?'linear-gradient(135deg,#2C0A0A,#5a1010)':'var(--cream)'}">
          <div style="font-weight:800;color:${isAdmin?'#D4A843':'var(--text-dark)'};font-size:14px">${isAdmin?'🛡️':'👤'} ${user.name}</div>
          <div style="font-size:11px;color:${isAdmin?'rgba(212,168,67,0.7)':'var(--text-light)'};font-weight:600;text-transform:uppercase;letter-spacing:1px;margin-top:2px">${user.role||'Customer'}</div>
        </div>
        ${isAdmin?`
          <a href="/admin" style="display:flex;align-items:center;gap:10px;padding:13px 18px;background:#fff8f0;color:var(--red);text-decoration:none;font-size:14px;font-weight:700;border-bottom:1px solid #f5ede0" onmouseover="this.style.background='#fff0e0'" onmouseout="this.style.background='#fff8f0'">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
            Admin Panel →
          </a>`:
          `<a href="/profile" style="display:flex;align-items:center;gap:10px;padding:13px 18px;color:var(--text-dark);text-decoration:none;font-size:14px;font-weight:600;border-bottom:1px solid #f5ede0" onmouseover="this.style.background='#fff8f0'" onmouseout="this.style.background='white'">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
            My Profile
          </a>
          <a href="/orders" style="display:flex;align-items:center;gap:10px;padding:13px 18px;color:var(--text-dark);text-decoration:none;font-size:14px;font-weight:600;border-bottom:1px solid #f5ede0" onmouseover="this.style.background='#fff8f0'" onmouseout="this.style.background='white'">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/></svg>
            My Orders
          </a>`}
        <button onclick="Auth.logout()" style="display:flex;align-items:center;gap:10px;width:100%;padding:13px 18px;color:#ef4444;background:none;border:none;font-size:14px;font-weight:700;cursor:pointer;font-family:Nunito,sans-serif" onmouseover="this.style.background='#fff5f5'" onmouseout="this.style.background='none'">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
          Logout
        </button>`;
      document.body.appendChild(dd);
      setTimeout(() => {
        document.addEventListener('click', function closeDD(e) {
          if (!dd.contains(e.target) && e.target !== btn) { dd.remove(); document.removeEventListener('click', closeDD); }
        });
      }, 100);
    };
  } else {
    if (label) label.style.display = 'none';
    btn.onclick = () => window.location.href = '/account';
  }
  Cart.updateBadge();
}

// ── AUTH TAB SWITCH ──
function switchTab(tab) {
  const tabs = ['login','register','whatsapp'];
  tabs.forEach(t => {
    const form = document.getElementById('form-'+t);
    const btn = document.getElementById('tab-'+t);
    if (form) form.style.display = t === tab ? 'block' : 'none';
    if (btn) {
      if (t === tab) {
        btn.style.background = t === 'whatsapp' ? '#25D366' : 'var(--red)';
        btn.style.color = t === 'whatsapp' ? 'white' : 'var(--gold)';
        btn.style.fontWeight = '800';
      } else {
        btn.style.background = 'white';
        btn.style.color = '#888';
        btn.style.fontWeight = '600';
      }
    }
  });
  // Reset WA steps when switching to whatsapp tab
  if (tab === 'whatsapp') {
    document.getElementById('wa-step-1')?.style.setProperty('display','block');
    document.getElementById('wa-step-2')?.style.setProperty('display','none');
  }
}

// ── LOGIN ──
async function handleLogin(e) {
  if (e && e.preventDefault) e.preventDefault();
  const emailEl = document.getElementById('login-email');
  const passEl = document.getElementById('login-password');
  if (!emailEl || !passEl) return;
  const email = emailEl.value.trim();
  const password = passEl.value;
  if (!email || !password) { showToast('⚠️ Please enter email and password'); return; }
  const btn = e?.target || document.querySelector('#form-login .btn-primary');
  if (btn) { btn.textContent = 'Logging in...'; btn.disabled = true; }
  const data = await api('/auth/login', 'POST', { email, password });
  if (btn) { btn.textContent = 'Login →'; btn.disabled = false; }
  if (data.success) {
    Auth.setAuth(data.token, data.user);
    closeModal('auth-modal');
    showToast(`🎉 Welcome back, ${data.user.name}!`);
    renderNavAuth();
    if (typeof loadOrders === 'function') loadOrders();
  } else if (data.error === 'Failed to fetch' || data.error?.includes('network') || data.error?.includes('fetch')) {
    showToast('❌ Network error — please check your connection and try again.');
  } else {
    showToast('❌ ' + (data.error || 'Login failed. Check your email and password.'));
  }
}

// ── REGISTER ──
async function handleRegister(e) {
  if (e && e.preventDefault) e.preventDefault();
  const name = document.getElementById('reg-name')?.value.trim();
  const email = document.getElementById('reg-email')?.value.trim();
  const phone = document.getElementById('reg-phone')?.value.trim();
  const password = document.getElementById('reg-password')?.value;
  if (!name || !email || !password) { showToast('⚠️ Please fill Name, Email and Password'); return; }
  if (password.length < 6) { showToast('⚠️ Password must be at least 6 characters'); return; }
  const btn = e?.target || document.querySelector('#form-register .btn-primary');
  if (btn) { btn.textContent = 'Creating account...'; btn.disabled = true; }
  const data = await api('/auth/register', 'POST', { name, email, phone: phone || '', password });
  if (btn) { btn.textContent = 'Create Account →'; btn.disabled = false; }
  if (data.success) {
    Auth.setAuth(data.token, data.user);
    closeModal('auth-modal');
    showToast(`🎉 Welcome, ${data.user.name}! Account created.`);
    renderNavAuth();
    if (typeof loadOrders === 'function') loadOrders();
  } else {
    showToast('❌ ' + (data.error || 'Registration failed'));
  }
}


// ── WHATSAPP OTP LOGIN ──
let waOtpPhone = '';
let waOtpLink = '';

async function sendWhatsAppOTP() {
  const phone = document.getElementById('wa-phone-input')?.value?.trim();
  if (!phone || phone.replace(/\D/g,'').length < 10) {
    showToast('⚠️ Enter valid 10-digit phone number'); return;
  }
  const btn = document.getElementById('wa-send-otp-btn');
  if (btn) { btn.textContent = 'Sending...'; btn.disabled = true; }
  const data = await api('/wa-auth/send-otp', 'POST', { phone });
  if (btn) { btn.textContent = 'Send OTP via WhatsApp'; btn.disabled = false; }
  if (data.success) {
    waOtpPhone = phone;
    waOtpLink = data.waLink;
    // Show OTP step
    document.getElementById('wa-step-1')?.style.setProperty('display','none');
    document.getElementById('wa-step-2')?.style.setProperty('display','block');
    // Open WhatsApp to receive OTP
    window.open(data.waLink, '_blank');
    showToast('📱 WhatsApp opened! Get your OTP and enter below.');
    // Dev mode
    if (data.dev_otp) {
      document.getElementById('wa-otp-input').value = data.dev_otp;
      showToast('Dev mode OTP: ' + data.dev_otp, 5000);
    }
  } else {
    showToast('❌ ' + (data.error || 'Failed to send OTP'));
  }
}

async function verifyWhatsAppOTP() {
  const otp = document.getElementById('wa-otp-input')?.value?.trim();
  if (!otp || otp.length !== 6) { showToast('⚠️ Enter 6-digit OTP'); return; }
  const btn = document.getElementById('wa-verify-btn');
  if (btn) { btn.textContent = 'Verifying...'; btn.disabled = true; }
  const data = await api('/wa-auth/verify-otp', 'POST', { phone: waOtpPhone, otp });
  if (btn) { btn.textContent = 'Verify & Login'; btn.disabled = false; }
  if (data.success) {
    Auth.setAuth(data.token, data.user);
    closeModal('auth-modal');
    showToast('🎉 Welcome, ' + data.user.name + '!');
    renderNavAuth();
    if (typeof loadOrders === 'function') loadOrders();
  } else {
    showToast('❌ ' + (data.error || 'Invalid OTP'));
  }
}

function resendWhatsAppOTP() {
  document.getElementById('wa-step-1')?.style.setProperty('display','block');
  document.getElementById('wa-step-2')?.style.setProperty('display','none');
}

// ── EMOJI HELPER ──
function getSweetEmoji(name) {
  const map = {
    ladoo:'🟡', barfi:'🟤', halwa:'🟠', kaju:'⭐', katli:'💎',
    diwali:'🎉', coconut:'🥥', chocolate:'🍫', pista:'🟢', anjeer:'🫐',
    motichoor:'🟡', besan:'🟤', boondi:'🟡', gajar:'🥕', moong:'🫘',
    sev:'🥢', bhujia:'🟡', mixture:'🌀', mathri:'🫓', chivda:'🌾',
    namkeen:'🥨', chakli:'🌀', khakhra:'🫓', chikki:'🍫', peanut:'🥜'
  };
  const lc = (name || '').toLowerCase();
  for (const [k, v] of Object.entries(map)) if (lc.includes(k)) return v;
  return '🍬';
}


// ── FOOTER HTML ──
function getFooterHTML() {
  return `
  <footer style="background:#f5f0eb;border-top:1px solid #e0d8d0;font-family:'DM Sans',sans-serif">

    <!-- TOP: Logo + tagline + social -->
    <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:24px;padding:48px 8% 32px;border-bottom:1px solid #e0d8d0">
      <div style="display:flex;align-items:center;gap:18px">
        <img src="/images/logo.png" style="height:72px;width:72px;object-fit:contain;border-radius:50%;border:2px solid #e0d8d0" onerror="this.style.display='none'"/>
        <div>
          <div style="font-size:11px;font-weight:800;letter-spacing:3px;color:#8B1A1A;text-transform:uppercase;margin-bottom:6px">A SWEET TRADITION</div>
          <p style="font-size:14px;color:#4a4540;line-height:1.7;margin:0;max-width:380px">Rooted in our sweet traditions, we draw inspiration from the cherished practices of our ancestors.</p>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:14px">
        <span style="font-size:12px;font-weight:700;letter-spacing:2px;color:#7a7570;text-transform:uppercase">FOLLOW US</span>
        <a href="https://facebook.com" target="_blank" style="width:40px;height:40px;border-radius:50%;background:#1a1512;display:flex;align-items:center;justify-content:center;text-decoration:none" onmouseover="this.style.background='#8B1A1A'" onmouseout="this.style.background='#1a1512'"><svg width="17" height="17" viewBox="0 0 24 24" fill="white"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg></a>
        <a href="https://instagram.com" target="_blank" style="width:40px;height:40px;border-radius:50%;background:#1a1512;display:flex;align-items:center;justify-content:center;text-decoration:none" onmouseover="this.style.background='#8B1A1A'" onmouseout="this.style.background='#1a1512'"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg></a>
        
        <a href="https://wa.me/919032275566" target="_blank" style="width:40px;height:40px;border-radius:50%;background:#1a1512;display:flex;align-items:center;justify-content:center;text-decoration:none" onmouseover="this.style.background='#25D366'" onmouseout="this.style.background='#1a1512'"><svg width="17" height="17" viewBox="0 0 24 24" fill="white"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg></a>
      </div>
    </div>

    <!-- BOTTOM GRID -->
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr 1.4fr;gap:32px;padding:40px 8% 48px;align-items:start">
      <div>
        <h5 style="font-size:11px;font-weight:800;letter-spacing:2px;color:#7a7570;text-transform:uppercase;margin:0 0 18px">PRODUCTS</h5>
        <ul style="list-style:none;padding:0;margin:0">
          <li style="margin-bottom:12px"><a href="/shop" style="font-size:14px;color:#1a1512;text-decoration:none" onmouseover="this.style.color='#8B1A1A'" onmouseout="this.style.color='#1a1512'">All Products</a></li>
          <li style="margin-bottom:12px"><a href="/shop?type=sweet" style="font-size:14px;color:#1a1512;text-decoration:none" onmouseover="this.style.color='#8B1A1A'" onmouseout="this.style.color='#1a1512'">Sweets</a></li>
          <li style="margin-bottom:12px"><a href="/shop?type=namkeen" style="font-size:14px;color:#1a1512;text-decoration:none" onmouseover="this.style.color='#8B1A1A'" onmouseout="this.style.color='#1a1512'">Namkeen</a></li>
          <li style="margin-bottom:12px"><a href="/shop" style="font-size:14px;color:#1a1512;text-decoration:none" onmouseover="this.style.color='#8B1A1A'" onmouseout="this.style.color='#1a1512'">Gift Boxes</a></li>
          <li style="margin-bottom:12px"><a href="/shop" style="font-size:14px;color:#1a1512;text-decoration:none" onmouseover="this.style.color='#8B1A1A'" onmouseout="this.style.color='#1a1512'">Festival Special</a></li>
        </ul>
      </div>
      <div>
        <h5 style="font-size:11px;font-weight:800;letter-spacing:2px;color:#7a7570;text-transform:uppercase;margin:0 0 18px">SHOP ONLINE</h5>
        <ul style="list-style:none;padding:0;margin:0">
          <li style="margin-bottom:12px"><a href="/shop" style="font-size:14px;color:#1a1512;text-decoration:none" onmouseover="this.style.color='#8B1A1A'" onmouseout="this.style.color='#1a1512'">Visakhapatnam</a></li>
          <li style="margin-bottom:12px"><a href="/shop" style="font-size:14px;color:#1a1512;text-decoration:none" onmouseover="this.style.color='#8B1A1A'" onmouseout="this.style.color='#1a1512'">Pan India</a></li>
          <li style="margin-bottom:12px"><a href="/contact" style="font-size:14px;color:#1a1512;text-decoration:none" onmouseover="this.style.color='#8B1A1A'" onmouseout="this.style.color='#1a1512'">Bulk &amp; B2B</a></li>
          <li style="margin-bottom:12px"><a href="/contact" style="font-size:14px;color:#1a1512;text-decoration:none" onmouseover="this.style.color='#8B1A1A'" onmouseout="this.style.color='#1a1512'">Store Locations</a></li>
        </ul>
      </div>
      <div>
        <h5 style="font-size:11px;font-weight:800;letter-spacing:2px;color:#7a7570;text-transform:uppercase;margin:0 0 18px">QUICK LINKS</h5>
        <ul style="list-style:none;padding:0;margin:0">
          <li style="margin-bottom:12px"><a href="/" style="font-size:14px;color:#1a1512;text-decoration:none" onmouseover="this.style.color='#8B1A1A'" onmouseout="this.style.color='#1a1512'">Home</a></li>
          <li style="margin-bottom:12px"><a href="/shop" style="font-size:14px;color:#1a1512;text-decoration:none" onmouseover="this.style.color='#8B1A1A'" onmouseout="this.style.color='#1a1512'">Shop</a></li>
          <li style="margin-bottom:12px"><a href="/contact" style="font-size:14px;color:#1a1512;text-decoration:none" onmouseover="this.style.color='#8B1A1A'" onmouseout="this.style.color='#1a1512'">Contact Us</a></li>
          <li style="margin-bottom:12px"><a href="/orders" style="font-size:14px;color:#1a1512;text-decoration:none" onmouseover="this.style.color='#8B1A1A'" onmouseout="this.style.color='#1a1512'">My Orders</a></li>
          <li style="margin-bottom:12px"><a href="/account" style="font-size:14px;color:#1a1512;text-decoration:none" onmouseover="this.style.color='#8B1A1A'" onmouseout="this.style.color='#1a1512'">My Account</a></li>
        </ul>
      </div>
      <div>
        <h5 style="font-size:11px;font-weight:800;letter-spacing:2px;color:#7a7570;text-transform:uppercase;margin:0 0 18px">POLICIES</h5>
        <ul style="list-style:none;padding:0;margin:0">
          <li style="margin-bottom:12px"><a href="/terms" style="font-size:14px;color:#1a1512;text-decoration:none" onmouseover="this.style.color='#8B1A1A'" onmouseout="this.style.color='#1a1512'">Privacy Policy</a></li>
          <li style="margin-bottom:12px"><a href="/terms" style="font-size:14px;color:#1a1512;text-decoration:none" onmouseover="this.style.color='#8B1A1A'" onmouseout="this.style.color='#1a1512'">Terms &amp; Conditions</a></li>
          <li style="margin-bottom:12px"><a href="/terms" style="font-size:14px;color:#1a1512;text-decoration:none" onmouseover="this.style.color='#8B1A1A'" onmouseout="this.style.color='#1a1512'">Shipping Policy</a></li>
          <li style="margin-bottom:12px"><a href="/terms" style="font-size:14px;color:#1a1512;text-decoration:none" onmouseover="this.style.color='#8B1A1A'" onmouseout="this.style.color='#1a1512'">Refund Policy</a></li>
        </ul>
      </div>
      <div>
        <h5 style="font-size:20px;font-weight:600;font-family:'Cormorant Garamond',serif;color:#1a1512;margin:0 0 16px;letter-spacing:-0.3px">Corporate Office</h5>
        <div style="font-size:14px;font-weight:700;color:#1a1512;margin-bottom:14px">MithaiKrishna</div>
        <div style="display:flex;gap:12px;align-items:flex-start;margin-bottom:12px;font-size:13px;color:#4a4540;line-height:1.6"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#7a7570" stroke-width="2" style="flex-shrink:0;margin-top:2px"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg><span>Opp. ANR Shopping Mall,<br>Dwaraka Nagar,<br>Visakhapatnam – 530016</span></div>
        <div style="display:flex;gap:12px;align-items:center;margin-bottom:10px;font-size:13px;color:#4a4540"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#7a7570" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.07 3.32 2 2 0 0 1 3.06 1H6a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.09 8.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg><a href="tel:+919032275566" style="color:#4a4540;text-decoration:none" onmouseover="this.style.color='#8B1A1A'" onmouseout="this.style.color='#4a4540'">+91 90322 75566</a></div>
        <div style="display:flex;gap:12px;align-items:center;font-size:13px;color:#4a4540"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#7a7570" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg><a href="mailto:mithaikrishna.sales@gmail.com" style="color:#4a4540;text-decoration:none" onmouseover="this.style.color='#8B1A1A'" onmouseout="this.style.color='#4a4540'">mithaikrishna.sales@gmail.com</a></div>
      </div>
    </div>

    <!-- BOTTOM BAR -->
    <div style="border-top:1px solid #e0d8d0;padding:20px 8%;text-align:center;font-size:12px;color:#7a7570">
      © 2026 MithaiKrishna. All rights reserved. Made with ❤️ in Visakhapatnam, Andhra Pradesh.
    </div>
  </footer>`;
}

document.addEventListener('DOMContentLoaded', renderNavAuth);

// ── MOBILE HAMBURGER MENU ─────────────────────────────────────
document.addEventListener('DOMContentLoaded', function() {
  const nav = document.querySelector('nav');
  if (!nav) return;
  const hamburger = document.createElement('button');
  hamburger.className = 'hamburger';
  hamburger.setAttribute('aria-label', 'Menu');
  hamburger.innerHTML = '<span></span><span></span><span></span>';
  nav.appendChild(hamburger);

  const currentPath = window.location.pathname;
  const navItems = [
    { href:'/', icon:'🏠', label:'Home' },
    { href:'/shop', icon:'🍬', label:'Shop' },
    { href:'/orders', icon:'📦', label:'My Orders' },
    { href:'/contact', icon:'📞', label:'Contact' },
    { href:'/search', icon:'🔍', label:'Search' },
  ];

  const drawer = document.createElement('div');
  drawer.className = 'mobile-drawer';
  drawer.id = 'mobile-drawer';
  drawer.innerHTML = `
    <ul>
      ${navItems.map(item => `
        <li><a href="${item.href}" ${currentPath===item.href?'class="active"':''}>
          <span>${item.icon}</span>${item.label}
        </a></li>`).join('')}
    </ul>
    <div class="mobile-drawer-footer">
      <a href="/cart">🛒 View Cart</a>
    </div>`;

  const overlay = document.createElement('div');
  overlay.className = 'drawer-overlay';
  overlay.id = 'drawer-overlay';
  document.body.appendChild(drawer);
  document.body.appendChild(overlay);

  function openDrawer() { hamburger.classList.add('open'); drawer.classList.add('open'); overlay.classList.add('open'); document.body.style.overflow='hidden'; }
  function closeDrawer() { hamburger.classList.remove('open'); drawer.classList.remove('open'); overlay.classList.remove('open'); document.body.style.overflow=''; }

  hamburger.addEventListener('click', () => drawer.classList.contains('open') ? closeDrawer() : openDrawer());
  overlay.addEventListener('click', closeDrawer);
  drawer.querySelectorAll('a').forEach(a => a.addEventListener('click', closeDrawer));
  window.addEventListener('popstate', closeDrawer);
});

// ── MOBILE BOTTOM NAV BAR ────────────────────────────────────
document.addEventListener('DOMContentLoaded', function() {
  const path = window.location.pathname;

  const bnav = document.createElement('nav');
  bnav.className = 'mobile-bottom-nav';
  bnav.id = 'mobile-bottom-nav';

  const items = [
    { href:'/', label:'Home', active:path==='/',
      svg:'<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>' },
    { href:'/shop', label:'Shop', active:path==='/shop',
      svg:'<path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/>' },
    { href:'/cart', label:'Cart', active:path==='/cart', isCart:true,
      svg:'<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>' },
    { href:'/orders', label:'Orders', active:path==='/orders',
      svg:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>' },
    { href:'/account', label:'Account', active:path==='/account'||path==='/profile',
      svg:'<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>' },
  ];

  bnav.innerHTML = items.map(item => `
    <a href="${item.href}" class="${item.active ? 'active' : ''}">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${item.svg}</svg>
      ${item.isCart ? `<span class="bnav-cart-count cart-count" style="position:absolute;top:3px;right:calc(50% - 16px);background:#8B1A1A;color:white;border-radius:50%;width:15px;height:15px;font-size:9px;font-weight:800;display:none;align-items:center;justify-content:center">0</span>` : ''}
      <span>${item.label}</span>
    </a>`).join('');

  document.body.appendChild(bnav);

  // Sync cart count to bottom nav badge
  function syncCartBadge() {
    const count = Cart ? Cart.count() : 0;
    const badge = bnav.querySelector('.bnav-cart-count');
    if (badge) {
      badge.textContent = count;
      badge.style.display = count > 0 ? 'flex' : 'none';
    }
  }
  setTimeout(syncCartBadge, 500);
  document.addEventListener('cart-updated', syncCartBadge);
});


document.addEventListener('DOMContentLoaded', function() {
  const slider = document.getElementById('slider');
  if (!slider) return;
  let startX = 0, startY = 0;
  slider.addEventListener('touchstart', e => { startX = e.touches[0].clientX; startY = e.touches[0].clientY; }, { passive:true });
  slider.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - startX;
    const dy = e.changedTouches[0].clientY - startY;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 50) {
      if (typeof changeSlide === 'function') changeSlide(dx < 0 ? 1 : -1);
    }
  }, { passive:true });
});

// ── MITHAIKRISHNA HELP CHATBOT WIDGET ──────────────────────────────────
document.addEventListener('DOMContentLoaded', function() {
  const WA_NUMBER = '919032275566';

  const style = document.createElement('style');
  style.textContent = `
    #wa-widget-btn { position:fixed;bottom:24px;right:24px;width:60px;height:60px;background:linear-gradient(135deg,#8B1A1A,#6B1010);border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;z-index:9990;box-shadow:0 4px 20px rgba(139,26,26,0.4);transition:all 0.28s;border:none }
    #wa-widget-btn:hover { transform:scale(1.1);box-shadow:0 6px 28px rgba(139,26,26,0.6) }
    #wa-widget-btn svg { width:28px;height:28px }
    #wa-widget-bubble { position:fixed;bottom:96px;right:24px;background:white;border-radius:16px;width:320px;max-height:70vh;box-shadow:0 8px 40px rgba(0,0,0,0.18);z-index:9989;display:none;flex-direction:column;overflow:hidden;font-family:'DM Sans',sans-serif;border:1.5px solid #f0e0d0;transform:translateY(10px);opacity:0;transition:all 0.28s }
    #wa-widget-bubble.open { display:flex;transform:translateY(0);opacity:1 }
    .wa-bubble-header { background:linear-gradient(135deg,#8B1A1A,#6B1010);padding:16px 18px;display:flex;align-items:center;gap:12px;flex-shrink:0 }
    .wa-bubble-avatar { width:42px;height:42px;background:rgba(255,255,255,0.15);border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:22px;flex-shrink:0 }
    .wa-bubble-name { font-size:15px;font-weight:800;color:white;margin:0 }
    .wa-bubble-status { font-size:11px;color:rgba(255,255,255,0.85);margin:2px 0 0;display:flex;align-items:center;gap:4px }
    .wa-status-dot { width:7px;height:7px;background:#a0f0b0;border-radius:50%;display:inline-block;animation:waPulse 2s infinite }
    @keyframes waPulse { 0%,100%{opacity:1}50%{opacity:0.4} }
    .wa-bubble-body { padding:16px;overflow-y:auto;flex:1 }
    .wa-chat-msg { background:#fdf6f0;border-radius:12px 12px 12px 4px;padding:12px 14px;font-size:13px;color:#1a1512;line-height:1.6;margin-bottom:12px;border:1px solid #f0e0d0 }
    .wa-quick-label { font-size:11px;font-weight:800;color:#7a7570;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px }
    .wa-quick-btn { width:100%;text-align:left;padding:10px 12px;background:#faf7f4;border:1.5px solid #f0e0d0;border-radius:9px;cursor:pointer;font-size:13px;font-weight:600;color:#1a1512;margin-bottom:6px;transition:all 0.18s;font-family:'DM Sans',sans-serif;display:block;text-decoration:none}
    .wa-quick-btn:hover { background:#8B1A1A;color:white;border-color:#8B1A1A }
    .wa-back-btn { background:none;border:none;color:#8B1A1A;font-size:12px;font-weight:700;cursor:pointer;padding:0 0 12px;font-family:'DM Sans',sans-serif;display:flex;align-items:center;gap:4px }
    .wa-order-card { background:#faf7f4;border:1px solid #f0e0d0;border-radius:10px;padding:10px 12px;margin-bottom:8px;font-size:12px }
    .wa-order-card .oid { font-weight:800;color:#8B1A1A }
    .wa-order-card .ostatus { display:inline-block;margin-top:4px;font-weight:700;padding:2px 8px;border-radius:20px;font-size:10px;background:#f0e0d0 }
    .wa-input-row { display:flex;gap:8px;margin-bottom:10px }
    .wa-input-row input, .wa-input-row select, .wa-input-row textarea { flex:1;border:1.5px solid #e0d8d0;border-radius:9px;padding:9px 12px;font-size:13px;font-family:'DM Sans',sans-serif;outline:none }
    .wa-input-row input:focus, .wa-input-row select:focus, .wa-input-row textarea:focus { border-color:#8B1A1A }
    .wa-go-btn { background:#8B1A1A;border:none;border-radius:9px;padding:9px 16px;color:white;font-weight:700;font-size:13px;cursor:pointer;font-family:'DM Sans',sans-serif;width:100%;margin-top:4px }
    .wa-go-btn:hover { background:#6B1010 }
    .wa-wa-link { display:flex;align-items:center;gap:10px;background:#f0fdf4;border:1.5px solid #86efac;border-radius:10px;padding:12px;text-decoration:none;margin-top:8px }
    #wa-notif-badge { position:absolute;top:-2px;right:-2px;width:18px;height:18px;background:#ff4444;color:white;border-radius:50%;font-size:10px;font-weight:800;display:flex;align-items:center;justify-content:center;font-family:'DM Sans',sans-serif;border:2px solid white }
  `;
  document.head.appendChild(style);

  const html = `
    <div id="wa-widget-bubble">
      <div class="wa-bubble-header">
        <div class="wa-bubble-avatar">🪔</div>
        <div>
          <div class="wa-bubble-name">MithaiKrishna Help</div>
          <div class="wa-bubble-status"><span class="wa-status-dot"></span> Typically replies instantly</div>
        </div>
        <button onclick="toggleWA()" style="margin-left:auto;background:none;border:none;color:rgba(255,255,255,0.8);cursor:pointer;font-size:20px;line-height:1;padding:0">×</button>
      </div>
      <div class="wa-bubble-body" id="wa-bubble-body"></div>
    </div>
    <button id="wa-widget-btn" onclick="toggleWA()" title="Need help?">
      <svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z"/></svg>
      <span id="wa-notif-badge" style="display:none">1</span>
    </button>
  `;

  const container = document.createElement('div');
  container.innerHTML = html;
  document.body.appendChild(container);

  setTimeout(() => {
    const badge = document.getElementById('wa-notif-badge');
    if (badge) badge.style.display = 'flex';
  }, 3000);

  window.openWAToMenu = function() {
    const bubble = document.getElementById('wa-widget-bubble');
    const badge = document.getElementById('wa-notif-badge');
    if (!bubble) return;
    if (!bubble.classList.contains('open')) {
      bubble.style.display = 'flex';
      setTimeout(() => bubble.classList.add('open'), 10);
    }
    if (badge) badge.style.display = 'none';
    showWAMenu();
  };

  window.toggleWA = function() {
    const bubble = document.getElementById('wa-widget-bubble');
    const badge = document.getElementById('wa-notif-badge');
    if (!bubble) return;
    const isOpen = bubble.classList.contains('open');
    if (isOpen) {
      bubble.classList.remove('open');
      setTimeout(() => { if (!bubble.classList.contains('open')) bubble.style.display = 'none'; }, 280);
    } else {
      bubble.style.display = 'flex';
      setTimeout(() => bubble.classList.add('open'), 10);
      if (badge) badge.style.display = 'none';
      if (!window._waMenuShown) { showWAMenu(); window._waMenuShown = true; }
    }
  };

  // ── MAIN MENU ──
  window.showWAMenu = function() {
    const body = document.getElementById('wa-bubble-body');
    body.innerHTML = `
      <div class="wa-chat-msg">👋 Hi! How can we help you today?</div>
      <div class="wa-quick-label">Quick Options</div>
      <button class="wa-quick-btn" onclick="waOrderStatus()">📦 Where's my order?</button>
      <button class="wa-quick-btn" onclick="waZoneCheck()">📍 Do you deliver to my area?</button>
      <button class="wa-quick-btn" onclick="waHuman()">🙋 Need more help?</button>
    `;
  };

  function backBtn() {
    return `<button class="wa-back-btn" onclick="showWAMenu()">← Back to menu</button>`;
  }

  // ── 1. WHERE'S MY ORDER ──
  window.waOrderStatus = async function() {
    const body = document.getElementById('wa-bubble-body');
    body.innerHTML = backBtn() + `<div class="wa-chat-msg">⏳ Checking your orders...</div>`;
    if (!(Auth.isLoggedIn && Auth.isLoggedIn())) {
      body.innerHTML = backBtn() + `
        <div class="wa-chat-msg">To keep order details private, please log in first — or track any order with just your Order ID + phone number.</div>
        <a href="/account?return=/track" class="wa-quick-btn" style="text-align:center">🔐 Log In</a>
        <a href="/track" class="wa-quick-btn" style="text-align:center">📦 Track My Order</a>`;
      return;
    }
    try {
      const orders = await api('/orders/my');
      if (!Array.isArray(orders) || !orders.length) {
        body.innerHTML = backBtn() + `<div class="wa-chat-msg">You don't have any orders yet. <a href="/shop">Start shopping →</a></div>`;
        return;
      }
      const recent = orders.slice(0, 3);
      body.innerHTML = backBtn() + `<div class="wa-chat-msg">Here are your recent orders:</div>` +
        recent.map(o => `
          <div class="wa-order-card">
            <div class="oid">#MK-${String(o.id).padStart(5,'0')}</div>
            <div class="ostatus">${(o.status||'').replace(/_/g,' ')}</div>
            <div style="margin-top:6px"><a href="/track?id=${o.id}" style="color:#8B1A1A;font-weight:700;text-decoration:none">View full details →</a></div>
          </div>`).join('');
    } catch(e) {
      body.innerHTML = backBtn() + `<div class="wa-chat-msg">Couldn't load your orders right now. <a href="/orders">Check My Orders page →</a></div>`;
    }
  };

  // ── DELIVERY ZONE CHECK ──
  window.waZoneCheck = function() {
    const body = document.getElementById('wa-bubble-body');
    body.innerHTML = backBtn() + `
      <div class="wa-chat-msg">📍 Enter your pincode and I'll check if we deliver there:</div>
      <div class="wa-input-row"><input id="wa-pincode" placeholder="e.g. 530016" maxlength="6"/></div>
      <button class="wa-go-btn" onclick="waCheckPincode()">Check</button>
      <div id="wa-zone-result" style="margin-top:10px;font-size:13px;font-weight:600"></div>`;
  };
  window.waCheckPincode = async function() {
    const pin = document.getElementById('wa-pincode').value.trim();
    const resultEl = document.getElementById('wa-zone-result');
    if (!/^\d{6}$/.test(pin)) { resultEl.innerHTML = '⚠️ Please enter a valid 6-digit pincode'; return; }
    resultEl.innerHTML = '⏳ Checking...';
    try {
      const data = await fetch('/api/admin/zones/check?pincode=' + pin).then(r=>r.json());
      if (data.available) {
        resultEl.innerHTML = `<span style="color:#16a34a">✅ Yes! We deliver to ${data.area||'your area'}${data.delivery_time ? ' — '+data.delivery_time : ''}.</span>`;
      } else {
        resultEl.innerHTML = `<span style="color:#d97706">🚚 We deliver Pan-India via courier! Delivery time may vary for your area.</span>`;
      }
    } catch(e) { resultEl.innerHTML = '⚠️ Could not check right now, please try again.'; }
  };

  // ── TALK TO A REAL PERSON ──
  window.waHuman = async function() {
    const body = document.getElementById('wa-bubble-body');
    if (Auth.isLoggedIn && Auth.isLoggedIn()) {
      body.innerHTML = backBtn() + `<div class="wa-chat-msg">⏳ Checking your existing requests...</div>`;
      try {
        const tickets = await api('/admin/tickets/my');
        const openTicket = Array.isArray(tickets) ? tickets.find(t => t.status === 'open' || t.status === 'in_progress') : null;
        if (openTicket) {
          waShowExistingTicketChoice(openTicket);
          return;
        }
      } catch(e) { /* fall through to normal flow if this check fails */ }
    }
    waShowNewRequestForm();
  };

  window.waShowExistingTicketChoice = function(ticket) {
    const body = document.getElementById('wa-bubble-body');
    body.innerHTML = backBtn() + `
      <div class="wa-chat-msg">You already have an open request:</div>
      <div class="wa-order-card">
        <div class="oid">#${ticket.id} — ${ticket.subject || 'Support Request'}</div>
        <div class="ostatus">${(ticket.status||'').replace(/_/g,' ')}</div>
      </div>
      <button class="wa-quick-btn" onclick="waContinueTicket(${ticket.id})">💬 Continue this conversation</button>
      <button class="wa-quick-btn" onclick="waShowNewRequestForm()">➕ Start a new request instead</button>`;
  };

  window.waContinueTicket = function(ticketId) {
    const body = document.getElementById('wa-bubble-body');
    body.innerHTML = backBtn() + `
      <div class="wa-chat-msg">Add your follow-up message for ticket #${ticketId}:</div>
      <div class="wa-input-row"><textarea id="wa-followup-msg" rows="3" placeholder="Type your message..."></textarea></div>
      <button class="wa-go-btn" onclick="waSubmitFollowup(${ticketId})">Send Follow-up</button>`;
  };

  window.waSubmitFollowup = async function(ticketId) {
    const message = document.getElementById('wa-followup-msg').value.trim();
    const body = document.getElementById('wa-bubble-body');
    if (!message) { showToast('⚠️ Please type a message'); return; }
    const data = await api('/admin/tickets/' + ticketId + '/reply', 'POST', { message });
    if (data.success !== false && !data.error) {
      body.innerHTML = backBtn() + `<div class="wa-chat-msg">✅ Added to ticket #${ticketId}. We'll get back to you shortly.</div>`;
    } else {
      body.innerHTML = backBtn() + `<div class="wa-chat-msg">⚠️ Something went wrong. Please try WhatsApp instead — <a href="https://wa.me/${WA_NUMBER}" target="_blank">click here</a>.</div>`;
    }
  };

  window.waShowNewRequestForm = function() {
    const body = document.getElementById('wa-bubble-body');
    body.innerHTML = backBtn() + `
      <div class="wa-chat-msg">No problem! Choose how you'd like to reach us:</div>
      <a href="https://wa.me/${WA_NUMBER}?text=${encodeURIComponent('Hi! I need help with something not covered by the quick options.')}" target="_blank" class="wa-wa-link">
        <span style="font-size:22px">💬</span>
        <div><div style="font-weight:800;font-size:13px;color:#166534">Chat on WhatsApp</div><div style="font-size:11px;color:#166534">Fastest response</div></div>
      </a>
      <div class="wa-quick-label" style="margin-top:14px">Or Submit a Support Ticket</div>
      <div class="wa-input-row"><input id="wa-h-name" placeholder="Your name" value="${Auth.getUser()?.name || ''}"/></div>
      <div class="wa-input-row"><input id="wa-h-email" placeholder="Your email" value="${Auth.getUser()?.email || ''}"/></div>
      <div class="wa-input-row"><textarea id="wa-h-msg" rows="2" placeholder="How can we help?"></textarea></div>
      <button class="wa-go-btn" onclick="waSubmitHuman()">Submit Ticket</button>`;
  };
  window.waSubmitHuman = async function() {
    const name = document.getElementById('wa-h-name').value.trim();
    const email = document.getElementById('wa-h-email').value.trim();
    const message = document.getElementById('wa-h-msg').value.trim();
    const body = document.getElementById('wa-bubble-body');
    if (!name || !email || !message) { showToast('⚠️ Please fill in all fields'); return; }
    const data = await api('/admin/tickets', 'POST', {
      name, email, subject: 'General Support Request', message,
      priority: 'normal', user_id: Auth.getUser()?.id || null
    });
    if (data.success !== false && !data.error) {
      body.innerHTML = backBtn() + `<div class="wa-chat-msg">✅ Got it! We'll reply to <strong>${email}</strong> shortly.</div>`;
    } else {
      body.innerHTML = backBtn() + `<div class="wa-chat-msg">⚠️ Something went wrong. Please try WhatsApp instead — <a href="https://wa.me/${WA_NUMBER}" target="_blank">click here</a>.</div>`;
    }
  };
});

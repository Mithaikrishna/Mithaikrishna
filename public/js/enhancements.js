// ── PAGE LOADER ──
function initLoader() {
  const loader = document.getElementById('page-loader');
  if (!loader) return;
  window.addEventListener('load', () => {
    setTimeout(() => loader.classList.add('hidden'), 800);
    setTimeout(() => loader.remove(), 1400);
  });
}

// ── BACK TO TOP ──
function initBackToTop() {
  const btn = document.getElementById('back-top-btn');
  if (!btn) return;
  window.addEventListener('scroll', () => {
    btn.classList.toggle('show', window.scrollY > 400);
  });
  btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
}

// ── SCROLL REVEAL ──
function initScrollReveal() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); observer.unobserve(e.target); } });
  }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
  document.querySelectorAll('.reveal, .reveal-left, .reveal-right').forEach(el => observer.observe(el));
}

// ── COUNTER ANIMATION ──
function animateCounter(el) {
  const target = parseInt(el.getAttribute('data-target'));
  const suffix = el.getAttribute('data-suffix') || '';
  const duration = 2000;
  const step = target / (duration / 16);
  let current = 0;
  const timer = setInterval(() => {
    current = Math.min(current + step, target);
    el.textContent = Math.floor(current).toLocaleString('en-IN') + suffix;
    if (current >= target) clearInterval(timer);
  }, 16);
}

function initCounters() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.querySelectorAll('[data-target]').forEach(animateCounter);
        observer.unobserve(e.target);
      }
    });
  }, { threshold: 0.3 });
  const statsSection = document.getElementById('stats-section');
  if (statsSection) observer.observe(statsSection);
}

// ── RECENTLY VIEWED ──
const RecentlyViewed = {
  key: 'mk_recently_viewed',
  get() { try { return JSON.parse(localStorage.getItem(this.key) || '[]'); } catch(e) { return []; } },
  add(product) {
    let items = this.get().filter(p => p.id !== product.id);
    items.unshift({ id: product.id, name: product.name, price: product.price, image: product.image, type: product.type });
    if (items.length > 8) items = items.slice(0, 8);
    localStorage.setItem(this.key, JSON.stringify(items));
  },
  render(containerId) {
    const items = this.get();
    const container = document.getElementById(containerId);
    if (!container || !items.length) return;
    container.closest('.recently-viewed')?.style.setProperty('display', 'block');
    container.innerHTML = items.map(p => `
      <a href="/shop?type=${p.type||'sweet'}" class="rv-card" onclick="RecentlyViewed.add(${JSON.stringify(p)})">
        ${p.image ? `<img src="${p.image}" style="width:60px;height:60px;object-fit:cover;border-radius:8px;margin-bottom:8px"/>` : `<span class="rv-emoji">${getSweetEmoji(p.name)}</span>`}
        <div class="rv-name">${p.name}</div>
        <div class="rv-price">₹${p.price}</div>
      </a>`).join('');
  }
};

// ── QUICK VIEW ──
function openQuickView(product) {
  RecentlyViewed.add(product);
  let modal = document.getElementById('quick-view-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'quick-view-modal';
    modal.className = 'modal-overlay';
    modal.onclick = (e) => { if (e.target === modal) modal.classList.remove('open'); };
    document.body.appendChild(modal);
  }
  modal.innerHTML = `
    <div class="modal quick-view-modal" style="position:relative;max-width:680px">
      <button class="modal-close" onclick="document.getElementById('quick-view-modal').classList.remove('open')">×</button>
      <div class="quick-view-grid">
        <div class="quick-view-img">
          ${product.image ? `<img src="${product.image}" alt="${product.name}"/>` : getSweetEmoji(product.name)}
        </div>
        <div>
          <div style="font-size:11px;color:var(--text-light);font-weight:700;letter-spacing:2px;text-transform:uppercase;margin-bottom:8px">${product.category_name || (product.type === 'namkeen' ? '🥨 Namkeen' : '🍬 Sweet')}</div>
          <div class="quick-view-name">${product.name}</div>
          <div class="quick-view-price">₹${product.price} <span style="font-size:14px;color:var(--text-light);font-weight:600">${product.weight || ''}</span></div>
          <div class="quick-view-desc">${product.description || 'Fresh handcrafted with pure ghee.'}</div>
          <div class="quick-view-qty">
            <label>Qty:</label>
            <div style="display:flex;align-items:center;gap:10px">
              <button class="qty-btn" onclick="qvChangeQty(-1)">−</button>
              <span id="qv-qty" class="qty-num">1</span>
              <button class="qty-btn" onclick="qvChangeQty(1)">+</button>
            </div>
          </div>
          <button class="btn-primary" style="width:100%;font-size:15px;padding:14px" onclick="qvAddToCart()">
            🛒 Add to Cart
          </button>
          <div style="margin-top:12px;font-size:12px;color:var(--text-light);font-weight:600;text-align:center">
            ✅ Fresh Daily &nbsp;|&nbsp; 🧈 Pure Ghee &nbsp;|&nbsp; 🚚 Fast Delivery
          </div>
        </div>
      </div>
    </div>`;
  modal.__product = product;
  modal.classList.add('open');
}

function qvChangeQty(delta) {
  const el = document.getElementById('qv-qty');
  if (!el) return;
  const newVal = Math.max(1, parseInt(el.textContent) + delta);
  el.textContent = newVal;
}

function qvAddToCart() {
  const modal = document.getElementById('quick-view-modal');
  const qty = parseInt(document.getElementById('qv-qty')?.textContent || '1');
  if (modal?.__product) {
    Cart.add(modal.__product, qty);
    modal.classList.remove('open');
  }
}

// ── FESTIVAL POPUP ──
function showFestivalPopup() {
  if (localStorage.getItem('mk_popup_shown')) return;
  setTimeout(() => {
    const popup = document.getElementById('festival-popup');
    if (popup) popup.style.display = 'flex';
  }, 4000);
}

function closeFestivalPopup() {
  const popup = document.getElementById('festival-popup');
  if (popup) popup.style.display = 'none';
  localStorage.setItem('mk_popup_shown', '1');
}

function resetPopup() { localStorage.removeItem('mk_popup_shown'); }

// ── COOKIE CONSENT ──
function initCookieConsent() {
  if (localStorage.getItem('mk_cookie_ok')) return;
  const bar = document.getElementById('cookie-bar');
  if (bar) bar.style.display = 'flex';
}

function acceptCookies() {
  localStorage.setItem('mk_cookie_ok', '1');
  const bar = document.getElementById('cookie-bar');
  if (bar) bar.style.display = 'none';
}

// ── INIT ALL ──
document.addEventListener('DOMContentLoaded', () => {
  initLoader();
  initBackToTop();
  setTimeout(initScrollReveal, 100);
  initCounters();
  showFestivalPopup();
  initCookieConsent();
  RecentlyViewed.render('recently-viewed-grid');
});

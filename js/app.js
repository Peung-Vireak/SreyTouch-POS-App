/**
 * MOROKOT Mini POS - Modular Frontend Application (js/app.js)
 * Features: 0ms localStorage product cache, Offline Sync Queue with auto-retry,
 * Web Audio beep, USB/Bluetooth & Camera barcode scanning, Mixed USD+KHR currency,
 * Hold/Recall bills, Safe Voiding, Shift Summary, and 300x300px Drive image upload.
 */
(function () {
  'use strict';

  const STORAGE = {
    API_URL: 'pos_api_url',
    SESSION: 'pos_session',
    PRODUCTS: 'pos_products_cache',
    SETTINGS: 'pos_settings',
    QUEUE: 'pos_sync_queue',
    HELD: 'pos_held_bills',
    LOCAL_SALES: 'pos_local_sales',
    LOCAL_SALE_ITEMS: 'pos_local_sale_items'
  };

  const DEFAULT_SETTINGS = {
    shop_name: 'ស្រី ទូច POS',
    shop_phone: '012 345 678',
    shop_address: 'Phnom Penh, Cambodia',
    exchange_rate: 4100,
    receipt_footer: 'សូមអរគុណ! Thank you for shopping!',
    printer_width: '80mm',
    qr_aba_url: '',
    qr_acleda_url: '',
    qr_wing_url: ''
  };

  const SAMPLE_PRODUCTS = [
    { id: 'PRD_00000001', barcode: '8850123400001', name: 'កូកាកូឡា (Coca-Cola 330ml)', category: 'ភេសជ្ជៈ', unit: 'កំប៉ុង', cost_price: 0.45, sell_price: 0.75, stock_qty: 48, min_stock: 10, image_url: '', status: 'ACTIVE' },
    { id: 'PRD_00000002', barcode: '8850123400002', name: 'ស្ទីងក្រហម (Sting Red)', category: 'ភេសជ្ជៈ', unit: 'ដប', cost_price: 0.45, sell_price: 0.75, stock_qty: 4, min_stock: 10, image_url: '', status: 'ACTIVE' },
    { id: 'PRD_00000003', barcode: '8850123400003', name: 'ទឹកសុទ្ធដាសានី (Dasani 500ml)', category: 'ភេសជ្ជៈ', unit: 'ដប', cost_price: 0.18, sell_price: 0.35, stock_qty: 72, min_stock: 12, image_url: '', status: 'ACTIVE' },
    { id: 'PRD_00000004', barcode: '8850123400004', name: 'កាហ្វេដប Amazon Iced', category: 'ភេសជ្ជៈ', unit: 'ដប', cost_price: 1.00, sell_price: 1.50, stock_qty: 16, min_stock: 5, image_url: '', status: 'ACTIVE' },
    { id: 'PRD_00000005', barcode: '8850123400005', name: 'មីម៉ាម៉ា រសជាតិធម្មតា (Mama)', category: 'គ្រឿងទេស', unit: 'កញ្ចប់', cost_price: 0.25, sell_price: 0.40, stock_qty: 60, min_stock: 15, image_url: '', status: 'ACTIVE' },
    { id: 'PRD_00000006', barcode: '8850123400006', name: 'ទឹកត្រីកោះកុង 700ml', category: 'គ្រឿងទេស', unit: 'ដប', cost_price: 1.35, sell_price: 2.00, stock_qty: 3, min_stock: 5, image_url: '', status: 'ACTIVE' },
    { id: 'PRD_00000007', barcode: '8850123400007', name: 'ប្រេងឆា Simply 1L', category: 'គ្រឿងទេស', unit: 'ដប', cost_price: 2.10, sell_price: 2.80, stock_qty: 14, min_stock: 5, image_url: '', status: 'ACTIVE' },
    { id: 'PRD_00000008', barcode: '8850123400008', name: 'សាប៊ូកក់សក់ Clear Men', category: 'គ្រឿងសម្អាង', unit: 'ដប', cost_price: 3.40, sell_price: 4.50, stock_qty: 9, min_stock: 4, image_url: '', status: 'ACTIVE' },
    { id: 'PRD_00000009', barcode: '8850123400009', name: 'ថ្នាំដុសធ្មេញ Colgate 150g', category: 'គ្រឿងសម្អាង', unit: 'ប្រអប់', cost_price: 1.50, sell_price: 2.25, stock_qty: 2, min_stock: 5, image_url: '', status: 'ACTIVE' },
    { id: 'PRD_00000010', barcode: '8850123400010', name: 'ដំឡូងបំពង Lay\'s Classic', category: 'នំចំណី', unit: 'កញ្ចប់', cost_price: 0.85, sell_price: 1.25, stock_qty: 22, min_stock: 6, image_url: '', status: 'ACTIVE' },
    { id: 'PRD_00000011', barcode: '8850123400011', name: 'នំ Oreo វ៉ានីឡា', category: 'នំចំណី', unit: 'កញ្ចប់', cost_price: 0.65, sell_price: 1.00, stock_qty: 18, min_stock: 6, image_url: '', status: 'ACTIVE' },
    { id: 'PRD_00000012', barcode: '8850123400012', name: 'សូកូឡា KitKat 4F', category: 'នំចំណី', unit: 'ដុំ', cost_price: 0.75, sell_price: 1.10, stock_qty: 5, min_stock: 6, image_url: '', status: 'ACTIVE' }
  ];

  const DEFAULT_API_URL = 'https://script.google.com/macros/s/AKfycbwHOdfPRMpeL0gd_85PyHJrTaz1Tl64xCAWisvJcSraasXj4GxcIi_4wk0W5sgTh1eyEA/exec';

  const state = {
    apiUrl: localStorage.getItem(STORAGE.API_URL) || DEFAULT_API_URL,
    session: loadJSON(STORAGE.SESSION, null),
    settings: Object.assign({}, DEFAULT_SETTINGS, loadJSON(STORAGE.SETTINGS, {})),
    products: loadJSON(STORAGE.PRODUCTS, []),
    syncQueue: loadJSON(STORAGE.QUEUE, []),
    heldBills: loadJSON(STORAGE.HELD, []),
    localSales: loadJSON(STORAGE.LOCAL_SALES, []),
    localSaleItems: loadJSON(STORAGE.LOCAL_SALE_ITEMS, []),
    cart: [],
    selectedCategory: 'ALL',
    searchQuery: '',
    paymentMethod: 'Cash',
    currentView: 'pos',
    syncing: false,
    qrScanner: null,
    audioCtx: null
  };

  /* ==========================================================================
   * UTILITIES
   * ======================================================================== */

  function $(id) { return document.getElementById(id); }

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function saveJSON(key, val) {
    localStorage.setItem(key, JSON.stringify(val));
  }

  function round2(n) {
    return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
  }

  function roundKhr(n) {
    return Math.round(Number(n || 0) / 100) * 100;
  }

  function fmtUsd(n) {
    return '$' + round2(n).toFixed(2);
  }

  function fmtKhr(n) {
    return roundKhr(n).toLocaleString('en-US') + ' ៛';
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function generateUUID() {
    if (window.crypto && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  async function sha256(message) {
    if (window.crypto && crypto.subtle) {
      const msgBuffer = new TextEncoder().encode(message);
      const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    }
    // Minimal fallback only if crypto.subtle is unavailable (e.g. non-HTTPS)
    return message;
  }

  function toast(msg, type) {
    const container = $('toast-container');
    if (!container) return;
    const colors = {
      ok: 'bg-emerald-600 text-white',
      err: 'bg-rose-600 text-white',
      warn: 'bg-amber-500 text-slate-950',
      info: 'bg-slate-800 text-white'
    };
    const el = document.createElement('div');
    el.className = (colors[type] || colors.info) + ' px-4 py-2.5 rounded-xl shadow-lg text-xs sm:text-sm font-medium pointer-events-auto transition-opacity duration-300';
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(function () {
      el.style.opacity = '0';
      setTimeout(function () { el.remove(); }, 300);
    }, 2800);
  }

  function playBeep(kind) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!state.audioCtx) state.audioCtx = new AudioCtx();
      if (state.audioCtx.state === 'suspended') state.audioCtx.resume();

      const osc = state.audioCtx.createOscillator();
      const gain = state.audioCtx.createGain();
      osc.connect(gain);
      gain.connect(state.audioCtx.destination);

      if (kind === 'err') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(260, state.audioCtx.currentTime);
        gain.gain.setValueAtTime(0.12, state.audioCtx.currentTime);
        osc.start();
        osc.stop(state.audioCtx.currentTime + 0.16);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1850, state.audioCtx.currentTime);
        gain.gain.setValueAtTime(0.1, state.audioCtx.currentTime);
        osc.start();
        osc.stop(state.audioCtx.currentTime + 0.08);
      }
    } catch (e) {
      // Ignore audio errors on restricted devices
    }
  }

  /* ==========================================================================
   * API CLIENT (GAS text/plain CORS)
   * ======================================================================== */

  async function apiGet(action, params) {
    if (!state.apiUrl) throw new Error('API URL not configured');
    const url = new URL(state.apiUrl);
    url.searchParams.set('action', action);
    if (params) {
      Object.keys(params).forEach(function (k) {
        if (params[k] !== undefined && params[k] !== '') {
          url.searchParams.set(k, params[k]);
        }
      });
    }
    const res = await fetch(url.toString(), { method: 'GET' });
    return await res.json();
  }

  async function apiPost(action, body) {
    if (!state.apiUrl) throw new Error('API URL not configured');
    const payload = Object.assign({}, body, {
      action: action,
      session_token: state.session ? state.session.session_token : ''
    });
    const res = await fetch(state.apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    return await res.json();
  }

  /* ==========================================================================
   * AUTHENTICATION & INITIALIZATION
   * ======================================================================== */

  function init() {
    bindEvents();
    updateNetworkBadge();
    updateSyncBadge();
    updateHoldBadge();
    applySettingsToUI();

    if ($('login-api-url')) $('login-api-url').value = state.apiUrl;

    if (state.session && state.session.user) {
      $('login-screen').classList.add('hidden');
      $('nav-user-name').textContent = state.session.user.full_name || state.session.user.username;
      applyRolePermissions();
      bootAppData();
    } else {
      $('login-screen').classList.remove('hidden');
    }

    // Auto-retry offline queue every 20 seconds
    setInterval(function () {
      if (navigator.onLine && state.apiUrl && state.syncQueue.length > 0) {
        processSyncQueue();
      }
    }, 20000);
  }

  async function handleLoginSubmit(e) {
    e.preventDefault();
    const errBox = $('login-error');
    errBox.classList.add('hidden');

    const username = $('login-username').value.trim();
    const password = $('login-password').value;
    const apiUrl = $('login-api-url').value.trim();

    if (apiUrl) {
      state.apiUrl = apiUrl;
      localStorage.setItem(STORAGE.API_URL, apiUrl);
    }

    // Offline / Demo mode if no API URL
    if (!state.apiUrl) {
      return loginDemoMode(username);
    }

    const btn = $('login-submit-btn');
    btn.disabled = true;
    btn.textContent = 'កំពុងផ្ទៀងផ្ទាត់...';

    try {
      const passwordHash = await sha256(password);
      const res = await apiPost('login', { username: username, password_hash: passwordHash });
      if (!res.ok) {
        errBox.textContent = res.error || 'Login failed';
        errBox.classList.remove('hidden');
        return;
      }
      state.session = {
        session_token: res.session_token,
        user: res.user
      };
      saveJSON(STORAGE.SESSION, state.session);
      $('login-screen').classList.add('hidden');
      $('nav-user-name').textContent = res.user.full_name || res.user.username;
      applyRolePermissions();
      toast('ចូលប្រព័ន្ធជោគជ័យ!', 'ok');
      bootAppData();
    } catch (err) {
      errBox.textContent = 'មិនអាចភ្ជាប់ទៅ Server បានទេ: ' + err.message;
      errBox.classList.remove('hidden');
    } finally {
      btn.disabled = false;
      btn.textContent = '🔐 ចូលប្រព័ន្ធ (Login)';
    }
  }

  function loginDemoMode(username) {
    state.session = {
      session_token: 'DEMO_TOKEN',
      user: {
        username: username || 'admin',
        role: 'admin',
        full_name: (username || 'Admin') + ' (Demo)'
      }
    };
    saveJSON(STORAGE.SESSION, state.session);
    $('login-screen').classList.add('hidden');
    $('nav-user-name').textContent = state.session.user.full_name;
    applyRolePermissions();
    toast('កំពុងប្រើប្រាស់ក្នុងទម្រង់ Offline Demo', 'warn');
    bootAppData();
  }

  function logout() {
    state.session = null;
    localStorage.removeItem(STORAGE.SESSION);
    $('login-screen').classList.remove('hidden');
  }

  async function bootAppData() {
    // 0ms render from localStorage cache first
    if (!state.products || state.products.length === 0) {
      state.products = SAMPLE_PRODUCTS.slice();
      saveJSON(STORAGE.PRODUCTS, state.products);
    }
    renderPOS();
    renderInventory();

    // Background sync from Google Sheets if online & API configured
    if (state.apiUrl && navigator.onLine) {
      await Promise.all([fetchSettings(), fetchProducts()]);
      processSyncQueue();
    }
  }

  async function fetchProducts() {
    if (!state.apiUrl) return;
    try {
      const res = await apiGet('getProducts');
      if (res.ok && Array.isArray(res.data)) {
        state.products = res.data.filter(function (p) {
          return String(p.status || 'ACTIVE').toUpperCase() !== 'INACTIVE';
        });
        saveJSON(STORAGE.PRODUCTS, state.products);
        renderPOS();
        renderInventory();
      }
    } catch (e) {
      // Keep cached products silently
    }
  }

  async function fetchSettings() {
    if (!state.apiUrl) return;
    try {
      const res = await apiGet('getSettings');
      if (res.ok && res.data) {
        state.settings = Object.assign({}, DEFAULT_SETTINGS, res.data);
        saveJSON(STORAGE.SETTINGS, state.settings);
        applySettingsToUI();
        renderPOS();
      }
    } catch (e) {
      // Keep cached settings
    }
  }

  function isAdmin() {
    return state.session && state.session.user &&
      String(state.session.user.role || '').toLowerCase() === 'admin';
  }

  function applyRolePermissions() {
    const admin = isAdmin();
    const roleEl = $('nav-user-role');
    if (roleEl) roleEl.textContent = admin ? 'admin' : 'cashier';

    const settingsTab = document.querySelector('[data-view="settings"]');
    if (settingsTab) settingsTab.classList.toggle('hidden', !admin);

    const profitCard = $('rep-profit-card');
    if (profitCard) profitCard.classList.toggle('hidden', !admin);

    const userCard = $('user-mgmt-card');
    if (userCard) userCard.classList.toggle('hidden', !admin);
  }

  function applySettingsToUI() {
    const s = state.settings;
    $('nav-shop-name').textContent = s.shop_name || 'ស្រី ទូច POS';
    $('nav-rate-badge').textContent = '1$ = ' + Number(s.exchange_rate || 4100).toLocaleString('en-US') + ' ៛';

    document.body.classList.remove('print-58mm', 'print-80mm');
    document.body.classList.add(s.printer_width === '58mm' ? 'print-58mm' : 'print-80mm');

    if ($('set-api-url')) $('set-api-url').value = state.apiUrl;
    if ($('set-shop-name')) $('set-shop-name').value = s.shop_name || '';
    if ($('set-shop-phone')) $('set-shop-phone').value = s.shop_phone || '';
    if ($('set-shop-address')) $('set-shop-address').value = s.shop_address || '';
    if ($('set-exchange-rate')) $('set-exchange-rate').value = s.exchange_rate || 4100;
    if ($('set-printer-width')) $('set-printer-width').value = s.printer_width || '80mm';
    if ($('set-receipt-footer')) $('set-receipt-footer').value = s.receipt_footer || '';
    if ($('set-qr-aba')) $('set-qr-aba').value = s.qr_aba_url || '';
    if ($('set-qr-acleda')) $('set-qr-acleda').value = s.qr_acleda_url || '';
    if ($('set-qr-wing')) $('set-qr-wing').value = s.qr_wing_url || '';
  }

  /* ==========================================================================
   * POS SCREEN & CART LOGIC
   * ======================================================================== */

  function renderPOS() {
    renderCategories();
    renderProductGrid();
    renderCart();
  }

  function renderCategories() {
    const cats = ['ALL'];
    state.products.forEach(function (p) {
      if (p.category && cats.indexOf(p.category) === -1) cats.push(p.category);
    });

    const wrap = $('pos-categories');
    wrap.innerHTML = cats.map(function (cat) {
      const active = state.selectedCategory === cat;
      const label = cat === 'ALL' ? 'ទាំងអស់' : escapeHtml(cat);
      const cls = active
        ? 'bg-slate-900 text-white'
        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50';
      return '<button type="button" data-cat="' + escapeHtml(cat) + '" class="cat-pill px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition ' + cls + '">' + label + '</button>';
    }).join('');
  }

  function getFilteredProducts() {
    const q = state.searchQuery.trim().toLowerCase();
    return state.products.filter(function (p) {
      if (String(p.status || 'ACTIVE').toUpperCase() === 'INACTIVE') return false;
      if (state.selectedCategory !== 'ALL' && p.category !== state.selectedCategory) return false;
      if (!q) return true;
      return String(p.name || '').toLowerCase().includes(q) ||
             String(p.barcode || '').toLowerCase().includes(q);
    });
  }

  function renderProductGrid() {
    const grid = $('pos-product-grid');
    const list = getFilteredProducts();
    const rate = Number(state.settings.exchange_rate || 4100);

    if (list.length === 0) {
      grid.innerHTML = '<div class="col-span-full py-12 text-center text-slate-400 text-sm">រកមិនឃើញទំនិញទេ</div>';
      return;
    }

    grid.innerHTML = list.map(function (p) {
      const stock = Number(p.stock_qty || 0);
      const minStock = Number(p.min_stock || 5);
      const isLow = stock <= minStock;
      const stockBadgeCls = isLow
        ? 'bg-rose-50 text-rose-600 border-rose-200'
        : 'bg-emerald-50 text-emerald-700 border-emerald-200';
      const priceUsd = Number(p.sell_price || 0);
      const priceKhr = roundKhr(priceUsd * rate);

      const thumb = p.image_url
        ? '<img src="' + escapeHtml(p.image_url) + '" alt="' + escapeHtml(p.name) + '" class="w-full h-24 sm:h-28 object-cover bg-slate-100" loading="lazy" />'
        : '<div class="w-full h-24 sm:h-28 bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center text-3xl">📦</div>';

      return (
        '<button type="button" data-pid="' + escapeHtml(p.id) + '" ' +
        'class="pos-product-card group text-left bg-white rounded-2xl overflow-hidden border border-slate-200/80 shadow-sm hover:border-emerald-400 hover:shadow-md active:scale-[0.98] transition flex flex-col justify-between">' +
          '<div class="relative w-full overflow-hidden">' +
            thumb +
            '<span class="absolute top-2 right-2 px-2 py-0.5 rounded-full text-[11px] font-semibold border shadow-sm backdrop-blur-sm ' + stockBadgeCls + '">ស្តុក ' + stock + '</span>' +
          '</div>' +
          '<div class="p-3 flex-1 flex flex-col justify-between gap-2 w-full">' +
            '<div>' +
              '<div class="font-semibold text-slate-900 text-xs sm:text-sm line-clamp-2 leading-snug">' + escapeHtml(p.name) + '</div>' +
              '<div class="text-[11px] text-slate-400 mt-0.5 truncate">' + escapeHtml(p.barcode) + '</div>' +
            '</div>' +
            '<div class="flex items-baseline justify-between pt-1.5 border-t border-slate-100">' +
              '<span class="font-bold text-emerald-600 text-sm sm:text-base">' + fmtKhr(priceKhr) + '</span>' +
              '<span class="text-[11px] text-slate-500 font-medium">' + fmtUsd(priceUsd) + '</span>' +
            '</div>' +
          '</div>' +
        '</button>'
      );
    }).join('');
  }

  function addToCart(product) {
    if (!product) return;
    const existing = state.cart.find(function (c) { return c.product_id === product.id; });
    const currentQty = existing ? existing.qty : 0;
    const stock = Number(product.stock_qty || 0);

    if (currentQty + 1 > stock) {
      toast('ព្រមាន: ស្តុកនៅសល់ ' + stock + ' ' + (product.unit || ''), 'warn');
    }

    if (existing) {
      existing.qty += 1;
    } else {
      state.cart.push({
        product_id: product.id,
        barcode: product.barcode,
        product_name: product.name,
        unit_price: Number(product.sell_price || 0),
        unit_cost: Number(product.cost_price || 0),
        qty: 1
      });
    }
    renderCart();
  }

  function handleBarcodeEnter() {
    const input = $('pos-search-input');
    const code = input.value.trim();
    if (!code) return;

    const exact = state.products.find(function (p) {
      return String(p.status || 'ACTIVE').toUpperCase() !== 'INACTIVE' &&
             String(p.barcode || '').trim().toLowerCase() === code.toLowerCase();
    });

    if (exact) {
      addToCart(exact);
      playBeep('ok');
      input.value = '';
      state.searchQuery = '';
      $('pos-clear-search').classList.add('hidden');
      renderProductGrid();
      input.focus();
      return;
    }

    const filtered = getFilteredProducts();
    if (filtered.length === 1) {
      addToCart(filtered[0]);
      playBeep('ok');
      input.value = '';
      state.searchQuery = '';
      $('pos-clear-search').classList.add('hidden');
      renderProductGrid();
      input.focus();
      return;
    }

    playBeep('err');
    toast('រកមិនឃើញ Barcode: ' + code, 'err');
    input.select();
  }

  function computeCartTotals() {
    const rate = Number(state.settings.exchange_rate || 4100);
    var subtotalUsd = 0;
    var totalUnits = 0;
    state.cart.forEach(function (item) {
      subtotalUsd += item.qty * item.unit_price;
      totalUnits += item.qty;
    });
    subtotalUsd = round2(subtotalUsd);

    const discVal = Number($('cart-discount-input').value || 0);
    const discType = $('cart-discount-type').value;
    var discountUsd = discType === 'pct' ? round2(subtotalUsd * (discVal / 100)) : round2(discVal);
    if (discountUsd > subtotalUsd) discountUsd = subtotalUsd;

    const totalUsd = round2(Math.max(0, subtotalUsd - discountUsd));
    const totalKhr = roundKhr(totalUsd * rate);

    var paidUsd = Number($('paid-usd-input').value || 0);
    var paidKhr = Number($('paid-khr-input').value || 0);
    if (state.paymentMethod !== 'Cash') {
      paidUsd = totalUsd;
      paidKhr = 0;
    }

    const totalPaidUsd = paidUsd + (paidKhr / rate);
    const changeUsd = round2(Math.max(0, totalPaidUsd - totalUsd));
    const changeKhr = roundKhr(changeUsd * rate);

    return {
      rate: rate,
      totalUnits: totalUnits,
      subtotalUsd: subtotalUsd,
      discountUsd: discountUsd,
      totalUsd: totalUsd,
      totalKhr: totalKhr,
      paidUsd: round2(paidUsd),
      paidKhr: roundKhr(paidKhr),
      totalPaidUsd: totalPaidUsd,
      changeUsd: changeUsd,
      changeKhr: changeKhr
    };
  }

  function renderCart() {
    const container = $('cart-items-container');
    const totals = computeCartTotals();

    $('cart-summary-meta').textContent = state.cart.length + ' មុខ • សរុប ' + totals.totalUnits + ' ឯកតា';

    if (state.cart.length === 0) {
      container.innerHTML = '<div class="py-10 text-center text-sm text-slate-400">មិនទាន់មានទំនិញក្នុងកន្ត្រកទេ</div>';
    } else {
      container.innerHTML = state.cart.map(function (item, idx) {
        const lineTotal = round2(item.qty * item.unit_price);
        return (
          '<div class="py-2.5 flex items-center justify-between gap-2">' +
            '<div class="min-w-0 flex-1">' +
              '<div class="font-medium text-slate-800 text-xs sm:text-sm truncate">' + escapeHtml(item.product_name) + '</div>' +
              '<div class="text-[11px] text-slate-400">' + fmtUsd(item.unit_price) + ' × ' + item.qty + '</div>' +
            '</div>' +
            '<div class="flex items-center gap-1.5 shrink-0">' +
              '<button type="button" data-cart-act="dec" data-idx="' + idx + '" class="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold text-slate-700">-</button>' +
              '<span class="w-6 text-center text-xs font-semibold">' + item.qty + '</span>' +
              '<button type="button" data-cart-act="inc" data-idx="' + idx + '" class="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold text-slate-700">+</button>' +
            '</div>' +
            '<div class="text-right w-16 shrink-0">' +
              '<div class="font-bold text-slate-900 text-xs sm:text-sm">' + fmtUsd(lineTotal) + '</div>' +
              '<button type="button" data-cart-act="del" data-idx="' + idx + '" class="text-[11px] text-rose-500 hover:underline">លុប</button>' +
            '</div>' +
          '</div>'
        );
      }).join('');
    }

    $('cart-subtotal-usd').textContent = fmtKhr(roundKhr(totals.subtotalUsd * totals.rate)) + ' (' + fmtUsd(totals.subtotalUsd) + ')';
    $('cart-total-usd').textContent = fmtUsd(totals.totalUsd);
    $('cart-total-khr').textContent = fmtKhr(totals.totalKhr);
    $('cart-change-display').textContent = fmtKhr(totals.changeKhr) + ' (' + fmtUsd(totals.changeUsd) + ')';
    renderQrPaymentPanel(totals);

    const mobileBar = $('mobile-cart-bar');
    if (mobileBar) {
      const showBar = state.cart.length > 0 && state.currentView === 'pos';
      mobileBar.classList.toggle('hidden', !showBar);
      $('mobile-cart-summary').textContent = totals.totalUnits + ' ឯកតា • ' + fmtKhr(totals.totalKhr) + ' (' + fmtUsd(totals.totalUsd) + ')';
    }
  }

  function renderQrPaymentPanel(totals) {
    const panel = $('qr-payment-panel');
    if (!panel) return;
    if (state.paymentMethod === 'Cash') {
      panel.classList.add('hidden');
      return;
    }
    panel.classList.remove('hidden');
    $('qr-payment-title').textContent = 'ស្កេន ' + state.paymentMethod + ' ដើម្បីទូទាត់';
    $('qr-amount-usd').textContent = fmtUsd(totals.totalUsd);
    $('qr-amount-khr').textContent = fmtKhr(totals.totalKhr);

    var qrUrl = '';
    if (state.paymentMethod === 'ABA KHQR') qrUrl = state.settings.qr_aba_url;
    else if (state.paymentMethod === 'ACLEDA') qrUrl = state.settings.qr_acleda_url;
    else if (state.paymentMethod === 'Wing') qrUrl = state.settings.qr_wing_url;

    const wrap = $('qr-payment-img-wrap');
    if (qrUrl) {
      wrap.innerHTML = '<img src="' + escapeHtml(qrUrl) + '" alt="Payment QR" class="w-40 h-40 object-contain rounded-xl border border-slate-200 bg-white p-1" />';
    } else {
      wrap.innerHTML = '<div class="text-[11px] text-slate-400 py-3">មិនទាន់បានដាក់រូប QR ទេ (អាច Upload ក្នុង Settings)</div>';
    }
  }

  /* ==========================================================================
   * CHECKOUT, IDEMPOTENT SYNC QUEUE & THERMAL RECEIPT
   * ======================================================================== */

  function handleCheckout() {
    if (state.cart.length === 0) {
      toast('សូមជ្រើសរើសទំនិញជាមុនសិន!', 'warn');
      return;
    }

    const totals = computeCartTotals();
    if (state.paymentMethod === 'Cash') {
      // If both cash inputs are empty, treat as exact payment
      const rawUsd = $('paid-usd-input').value;
      const rawKhr = $('paid-khr-input').value;
      if (rawUsd === '' && rawKhr === '') {
        totals.paidUsd = totals.totalUsd;
        totals.paidKhr = 0;
        totals.changeUsd = 0;
        totals.changeKhr = 0;
      } else if (totals.totalPaidUsd + 0.005 < totals.totalUsd) {
        toast('ប្រាក់ភ្ញៀវឱ្យមិនទាន់គ្រប់ទេ!', 'err');
        playBeep('err');
        return;
      }
    }

    const now = new Date();
    const saleId = generateLocalInvoiceId(now);
    const clientSaleId = generateUUID();
    const cashier = state.session && state.session.user
      ? (state.session.user.full_name || state.session.user.username)
      : 'Cashier';

    var totalCostUsd = 0;
    const saleItems = state.cart.map(function (c) {
      totalCostUsd += round2(c.qty * c.unit_cost);
      return {
        product_id: c.product_id,
        product_name: c.product_name,
        qty: c.qty,
        unit_price: c.unit_price,
        unit_cost: c.unit_cost,
        line_total: round2(c.qty * c.unit_price)
      };
    });

    const salePayload = {
      id: saleId,
      client_sale_id: clientSaleId,
      sale_date: now.toISOString(),
      cashier: cashier,
      subtotal_usd: totals.subtotalUsd,
      discount_usd: totals.discountUsd,
      total_usd: totals.totalUsd,
      total_khr: totals.totalKhr,
      exchange_rate: totals.rate,
      payment_method: state.paymentMethod,
      paid_usd: totals.paidUsd,
      paid_khr: totals.paidKhr,
      change_usd: totals.changeUsd,
      change_khr: totals.changeKhr,
      total_cost_usd: round2(totalCostUsd),
      profit_usd: round2(totals.totalUsd - totalCostUsd),
      status: 'COMPLETED',
      void_reason: '',
      note: '',
      items: saleItems
    };

    // 1. Deduct stock in local cache immediately (0ms)
    saleItems.forEach(function (item) {
      const prod = state.products.find(function (p) { return p.id === item.product_id; });
      if (prod) prod.stock_qty = Number(prod.stock_qty || 0) - item.qty;
    });
    saveJSON(STORAGE.PRODUCTS, state.products);

    // 2. Save locally for reports & reprint
    state.localSales.unshift(salePayload);
    if (state.localSales.length > 300) state.localSales.length = 300;
    saveJSON(STORAGE.LOCAL_SALES, state.localSales);

    saleItems.forEach(function (si) {
      state.localSaleItems.push(Object.assign({ sale_id: saleId }, si));
    });
    saveJSON(STORAGE.LOCAL_SALE_ITEMS, state.localSaleItems);

    // 3. Enqueue for backend sync (with client_sale_id idempotency)
    state.syncQueue.push(salePayload);
    saveJSON(STORAGE.QUEUE, state.syncQueue);
    updateSyncBadge();

    // 4. Print Thermal Receipt
    printThermalReceipt(salePayload, saleItems);

    // 5. Reset Cart & Re-focus barcode input
    state.cart = [];
    $('cart-discount-input').value = '0';
    $('paid-usd-input').value = '';
    $('paid-khr-input').value = '';
    renderPOS();
    renderInventory();
    $('pos-search-input').focus();

    toast('បានគិតលុយជោគជ័យ: ' + saleId, 'ok');

    // 6. Attempt background sync
    processSyncQueue();
  }

  function generateLocalInvoiceId(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const rand = String(Math.floor(Math.random() * 900) + 100);
    return 'INV_' + y + m + day + '_' + rand;
  }

  async function processSyncQueue() {
    if (state.syncing || !state.apiUrl || !navigator.onLine || state.syncQueue.length === 0) return;
    state.syncing = true;
    updateSyncBadge();

    try {
      while (state.syncQueue.length > 0 && navigator.onLine) {
        const nextSale = state.syncQueue[0];
        const res = await apiPost('createSale', nextSale);
        if (res && res.ok) {
          state.syncQueue.shift();
          saveJSON(STORAGE.QUEUE, state.syncQueue);
          updateSyncBadge();
        } else {
          break;
        }
      }
    } catch (e) {
      // Will retry automatically on next interval or online event
    } finally {
      state.syncing = false;
      updateSyncBadge();
    }
  }

  function updateSyncBadge() {
    const btn = $('sync-queue-btn');
    const countEl = $('sync-queue-count');
    if (!btn || !countEl) return;
    const n = state.syncQueue.length;
    countEl.textContent = n;
    if (n > 0) {
      btn.classList.remove('hidden');
      btn.classList.add('inline-flex');
    } else {
      btn.classList.add('hidden');
      btn.classList.remove('inline-flex');
    }
  }

  function updateNetworkBadge() {
    const badge = $('net-status-badge');
    if (!badge) return;
    if (navigator.onLine) {
      badge.className = 'inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';
      badge.innerHTML = '<span class="w-2 h-2 rounded-full bg-emerald-400"></span><span class="hidden sm:inline">Online</span>';
    } else {
      badge.className = 'inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium bg-rose-500/15 text-rose-300 border border-rose-500/30';
      badge.innerHTML = '<span class="w-2 h-2 rounded-full bg-rose-400"></span><span class="hidden sm:inline">Offline</span>';
    }
  }

  function printThermalReceipt(sale, items) {
    const s = state.settings;
    const area = $('receipt-print-area');
    const dateStr = new Date(sale.sale_date).toLocaleString('km-KH');
    const isVoid = String(sale.status).toUpperCase() === 'VOIDED';

    const itemsHtml = (items || []).map(function (it) {
      return (
        '<tr>' +
          '<td>' + escapeHtml(it.product_name) + '<br><small>' + it.qty + ' × ' + fmtUsd(it.unit_price) + '</small></td>' +
          '<td class="num">' + fmtUsd(it.line_total) + '</td>' +
        '</tr>'
      );
    }).join('');

    area.innerHTML =
      '<div class="receipt-center">' +
        '<div class="receipt-shop-name">' + escapeHtml(s.shop_name) + '</div>' +
        (s.shop_phone ? '<div>Tel: ' + escapeHtml(s.shop_phone) + '</div>' : '') +
        (s.shop_address ? '<div>' + escapeHtml(s.shop_address) + '</div>' : '') +
      '</div>' +
      '<hr class="receipt-divider" />' +
      (isVoid ? '<div class="receipt-void-stamp">*** VOIDED ***</div>' : '') +
      '<div class="receipt-row"><span>វិក្កយបត្រ:</span><span>' + escapeHtml(sale.id) + '</span></div>' +
      '<div class="receipt-row"><span>កាលបរិច្ឆេទ:</span><span>' + escapeHtml(dateStr) + '</span></div>' +
      '<div class="receipt-row"><span>អ្នកគិតលុយ:</span><span>' + escapeHtml(sale.cashier) + '</span></div>' +
      '<hr class="receipt-divider" />' +
      '<table class="receipt-table">' +
        '<thead><tr><th>មុខទំនិញ</th><th class="num">តម្លៃ</th></tr></thead>' +
        '<tbody>' + itemsHtml + '</tbody>' +
      '</table>' +
      '<hr class="receipt-divider" />' +
      '<div class="receipt-row"><span>សរុបរង (Subtotal):</span><span>' + fmtUsd(sale.subtotal_usd) + '</span></div>' +
      (Number(sale.discount_usd) > 0 ? '<div class="receipt-row"><span>បញ្ចុះតម្លៃ:</span><span>-' + fmtUsd(sale.discount_usd) + '</span></div>' : '') +
      '<div class="receipt-row receipt-total-box"><span>សរុប (USD):</span><span>' + fmtUsd(sale.total_usd) + '</span></div>' +
      '<div class="receipt-row receipt-total-box"><span>សរុប (KHR):</span><span>' + fmtKhr(sale.total_khr) + '</span></div>' +
      '<hr class="receipt-divider" />' +
      '<div class="receipt-row"><span>ទូទាត់ (' + escapeHtml(sale.payment_method) + '):</span><span>' +
        fmtUsd(sale.paid_usd) + (Number(sale.paid_khr) > 0 ? ' + ' + fmtKhr(sale.paid_khr) : '') +
      '</span></div>' +
      '<div class="receipt-row"><span>ប្រាក់អាប់ (Change):</span><span>' + fmtUsd(sale.change_usd) + ' / ' + fmtKhr(sale.change_khr) + '</span></div>' +
      '<div class="receipt-row"><small>អត្រា: 1$ = ' + Number(sale.exchange_rate || 4100).toLocaleString('en-US') + ' ៛</small></div>' +
      '<hr class="receipt-divider" />' +
      '<div class="receipt-footer">' + escapeHtml(s.receipt_footer || 'សូមអរគុណ!') + '</div>';

    setTimeout(function () { window.print(); }, 80);
  }

  /* ==========================================================================
   * HOLD / RECALL BILLS
   * ======================================================================== */

  function holdCurrentBill() {
    if (state.cart.length === 0) {
      toast('មិនមានទំនិញក្នុងកន្ត្រកដើម្បីព្យួរទេ', 'warn');
      return;
    }
    const totals = computeCartTotals();
    state.heldBills.unshift({
      hold_id: 'HOLD_' + Date.now(),
      time: new Date().toLocaleTimeString('km-KH'),
      cart: JSON.parse(JSON.stringify(state.cart)),
      discountVal: $('cart-discount-input').value,
      discountType: $('cart-discount-type').value,
      totalUsd: totals.totalUsd,
      itemCount: totals.totalUnits
    });
    saveJSON(STORAGE.HELD, state.heldBills);
    state.cart = [];
    $('cart-discount-input').value = '0';
    renderCart();
    updateHoldBadge();
    toast('បានព្យួរវិក្កយបត្ររួចរាល់', 'ok');
  }

  function updateHoldBadge() {
    const el = $('hold-count-badge');
    if (el) el.textContent = state.heldBills.length;
  }

  function openHoldModal() {
    const list = $('hold-bills-list');
    if (state.heldBills.length === 0) {
      list.innerHTML = '<div class="py-8 text-center text-sm text-slate-400">មិនមានវិក្កយបត្រព្យួរទេ</div>';
    } else {
      list.innerHTML = state.heldBills.map(function (b, idx) {
        return (
          '<div class="py-3 flex items-center justify-between gap-2">' +
            '<div>' +
              '<div class="font-semibold text-sm text-slate-800">វិក្កយបត្រ #' + (idx + 1) + ' (' + escapeHtml(b.time) + ')</div>' +
              '<div class="text-xs text-slate-500">' + b.itemCount + ' ឯកតា • សរុប ' + fmtUsd(b.totalUsd) + '</div>' +
            '</div>' +
            '<div class="flex items-center gap-1.5">' +
              '<button type="button" data-recall-idx="' + idx + '" class="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium">ហៅមកវិញ</button>' +
              '<button type="button" data-del-hold="' + idx + '" class="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-600 text-xs font-medium">លុប</button>' +
            '</div>' +
          '</div>'
        );
      }).join('');
    }
    $('hold-modal').classList.remove('hidden');
  }

  /* ==========================================================================
   * CAMERA BARCODE SCANNER (html5-qrcode)
   * ======================================================================== */

  function openCameraScanner() {
    if (typeof Html5Qrcode === 'undefined') {
      toast('មិនអាចដំណើរការ Camera Library បានទេ', 'err');
      return;
    }
    $('camera-modal').classList.remove('hidden');
    const html5Qr = new Html5Qrcode('qr-reader');
    state.qrScanner = html5Qr;
    html5Qr.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: { width: 240, height: 150 } },
      function (decodedText) {
        const match = state.products.find(function (p) {
          return String(p.barcode).trim() === String(decodedText).trim();
        });
        if (match) {
          addToCart(match);
          playBeep('ok');
          toast('ស្កេនជោគជ័យ: ' + match.name, 'ok');
          closeCameraScanner();
        } else {
          playBeep('err');
          toast('រកមិនឃើញ Barcode: ' + decodedText, 'warn');
        }
      },
      function () { /* ignore frame errors */ }
    ).catch(function (err) {
      toast('មិនអាចបើកកាមេរ៉ាបានទេ: ' + err, 'err');
    });
  }

  function closeCameraScanner() {
    $('camera-modal').classList.add('hidden');
    if (state.qrScanner) {
      state.qrScanner.stop().then(function () {
        state.qrScanner.clear();
        state.qrScanner = null;
      }).catch(function () { state.qrScanner = null; });
    }
  }

  /* ==========================================================================
   * INVENTORY, STOCK-IN & 300x300 IMAGE UPLOAD
   * ======================================================================== */

  function renderInventory() {
    const tbody = $('inv-table-body');
    if (!tbody) return;

    const cats = ['ALL'];
    state.products.forEach(function (p) {
      if (p.category && cats.indexOf(p.category) === -1) cats.push(p.category);
    });
    const catSelect = $('inv-cat-filter');
    const prevCat = catSelect.value;
    catSelect.innerHTML = cats.map(function (c) {
      return '<option value="' + escapeHtml(c) + '">' + (c === 'ALL' ? 'ប្រភេទទាំងអស់' : escapeHtml(c)) + '</option>';
    }).join('');
    if (cats.indexOf(prevCat) !== -1) catSelect.value = prevCat;

    const q = ($('inv-search-input').value || '').trim().toLowerCase();
    const lowOnly = $('inv-low-only').checked;

    const filtered = state.products.filter(function (p) {
      if (String(p.status || 'ACTIVE').toUpperCase() === 'INACTIVE') return false;
      if (catSelect.value !== 'ALL' && p.category !== catSelect.value) return false;
      if (lowOnly && Number(p.stock_qty) > Number(p.min_stock || 5)) return false;
      if (q && !String(p.name).toLowerCase().includes(q) && !String(p.barcode).toLowerCase().includes(q)) return false;
      return true;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="py-8 text-center text-slate-400">មិនមានទិន្នន័យទំនិញទេ</td></tr>';
      if ($('inv-mobile-cards')) $('inv-mobile-cards').innerHTML = '<div class="bg-white rounded-2xl p-8 text-center text-slate-400 text-sm">មិនមានទិន្នន័យទំនិញទេ</div>';
      return;
    }

    const rate = Number(state.settings.exchange_rate || 4100);
    const admin = isAdmin();
    tbody.innerHTML = filtered.map(function (p) {
      const isLow = Number(p.stock_qty) <= Number(p.min_stock || 5);
      const costUsd = Number(p.cost_price || 0);
      const sellUsd = Number(p.sell_price || 0);
      const thumb = p.image_url
        ? '<img src="' + escapeHtml(p.image_url) + '" alt="" class="w-9 h-9 rounded-lg object-cover bg-slate-100 shrink-0 border border-slate-200" loading="lazy" />'
        : '<div class="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center text-sm shrink-0">📦</div>';

      return (
        '<tr class="hover:bg-slate-50">' +
          '<td class="px-4 py-2.5">' +
            '<div class="flex items-center gap-2.5">' +
              thumb +
              '<span class="font-medium text-slate-800">' + escapeHtml(p.name) + '</span>' +
            '</div>' +
          '</td>' +
          '<td class="px-3 py-2.5 text-slate-500 text-xs">' + escapeHtml(p.barcode) + '</td>' +
          '<td class="px-3 py-2.5 text-slate-600 text-xs">' + escapeHtml(p.category) + '</td>' +
          '<td class="px-3 py-2.5 text-right text-slate-600">' +
            '<div class="font-medium">' + fmtKhr(roundKhr(costUsd * rate)) + '</div>' +
            '<div class="text-[11px] text-slate-400">' + fmtUsd(costUsd) + '</div>' +
          '</td>' +
          '<td class="px-3 py-2.5 text-right">' +
            '<div class="font-semibold text-emerald-600">' + fmtKhr(roundKhr(sellUsd * rate)) + '</div>' +
            '<div class="text-[11px] text-slate-400">' + fmtUsd(sellUsd) + '</div>' +
          '</td>' +
          '<td class="px-3 py-2.5 text-right">' +
            '<span class="px-2 py-0.5 rounded-full text-xs font-semibold ' + (isLow ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700') + '">' +
              p.stock_qty + ' ' + escapeHtml(p.unit || '') +
            '</span>' +
          '</td>' +
          '<td class="px-3 py-2.5 text-center space-x-1 whitespace-nowrap">' +
            '<button type="button" data-stockin-pid="' + escapeHtml(p.id) + '" class="px-2 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-medium">+ ស្តុក</button>' +
            '<button type="button" data-edit-pid="' + escapeHtml(p.id) + '" class="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-xs">កែ</button>' +
            (admin ? '<button type="button" data-del-pid="' + escapeHtml(p.id) + '" class="px-2 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs">លុប</button>' : '') +
          '</td>' +
        '</tr>'
      );
    }).join('');

    const mobileCards = $('inv-mobile-cards');
    if (mobileCards) {
      mobileCards.innerHTML = filtered.map(function (p) {
        const isLow = Number(p.stock_qty) <= Number(p.min_stock || 5);
        const costUsd = Number(p.cost_price || 0);
        const sellUsd = Number(p.sell_price || 0);
        const thumb = p.image_url
          ? '<img src="' + escapeHtml(p.image_url) + '" alt="" class="w-12 h-12 rounded-xl object-cover bg-slate-100 shrink-0 border border-slate-200" loading="lazy" />'
          : '<div class="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center text-lg shrink-0">📦</div>';

        return (
          '<div class="bg-white rounded-2xl p-3.5 shadow-sm border border-slate-200/80 space-y-2.5">' +
            '<div class="flex items-start justify-between gap-2.5">' +
              '<div class="flex items-center gap-2.5 min-w-0">' +
                thumb +
                '<div class="min-w-0">' +
                  '<div class="font-semibold text-slate-900 text-sm truncate">' + escapeHtml(p.name) + '</div>' +
                  '<div class="text-[11px] text-slate-400">' + escapeHtml(p.barcode) + ' • ' + escapeHtml(p.category) + '</div>' +
                '</div>' +
              '</div>' +
              '<span class="px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0 ' + (isLow ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700') + '">' +
                p.stock_qty + ' ' + escapeHtml(p.unit || '') +
              '</span>' +
            '</div>' +
            '<div class="grid grid-cols-2 gap-2 bg-slate-50 rounded-xl p-2 text-xs">' +
              '<div><span class="text-slate-400">ថ្លៃដើម:</span> <strong class="text-slate-700">' + fmtKhr(roundKhr(costUsd * rate)) + '</strong> <span class="text-slate-400">(' + fmtUsd(costUsd) + ')</span></div>' +
              '<div class="text-right"><span class="text-slate-400">លក់:</span> <strong class="text-emerald-600">' + fmtKhr(roundKhr(sellUsd * rate)) + '</strong> <span class="text-slate-400">(' + fmtUsd(sellUsd) + ')</span></div>' +
            '</div>' +
            '<div class="grid ' + (admin ? 'grid-cols-3' : 'grid-cols-2') + ' gap-2">' +
              '<button type="button" data-stockin-pid="' + escapeHtml(p.id) + '" class="py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">+ ស្តុក</button>' +
              '<button type="button" data-edit-pid="' + escapeHtml(p.id) + '" class="py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold">✏️ កែ</button>' +
              (admin ? '<button type="button" data-del-pid="' + escapeHtml(p.id) + '" class="py-1.5 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 text-xs font-semibold">🗑 លុប</button>' : '') +
            '</div>' +
          '</div>'
        );
      }).join('');
    }
  }

  function openProductModal(product) {
    $('product-form').reset();
    $('pm-image-status').textContent = '';
    if (product) {
      $('prod-modal-title').textContent = 'កែប្រែទំនិញ';
      $('pm-id').value = product.id;
      $('pm-barcode').value = product.barcode || '';
      $('pm-category').value = product.category || 'ទូទៅ';
      $('pm-name').value = product.name || '';
      $('pm-unit').value = product.unit || 'ដប';
      $('pm-cost').value = product.cost_price || 0;
      $('pm-price').value = product.sell_price || 0;
      $('pm-stock').value = product.stock_qty || 0;
      $('pm-min').value = product.min_stock || 5;
      $('pm-image-url').value = product.image_url || '';
    } else {
      $('prod-modal-title').textContent = 'បន្ថែមទំនិញថ្មី';
      $('pm-id').value = '';
    }
    $('product-modal').classList.remove('hidden');
  }

  async function handleProductImageSelect(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const statusEl = $('pm-image-status');
    statusEl.textContent = 'កំពុងបង្រួមរូបភាព 300×300px...';

    try {
      const resizedDataUrl = await resizeImageTo300(file);
      if (!state.apiUrl) {
        $('pm-image-url').value = resizedDataUrl;
        statusEl.textContent = 'បានបង្រួមរួចរាល់ (Offline DataURL)';
        return;
      }
      statusEl.textContent = 'កំពុងបង្ហោះទៅ Google Drive (POS_Product_Images)...';
      const res = await apiPost('uploadProductImage', {
        base64: resizedDataUrl,
        mimeType: 'image/jpeg',
        filename: 'prd_' + Date.now() + '.jpg'
      });
      if (res.ok && res.image_url) {
        $('pm-image-url').value = res.image_url;
        statusEl.textContent = '✅ បង្ហោះជោគជ័យទៅ Google Drive';
      } else {
        statusEl.textContent = '⚠️ Upload បរាជ័យ: ' + (res.error || 'Unknown');
      }
    } catch (err) {
      statusEl.textContent = '⚠️ Error: ' + err.message;
    }
  }

  function resizeImageTo300(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = function (ev) {
        const img = new Image();
        img.onerror = reject;
        img.onload = function () {
          const canvas = document.createElement('canvas');
          canvas.width = 300;
          canvas.height = 300;
          const ctx = canvas.getContext('2d');
          const size = Math.min(img.width, img.height);
          const sx = (img.width - size) / 2;
          const sy = (img.height - size) / 2;
          ctx.drawImage(img, sx, sy, size, size, 0, 0, 300, 300);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function saveProductSubmit(e) {
    e.preventDefault();
    const id = $('pm-id').value.trim();
    const prodObj = {
      id: id || ('PRD_' + Date.now().toString(36)),
      barcode: $('pm-barcode').value.trim(),
      category: $('pm-category').value.trim() || 'ទូទៅ',
      name: $('pm-name').value.trim(),
      unit: $('pm-unit').value.trim() || 'ឯកតា',
      cost_price: Number($('pm-cost').value || 0),
      sell_price: Number($('pm-price').value || 0),
      stock_qty: Number($('pm-stock').value || 0),
      min_stock: Number($('pm-min').value || 5),
      image_url: $('pm-image-url').value.trim(),
      status: 'ACTIVE'
    };

    if (id) {
      const idx = state.products.findIndex(function (p) { return p.id === id; });
      if (idx !== -1) state.products[idx] = prodObj;
    } else {
      state.products.unshift(prodObj);
    }
    saveJSON(STORAGE.PRODUCTS, state.products);
    $('product-modal').classList.add('hidden');
    renderPOS();
    renderInventory();

    if (state.apiUrl && navigator.onLine) {
      try {
        const res = await apiPost(id ? 'updateProduct' : 'addProduct', { product: prodObj });
        if (!res.ok) toast('Server error: ' + res.error, 'err');
        else toast('រក្សាទុកទំនិញជោគជ័យ!', 'ok');
      } catch (err) {
        toast('រក្សាទុកក្នុង Local (Offline)', 'warn');
      }
    } else {
      toast('រក្សាទុកទំនិញជោគជ័យ!', 'ok');
    }
  }

  async function deleteProductById(id) {
    if (!confirm('តើអ្នកពិតជាចង់លុបទំនិញនេះមែនទេ?')) return;
    state.products = state.products.filter(function (p) { return p.id !== id; });
    saveJSON(STORAGE.PRODUCTS, state.products);
    renderPOS();
    renderInventory();

    if (state.apiUrl && navigator.onLine) {
      try {
        const res = await apiPost('deleteProduct', { id: id });
        if (!res.ok) toast(res.error || 'Delete failed', 'err');
        else toast('លុបទំនិញរួចរាល់', 'ok');
      } catch (e) {
        toast('លុបក្នុង Local រួចរាល់', 'warn');
      }
    }
  }

  function openStockInModal(preselectPid) {
    const sel = $('si-product');
    sel.innerHTML = state.products.map(function (p) {
      return '<option value="' + escapeHtml(p.id) + '">' + escapeHtml(p.name) + ' (ស្តុក: ' + p.stock_qty + ')</option>';
    }).join('');
    if (typeof preselectPid === 'string' && preselectPid) {
      sel.value = preselectPid;
    }
    $('stockin-modal').classList.remove('hidden');
  }

  async function submitStockIn(e) {
    e.preventDefault();
    const pid = $('si-product').value;
    const qty = Number($('si-qty').value || 0);
    const cost = $('si-cost').value;
    const note = $('si-note').value.trim();

    const prod = state.products.find(function (p) { return p.id === pid; });
    if (prod) {
      prod.stock_qty = Number(prod.stock_qty || 0) + qty;
      if (cost !== '') prod.cost_price = Number(cost);
      saveJSON(STORAGE.PRODUCTS, state.products);
    }
    $('stockin-modal').classList.add('hidden');
    renderPOS();
    renderInventory();

    if (state.apiUrl && navigator.onLine) {
      try {
        const res = await apiPost('stockIn', { product_id: pid, qty_change: qty, cost_price: cost, ref_id: note || 'STOCK_IN' });
        if (!res.ok) toast(res.error || 'Stock-in failed', 'err');
        else toast('នាំចូលស្តុកជោគជ័យ!', 'ok');
      } catch (err) {
        toast('បានបន្ថែមស្តុកក្នុង Local', 'warn');
      }
    } else {
      toast('នាំចូលស្តុកជោគជ័យ!', 'ok');
    }
  }

  function exportLowStockCSV() {
    const low = state.products.filter(function (p) { return Number(p.stock_qty) <= Number(p.min_stock || 5); });
    const rows = [['id', 'barcode', 'name', 'category', 'stock_qty', 'min_stock', 'cost_price']];
    low.forEach(function (p) {
      rows.push([p.id, p.barcode, '"' + String(p.name).replace(/"/g, '""') + '"', p.category, p.stock_qty, p.min_stock, p.cost_price]);
    });
    const csv = rows.map(function (r) { return r.join(','); }).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'low_stock_' + new Date().toISOString().slice(0, 10) + '.csv';
    a.click();
  }

  function importProductsCSV(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (ev) {
      const lines = String(ev.target.result || '').split(/\r?\n/).filter(Boolean);
      if (lines.length < 2) return;
      var added = 0;
      for (var i = 1; i < lines.length; i++) {
        const cols = lines[i].split(',');
        if (cols.length < 3) continue;
        state.products.push({
          id: 'PRD_' + Date.now().toString(36) + i,
          barcode: (cols[0] || '').trim(),
          name: (cols[1] || '').trim(),
          category: (cols[2] || 'ទូទៅ').trim(),
          unit: (cols[3] || 'ឯកតា').trim(),
          cost_price: Number(cols[4] || 0),
          sell_price: Number(cols[5] || 0),
          stock_qty: Number(cols[6] || 0),
          min_stock: Number(cols[7] || 5),
          image_url: '',
          status: 'ACTIVE'
        });
        added++;
      }
      saveJSON(STORAGE.PRODUCTS, state.products);
      renderPOS();
      renderInventory();
      toast('Import បាន ' + added + ' មុខ!', 'ok');
    };
    reader.readAsText(file);
  }

  async function loadStockLogs() {
    const tbody = $('stock-logs-body');
    if (!state.apiUrl || !navigator.onLine) {
      tbody.innerHTML = '<tr><td colspan="7" class="py-6 text-center text-slate-400">ត្រូវការភ្ជាប់ Google Apps Script API ដើម្បីមើល Stock Logs</td></tr>';
      return;
    }
    tbody.innerHTML = '<tr><td colspan="7" class="py-6 text-center text-slate-400">កំពុងទាញទិន្នន័យ...</td></tr>';
    try {
      const res = await apiGet('getStockLogs', { limit: 100 });
      if (!res.ok || !res.data.length) {
        tbody.innerHTML = '<tr><td colspan="7" class="py-6 text-center text-slate-400">មិនទាន់មានប្រវត្តិស្តុកទេ</td></tr>';
        return;
      }
      tbody.innerHTML = res.data.map(function (l) {
        return (
          '<tr>' +
            '<td class="px-3 py-2 text-slate-500">' + new Date(l.created_at).toLocaleString('km-KH') + '</td>' +
            '<td class="px-3 py-2 font-medium">' + escapeHtml(l.product_name) + '</td>' +
            '<td class="px-3 py-2"><span class="px-1.5 py-0.5 rounded bg-slate-100 font-semibold">' + escapeHtml(l.type) + '</span></td>' +
            '<td class="px-3 py-2 text-right font-semibold">' + (Number(l.qty_change) > 0 ? '+' : '') + l.qty_change + '</td>' +
            '<td class="px-3 py-2 text-right text-slate-500">' + l.before_qty + ' → ' + l.after_qty + '</td>' +
            '<td class="px-3 py-2 text-slate-500">' + escapeHtml(l.ref_id) + '</td>' +
            '<td class="px-3 py-2 text-slate-500">' + escapeHtml(l.user) + '</td>' +
          '</tr>'
        );
      }).join('');
    } catch (e) {
      tbody.innerHTML = '<tr><td colspan="7" class="py-6 text-center text-rose-500">Error loading logs</td></tr>';
    }
  }

  /* ==========================================================================
   * REPORTS, SHIFT PAYMENT BREAKDOWN & SAFE VOIDING
   * ======================================================================== */

  async function loadReports(filterDate) {
    var sales = state.localSales;
    var items = state.localSaleItems;

    if (state.apiUrl && navigator.onLine) {
      try {
        const [sRes, iRes] = await Promise.all([
          apiGet('getSales', filterDate ? { date: filterDate } : {}),
          apiGet('getSaleItems')
        ]);
        if (sRes.ok && Array.isArray(sRes.data)) sales = sRes.data;
        if (iRes.ok && Array.isArray(iRes.data)) items = iRes.data;
      } catch (e) {
        // Fallback to localSales
      }
    } else if (filterDate) {
      sales = sales.filter(function (s) { return String(s.sale_date).slice(0, 10) === filterDate; });
    }

    renderReportsUI(sales, items);
  }

  function renderReportsUI(sales, items) {
    const rate = Number(state.settings.exchange_rate || 4100);
    var totalRev = 0;
    var totalProfit = 0;
    var completedCount = 0;
    var voidedCount = 0;

    const payMap = {
      'Cash': { count: 0, usd: 0 },
      'ABA KHQR': { count: 0, usd: 0 },
      'ACLEDA': { count: 0, usd: 0 },
      'Wing': { count: 0, usd: 0 }
    };

    const validSaleIds = {};
    sales.forEach(function (s) {
      const isVoid = String(s.status || 'COMPLETED').toUpperCase() === 'VOIDED';
      if (isVoid) {
        voidedCount++;
        return;
      }
      completedCount++;
      validSaleIds[s.id] = true;
      const amt = Number(s.total_usd || 0);
      totalRev += amt;
      totalProfit += Number(s.profit_usd || 0);

      const pm = s.payment_method || 'Cash';
      if (!payMap[pm]) payMap[pm] = { count: 0, usd: 0 };
      payMap[pm].count += 1;
      payMap[pm].usd += amt;
    });

    $('rep-kpi-revenue').textContent = fmtUsd(totalRev);
    $('rep-kpi-revenue-khr').textContent = fmtKhr(totalRev * rate);
    $('rep-kpi-profit').textContent = fmtUsd(totalProfit);
    $('rep-kpi-orders').textContent = completedCount;
    $('rep-kpi-voided').textContent = 'Voided: ' + voidedCount;
    $('rep-kpi-lowstock').textContent = state.products.filter(function (p) {
      return Number(p.stock_qty) <= Number(p.min_stock || 5);
    }).length;

    // Shift Payment Breakdown
    $('rep-payment-breakdown').innerHTML = Object.keys(payMap).map(function (pm) {
      const info = payMap[pm];
      return (
        '<div class="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-sm">' +
          '<div><span class="font-semibold text-slate-800">' + escapeHtml(pm) + '</span> <span class="text-xs text-slate-500">(' + info.count + ' វិក្កយបត្រ)</span></div>' +
          '<div class="text-right"><div class="font-bold text-emerald-600">' + fmtUsd(info.usd) + '</div><div class="text-[11px] text-slate-500">' + fmtKhr(info.usd * rate) + '</div></div>' +
        '</div>'
      );
    }).join('');

    // Top 10 Products
    const prodAgg = {};
    (items || []).forEach(function (it) {
      if (!validSaleIds[it.sale_id]) return;
      const key = it.product_name || it.product_id;
      if (!prodAgg[key]) prodAgg[key] = { qty: 0, rev: 0 };
      prodAgg[key].qty += Number(it.qty || 0);
      prodAgg[key].rev += Number(it.line_total || 0);
    });
    const top10 = Object.keys(prodAgg).map(function (k) {
      return { name: k, qty: prodAgg[k].qty, rev: prodAgg[k].rev };
    }).sort(function (a, b) { return b.qty - a.qty; }).slice(0, 10);

    $('rep-top-products').innerHTML = top10.length === 0
      ? '<div class="text-slate-400 text-center py-6">មិនទាន់មានទិន្នន័យលក់ទេ</div>'
      : top10.map(function (t, i) {
          return (
            '<div class="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-0">' +
              '<div class="truncate pr-2"><span class="font-bold text-slate-400 mr-1.5">#' + (i + 1) + '</span>' + escapeHtml(t.name) + '</div>' +
              '<div class="shrink-0 font-semibold text-slate-800">' + t.qty + ' ឯកតា • <span class="text-emerald-600">' + fmtUsd(t.rev) + '</span></div>' +
            '</div>'
          );
        }).join('');

    // Sales History Table
    const tbody = $('rep-sales-body');
    if (sales.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="py-8 text-center text-slate-400">មិនទាន់មានវិក្កយបត្រលក់ទេ</td></tr>';
      return;
    }

    tbody.innerHTML = sales.map(function (s) {
      const isVoid = String(s.status || 'COMPLETED').toUpperCase() === 'VOIDED';
      const statusBadge = isVoid
        ? '<span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-700" title="' + escapeHtml(s.void_reason) + '">VOIDED</span>'
        : '<span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700">COMPLETED</span>';

      return (
        '<tr class="' + (isVoid ? 'bg-rose-50/40 text-slate-400' : 'hover:bg-slate-50') + '">' +
          '<td class="px-4 py-2.5 font-semibold text-xs">' + escapeHtml(s.id) + '</td>' +
          '<td class="px-3 py-2.5 text-xs">' + new Date(s.sale_date).toLocaleString('km-KH') + '</td>' +
          '<td class="px-3 py-2.5 text-xs">' + escapeHtml(s.cashier) + '</td>' +
          '<td class="px-3 py-2.5 text-xs">' + escapeHtml(s.payment_method) + '</td>' +
          '<td class="px-3 py-2.5 text-right font-semibold">' + fmtUsd(s.total_usd) + '<div class="text-[11px] font-normal">' + fmtKhr(s.total_khr) + '</div></td>' +
          '<td class="px-3 py-2.5 text-center">' + statusBadge + '</td>' +
          '<td class="px-3 py-2.5 text-center space-x-1 whitespace-nowrap">' +
            '<button type="button" data-reprint-sid="' + escapeHtml(s.id) + '" class="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs">🖨️ ព្រីន</button>' +
            (!isVoid && isAdmin() ? '<button type="button" data-void-sid="' + escapeHtml(s.id) + '" class="px-2 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs">Void</button>' : '') +
          '</td>' +
        '</tr>'
      );
    }).join('');
  }

  async function submitVoidSale(e) {
    e.preventDefault();
    const saleId = $('void-sale-id').value;
    const reason = $('void-reason-input').value.trim();
    if (!saleId || !reason) return;

    // Update local sales immediately
    const localSale = state.localSales.find(function (s) { return s.id === saleId; });
    if (localSale && localSale.status !== 'VOIDED') {
      localSale.status = 'VOIDED';
      localSale.void_reason = reason;
      saveJSON(STORAGE.LOCAL_SALES, state.localSales);

      // Restore local product stock
      state.localSaleItems.filter(function (it) { return it.sale_id === saleId; }).forEach(function (it) {
        const p = state.products.find(function (pr) { return pr.id === it.product_id; });
        if (p) p.stock_qty = Number(p.stock_qty || 0) + Number(it.qty || 0);
      });
      saveJSON(STORAGE.PRODUCTS, state.products);
    }

    $('void-modal').classList.add('hidden');

    if (state.apiUrl && navigator.onLine) {
      try {
        const res = await apiPost('voidSale', { sale_id: saleId, void_reason: reason });
        if (!res.ok) toast('Void error: ' + res.error, 'err');
        else toast('បាន Void វិក្កយបត្រ ' + saleId + ' រួចរាល់!', 'ok');
      } catch (err) {
        toast('Void failed: ' + err.message, 'err');
      }
    } else {
      toast('បាន Void ក្នុង Local រួចរាល់', 'ok');
    }

    renderPOS();
    renderInventory();
    loadReports($('rep-date-input').value);
  }

  /* ==========================================================================
   * EVENT BINDINGS
   * ======================================================================== */

  function bindEvents() {
    window.addEventListener('online', function () {
      updateNetworkBadge();
      processSyncQueue();
    });
    window.addEventListener('offline', updateNetworkBadge);

    $('login-form').addEventListener('submit', handleLoginSubmit);
    $('demo-login-btn').addEventListener('click', function () {
      loginDemoMode($('login-username').value.trim() || 'admin');
    });
    $('logout-btn').addEventListener('click', logout);
    $('sync-queue-btn').addEventListener('click', processSyncQueue);

    // Navigation Tabs
    document.querySelectorAll('.nav-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const target = btn.getAttribute('data-view');
        state.currentView = target;
        document.querySelectorAll('.nav-tab').forEach(function (b) {
          b.classList.remove('bg-emerald-500', 'text-slate-950');
          b.classList.add('text-slate-300', 'hover:bg-slate-800');
        });
        btn.classList.add('bg-emerald-500', 'text-slate-950');
        btn.classList.remove('text-slate-300', 'hover:bg-slate-800');

        document.querySelectorAll('.view-section').forEach(function (sec) {
          sec.classList.add('hidden');
        });
        $('view-' + target).classList.remove('hidden');

        if (target === 'pos') $('pos-search-input').focus();
        renderCart();
        if (target === 'inventory') renderInventory();
        if (target === 'reports') {
          if (!$('rep-date-input').value) {
            $('rep-date-input').value = new Date().toISOString().slice(0, 10);
          }
          loadReports($('rep-date-input').value);
        }
      });
    });

    // POS Search & Barcode
    $('pos-search-input').addEventListener('input', function (e) {
      state.searchQuery = e.target.value;
      $('pos-clear-search').classList.toggle('hidden', !state.searchQuery);
      renderProductGrid();
    });
    $('pos-search-input').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleBarcodeEnter();
      }
    });
    $('pos-clear-search').addEventListener('click', function () {
      $('pos-search-input').value = '';
      state.searchQuery = '';
      $('pos-clear-search').classList.add('hidden');
      renderProductGrid();
      $('pos-search-input').focus();
    });

    // Category Pills
    $('pos-categories').addEventListener('click', function (e) {
      const btn = e.target.closest('.cat-pill');
      if (!btn) return;
      state.selectedCategory = btn.getAttribute('data-cat');
      renderCategories();
      renderProductGrid();
    });

    // Product Grid Click
    $('pos-product-grid').addEventListener('click', function (e) {
      const card = e.target.closest('.pos-product-card');
      if (!card) return;
      const pid = card.getAttribute('data-pid');
      const prod = state.products.find(function (p) { return p.id === pid; });
      if (prod) {
        addToCart(prod);
        playBeep('ok');
      }
    });

    // Cart Actions
    $('cart-items-container').addEventListener('click', function (e) {
      const btn = e.target.closest('[data-cart-act]');
      if (!btn) return;
      const idx = Number(btn.getAttribute('data-idx'));
      const act = btn.getAttribute('data-cart-act');
      if (act === 'inc') state.cart[idx].qty += 1;
      else if (act === 'dec') {
        state.cart[idx].qty -= 1;
        if (state.cart[idx].qty <= 0) state.cart.splice(idx, 1);
      } else if (act === 'del') {
        state.cart.splice(idx, 1);
      }
      renderCart();
    });

    $('clear-cart-btn').addEventListener('click', function () {
      state.cart = [];
      renderCart();
      $('pos-search-input').focus();
    });

    $('cart-discount-input').addEventListener('input', renderCart);
    $('cart-discount-type').addEventListener('change', renderCart);
    $('paid-usd-input').addEventListener('input', renderCart);
    $('paid-khr-input').addEventListener('input', renderCart);

    // Payment Methods
    document.querySelectorAll('.pay-method-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.paymentMethod = btn.getAttribute('data-pay');
        document.querySelectorAll('.pay-method-btn').forEach(function (b) {
          b.className = 'pay-method-btn py-2 px-1 rounded-lg text-xs font-semibold bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 transition';
        });
        btn.className = 'pay-method-btn active py-2 px-1 rounded-lg text-xs font-semibold bg-emerald-600 text-white border border-emerald-600 transition';
        $('cash-payment-fields').classList.toggle('hidden', state.paymentMethod !== 'Cash');
        renderCart();
      });
    });

    // Quick Cash Buttons (KHR)
    document.querySelectorAll('.quick-cash-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const val = btn.getAttribute('data-quick');
        const totals = computeCartTotals();
        $('paid-usd-input').value = '0';
        $('paid-khr-input').value = val === 'exact' ? String(totals.totalKhr) : val;
        renderCart();
      });
    });

    $('checkout-btn').addEventListener('click', handleCheckout);
    if ($('mobile-cart-bar')) {
      $('mobile-cart-bar').addEventListener('click', function () {
        const panel = $('pos-cart-panel');
        if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    // Hold / Recall
    $('hold-bill-btn').addEventListener('click', holdCurrentBill);
    $('open-hold-btn').addEventListener('click', openHoldModal);
    $('close-hold-btn').addEventListener('click', function () { $('hold-modal').classList.add('hidden'); });
    $('hold-bills-list').addEventListener('click', function (e) {
      const rec = e.target.closest('[data-recall-idx]');
      const del = e.target.closest('[data-del-hold]');
      if (rec) {
        const idx = Number(rec.getAttribute('data-recall-idx'));
        const bill = state.heldBills.splice(idx, 1)[0];
        if (bill) {
          state.cart = bill.cart;
          $('cart-discount-input').value = bill.discountVal || 0;
          $('cart-discount-type').value = bill.discountType || 'usd';
          saveJSON(STORAGE.HELD, state.heldBills);
          updateHoldBadge();
          renderCart();
        }
        $('hold-modal').classList.add('hidden');
      } else if (del) {
        const idx = Number(del.getAttribute('data-del-hold'));
        state.heldBills.splice(idx, 1);
        saveJSON(STORAGE.HELD, state.heldBills);
        updateHoldBadge();
        openHoldModal();
      }
    });

    // Camera Scanner
    $('open-camera-btn').addEventListener('click', openCameraScanner);
    $('close-camera-btn').addEventListener('click', closeCameraScanner);

    // Inventory Events
    $('inv-search-input').addEventListener('input', renderInventory);
    $('inv-cat-filter').addEventListener('change', renderInventory);
    $('inv-low-only').addEventListener('change', renderInventory);
    $('inv-add-btn').addEventListener('click', function () { openProductModal(null); });
    $('close-prod-modal').addEventListener('click', function () { $('product-modal').classList.add('hidden'); });
    $('cancel-prod-modal').addEventListener('click', function () { $('product-modal').classList.add('hidden'); });
    $('pm-image-file').addEventListener('change', handleProductImageSelect);
    $('product-form').addEventListener('submit', saveProductSubmit);

    function handleInvActionClick(e) {
      const stockBtn = e.target.closest('[data-stockin-pid]');
      const editBtn = e.target.closest('[data-edit-pid]');
      const delBtn = e.target.closest('[data-del-pid]');
      if (stockBtn) {
        openStockInModal(stockBtn.getAttribute('data-stockin-pid'));
      } else if (editBtn) {
        const p = state.products.find(function (x) { return x.id === editBtn.getAttribute('data-edit-pid'); });
        if (p) openProductModal(p);
      } else if (delBtn) {
        deleteProductById(delBtn.getAttribute('data-del-pid'));
      }
    }
    $('inv-table-body').addEventListener('click', handleInvActionClick);
    if ($('inv-mobile-cards')) $('inv-mobile-cards').addEventListener('click', handleInvActionClick);

    $('inv-stockin-btn').addEventListener('click', function () { openStockInModal(''); });
    $('close-stockin-modal').addEventListener('click', function () { $('stockin-modal').classList.add('hidden'); });
    $('cancel-stockin-modal').addEventListener('click', function () { $('stockin-modal').classList.add('hidden'); });
    $('stockin-form').addEventListener('submit', submitStockIn);

    $('inv-export-low-btn').addEventListener('click', exportLowStockCSV);
    $('inv-import-csv').addEventListener('change', importProductsCSV);
    $('inv-toggle-logs-btn').addEventListener('click', function () {
      const wrap = $('stock-logs-wrap');
      wrap.classList.toggle('hidden');
      if (!wrap.classList.contains('hidden')) loadStockLogs();
    });
    $('refresh-logs-btn').addEventListener('click', loadStockLogs);

    // Reports & Void Events
    $('rep-today-btn').addEventListener('click', function () {
      const today = new Date().toISOString().slice(0, 10);
      $('rep-date-input').value = today;
      loadReports(today);
    });
    $('rep-all-btn').addEventListener('click', function () {
      $('rep-date-input').value = '';
      loadReports('');
    });
    $('rep-refresh-btn').addEventListener('click', function () { loadReports($('rep-date-input').value); });

    $('rep-sales-body').addEventListener('click', async function (e) {
      const reprintBtn = e.target.closest('[data-reprint-sid]');
      const voidBtn = e.target.closest('[data-void-sid]');
      if (reprintBtn) {
        const sid = reprintBtn.getAttribute('data-reprint-sid');
        const sale = state.localSales.find(function (s) { return s.id === sid; });
        var items = state.localSaleItems.filter(function (i) { return i.sale_id === sid; });
        if (state.apiUrl && navigator.onLine && (!sale || items.length === 0)) {
          const [sRes, iRes] = await Promise.all([apiGet('getSales'), apiGet('getSaleItems', { sale_id: sid })]);
          const foundSale = (sRes.data || []).find(function (s) { return s.id === sid; });
          if (foundSale) printThermalReceipt(foundSale, iRes.data || []);
        } else if (sale) {
          printThermalReceipt(sale, items);
        }
      } else if (voidBtn) {
        const sid = voidBtn.getAttribute('data-void-sid');
        $('void-sale-id').value = sid;
        $('void-sale-label').textContent = sid;
        $('void-reason-input').value = '';
        $('void-modal').classList.remove('hidden');
      }
    });

    $('close-void-modal').addEventListener('click', function () { $('void-modal').classList.add('hidden'); });
    $('cancel-void-modal').addEventListener('click', function () { $('void-modal').classList.add('hidden'); });
    $('void-form').addEventListener('submit', submitVoidSale);

    // Settings Events
    $('settings-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      const apiUrl = $('set-api-url').value.trim();
      state.apiUrl = apiUrl;
      localStorage.setItem(STORAGE.API_URL, apiUrl);

      state.settings = {
        shop_name: $('set-shop-name').value.trim() || 'ស្រី ទូច POS',
        shop_phone: $('set-shop-phone').value.trim(),
        shop_address: $('set-shop-address').value.trim(),
        exchange_rate: Number($('set-exchange-rate').value || 4100),
        printer_width: $('set-printer-width').value || '80mm',
        receipt_footer: $('set-receipt-footer').value.trim(),
        qr_aba_url: $('set-qr-aba').value.trim(),
        qr_acleda_url: $('set-qr-acleda').value.trim(),
        qr_wing_url: $('set-qr-wing').value.trim()
      };
      saveJSON(STORAGE.SETTINGS, state.settings);
      applySettingsToUI();
      renderPOS();

      if (state.apiUrl && navigator.onLine) {
        try {
          const res = await apiPost('saveSettings', { settings: state.settings });
          if (res.ok) toast('រក្សាទុកការកំណត់ទៅ Server ជោគជ័យ!', 'ok');
          else toast('Settings error: ' + res.error, 'err');
        } catch (err) {
          toast('រក្សាទុកក្នុង Local រួចរាល់', 'warn');
        }
      } else {
        toast('រក្សាទុកការកំណត់រួចរាល់!', 'ok');
      }
    });

    $('test-api-btn').addEventListener('click', async function () {
      const url = $('set-api-url').value.trim();
      if (!url) return toast('សូមបញ្ចូល Web App URL ជាមុនសិន', 'warn');
      state.apiUrl = url;
      localStorage.setItem(STORAGE.API_URL, url);
      try {
        const res = await apiGet('ping');
        if (res.ok) toast('✅ ការតភ្ជាប់ជោគជ័យ!', 'ok');
        else toast('❌ Error: ' + res.error, 'err');
      } catch (err) {
        toast('❌ មិនអាចភ្ជាប់បានទេ: ' + err.message, 'err');
      }
    });

    $('setup-sheets-btn').addEventListener('click', async function () {
      const url = $('set-api-url').value.trim();
      if (!url) return toast('សូមបញ្ចូល Web App URL ជាមុនសិន', 'warn');
      state.apiUrl = url;
      localStorage.setItem(STORAGE.API_URL, url);
      try {
        const res = await apiGet('setup');
        if (res.ok) {
          toast('✅ បង្កើត Sheets ទាំង ៦ ជោគជ័យ!', 'ok');
          fetchProducts();
        } else {
          toast('❌ Setup error: ' + res.error, 'err');
        }
      } catch (err) {
        toast('❌ Setup failed: ' + err.message, 'err');
      }
    });
    // Change Password Events
    $('open-change-pw-btn').addEventListener('click', function () {
      $('change-pw-form').reset();
      $('change-pw-modal').classList.remove('hidden');
    });
    $('close-pw-modal').addEventListener('click', function () { $('change-pw-modal').classList.add('hidden'); });
    $('cancel-pw-modal').addEventListener('click', function () { $('change-pw-modal').classList.add('hidden'); });
    $('change-pw-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      const oldPw = $('cpw-old').value;
      const newPw = $('cpw-new').value;
      const confirmPw = $('cpw-confirm').value;
      if (newPw !== confirmPw) {
        return toast('ពាក្យសម្ងាត់ថ្មី និងបញ្ជាក់មិនដូចគ្នាទេ!', 'err');
      }
      if (!state.apiUrl) {
        return toast('មិនអាចប្តូរពាក្យសម្ងាត់ក្នុងទម្រង់ Offline Demo បានទេ', 'warn');
      }
      try {
        const [oldHash, newHash] = await Promise.all([sha256(oldPw), sha256(newPw)]);
        const res = await apiPost('changePassword', { old_password_hash: oldHash, new_password_hash: newHash });
        if (res.ok) {
          $('change-pw-modal').classList.add('hidden');
          toast('✅ ប្តូរពាក្យសម្ងាត់ជោគជ័យ!', 'ok');
        } else {
          toast('❌ ' + (res.error || 'Failed'), 'err');
        }
      } catch (err) {
        toast('❌ Error: ' + err.message, 'err');
      }
    });

    // QR Code Upload Helpers
    [
      ['set-qr-aba-file', 'set-qr-aba'],
      ['set-qr-acleda-file', 'set-qr-acleda'],
      ['set-qr-wing-file', 'set-qr-wing']
    ].forEach(function (pair) {
      const fileInput = $(pair[0]);
      if (!fileInput) return;
      fileInput.addEventListener('change', async function (e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        toast('កំពុង Upload រូប QR...', 'info');
        try {
          const resized = await resizeImageTo300(file);
          if (!state.apiUrl) {
            $(pair[1]).value = resized;
            return toast('បានដាក់រូប QR (Local)', 'ok');
          }
          const res = await apiPost('uploadProductImage', {
            base64: resized,
            mimeType: 'image/jpeg',
            filename: pair[1] + '_' + Date.now() + '.jpg'
          });
          if (res.ok && res.image_url) {
            $(pair[1]).value = res.image_url;
            toast('✅ Upload QR ជោគជ័យ! ចុចរក្សាទុកការកំណត់', 'ok');
          } else {
            toast('Upload failed: ' + (res.error || ''), 'err');
          }
        } catch (err) {
          toast('Error: ' + err.message, 'err');
        }
      });
    });

    // User Management (Admin Only)
    async function loadUsersList() {
      const list = $('users-list');
      if (!list || !isAdmin() || !state.apiUrl) return;
      try {
        const res = await apiPost('getUsers', {});
        if (res.ok && Array.isArray(res.data)) {
          list.innerHTML = res.data.map(function (u) {
            return (
              '<div class="py-2 flex items-center justify-between">' +
                '<div><span class="font-semibold text-slate-800">' + escapeHtml(u.full_name) + '</span> <span class="text-xs text-slate-400">(@' + escapeHtml(u.username) + ')</span></div>' +
                '<span class="px-2 py-0.5 rounded-full text-xs font-semibold ' + (u.role === 'admin' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-700') + '">' + escapeHtml(u.role) + '</span>' +
              '</div>'
            );
          }).join('');
        }
      } catch (e) {
        // ignore
      }
    }

    $('refresh-users-btn').addEventListener('click', loadUsersList);
    $('user-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      if (!state.apiUrl) return toast('ត្រូវការភ្ជាប់ Server ជាមុនសិន', 'warn');
      const username = $('uf-username').value.trim();
      const fullName = $('uf-fullname').value.trim();
      const role = $('uf-role').value;
      const pw = $('uf-password').value;
      try {
        const pwHash = pw ? await sha256(pw) : '';
        const res = await apiPost('saveUser', { username: username, full_name: fullName, role: role, password_hash: pwHash });
        if (res.ok) {
          $('user-form').reset();
          toast('✅ រក្សាទុកគណនី ' + username + ' រួចរាល់!', 'ok');
          loadUsersList();
        } else {
          toast('❌ ' + (res.error || 'Failed'), 'err');
        }
      } catch (err) {
        toast('❌ Error: ' + err.message, 'err');
      }
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();

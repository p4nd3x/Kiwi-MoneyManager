/**
 * app.js — Main UI Controller & Interactive Modals
 */

const App = (() => {
  let currentView = 'dashboard';
  let currentPeriod = '30d';
  let customStart = '';
  let customEnd = '';
  let globalSearch = '';
  let quickTxFilter = 'all';

  function hideAppLoader() {
    const loader = document.getElementById('appLoader');
    if (!loader || loader.dataset.hiddenDone) return;
    loader.dataset.hiddenDone = '1';
    loader.classList.add('opacity-0', 'pointer-events-none');
    setTimeout(() => loader.classList.add('hidden'), 200);
  }

  function init() {
    bindNavigation();
    bindFilters();
    bindModals();
    populateStaticSelects();

    Store.onSyncChange(updateSyncBadge);

    // Safety fallback so cold-start latency never traps the user on the loader
    const loaderTimeout = setTimeout(() => {
      renderAll();
      hideAppLoader();
    }, 2200);

    Store.checkAuth().then((user) => {
      clearTimeout(loaderTimeout);
      updateAuthUI(user);
      refreshAccountFilters();
      const currSel = document.getElementById('currencySelector');
      if (currSel) currSel.value = Store.getState().currency;
      renderAll();
      hideAppLoader();
      if (!user && window.location.protocol !== 'file:') {
        openAuthModal('login');
      }
    });
  }

  function updateSyncBadge(status) {
    const dot = document.getElementById('syncStatusDot');
    const text = document.getElementById('syncStatusText');
    if (!dot || !text) return;
    text.textContent = status.message || 'Guest · Local';
    dot.className = 'w-2 h-2 rounded-full ';
    if (status.state === 'synced') dot.className += 'bg-limebrand-500';
    else if (status.state === 'syncing') dot.className += 'bg-amber-400 animate-pulse';
    else dot.className += 'bg-slate-400';
  }

  function updateAuthUI(user) {
    const avatar = document.getElementById('headerUserAvatar');
    const nameEl = document.getElementById('headerUserName');
    if (avatar && nameEl) {
      if (user) {
        avatar.textContent = (user.name || user.email || 'U').slice(0, 1).toUpperCase();
        avatar.className = 'w-5 h-5 rounded-full bg-ink-900 text-limebrand-400 flex items-center justify-center text-[10px] font-extrabold';
        nameEl.textContent = user.name || user.email;
      } else {
        avatar.textContent = 'G';
        avatar.className = 'w-5 h-5 rounded-full bg-limebrand-400 text-ink-900 flex items-center justify-center text-[10px] font-extrabold';
        nameEl.textContent = 'Sign In';
      }
    }

    const heading = document.getElementById('accountAuthHeading');
    const sub = document.getElementById('accountAuthSub');
    const actions = document.getElementById('accountAuthActions');
    if (heading && sub && actions) {
      if (user) {
        heading.textContent = `Signed in as ${user.name} (${user.email})`;
        sub.textContent = `Your data is isolated under your private account (${user.id}).`;
        actions.innerHTML = `<button onclick="App.handleLogout()" class="px-4 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold cursor-pointer">Sign Out</button>`;
      } else {
        heading.textContent = 'Private Account Sync (Vercel KV)';
        sub.textContent = 'Sign in or create an account so your financial data is stored in your own private space.';
        actions.innerHTML = `<button onclick="App.openAuthModal('login')" class="px-4 py-2 rounded-xl bg-ink-900 hover:bg-ink-800 text-white text-xs font-bold cursor-pointer">Sign In / Register</button>`;
      }
    }
  }

  function handleHeaderAuthClick() {
    const user = Store.getCurrentUser();
    if (user) {
      switchView('accounts');
    } else {
      openAuthModal('login');
    }
  }

  async function handleLogout() {
    await Store.logout();
    updateAuthUI(null);
    refreshAccountFilters();
    renderAll();
    showToast('Signed out');
    openAuthModal('login');
  }

  function openAuthModal(defaultMode = 'login') {
    showModal(`
      <div class="flex items-center justify-between mb-4">
        <div class="flex items-center gap-2.5">
          <img src="assets/kiwi-icon.png" alt="Kiwi: Money Manager" class="w-9 h-9 rounded-xl object-cover shadow-sm bg-white" />
          <div>
            <h2 class="text-lg font-extrabold text-ink-900 leading-tight">Kiwi: Money Manager</h2>
            <p class="text-[11px] text-ink-500">Private multi-user finance workspace</p>
          </div>
        </div>
        <button onclick="App.closeModal()" class="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-ink-500 cursor-pointer" title="Continue as Guest">✕</button>
      </div>

      <div class="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl mb-4">
        <button type="button" id="authTabLogin" class="py-2 rounded-lg text-xs font-bold cursor-pointer ${defaultMode === 'login' ? 'bg-white text-ink-900 shadow-xs' : 'text-ink-500'}">Sign In</button>
        <button type="button" id="authTabRegister" class="py-2 rounded-lg text-xs font-bold cursor-pointer ${defaultMode === 'register' ? 'bg-white text-ink-900 shadow-xs' : 'text-ink-500'}">Create Account</button>
      </div>

      <form id="authForm" class="space-y-3.5">
        <input type="hidden" id="authModeInput" value="${defaultMode}" />
        <div id="authNameWrap" class="${defaultMode === 'register' ? '' : 'hidden'}">
          <label class="block text-xs font-bold text-ink-600 mb-1">Full Name</label>
          <input id="authNameInput" type="text" placeholder="e.g., Alex Morgan" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-limebrand-400" />
        </div>
        <div>
          <label class="block text-xs font-bold text-ink-600 mb-1">Email Address</label>
          <input id="authEmailInput" type="email" required placeholder="you@example.com" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-limebrand-400" />
        </div>
        <div>
          <label class="block text-xs font-bold text-ink-600 mb-1">Password</label>
          <input id="authPasswordInput" type="password" minlength="6" required placeholder="Min 6 characters" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-limebrand-400" />
        </div>
        <p id="authErrorMsg" class="hidden text-xs font-semibold text-red-600 bg-red-50 px-3 py-2 rounded-xl"></p>
        <button id="authSubmitBtn" type="submit" class="w-full py-3 rounded-xl bg-ink-900 hover:bg-ink-800 text-white text-sm font-bold cursor-pointer transition-colors">
          ${defaultMode === 'register' ? 'Create Private Account' : 'Sign In'}
        </button>
      </form>

      <button type="button" onclick="App.closeModal()" class="w-full mt-3 py-2 text-xs font-semibold text-ink-500 hover:text-ink-900 cursor-pointer">
        Continue as Local Guest (browser only)
      </button>
    `);

    const tabLogin = document.getElementById('authTabLogin');
    const tabReg = document.getElementById('authTabRegister');
    const modeInput = document.getElementById('authModeInput');
    const nameWrap = document.getElementById('authNameWrap');
    const submitBtn = document.getElementById('authSubmitBtn');
    const errEl = document.getElementById('authErrorMsg');

    const setMode = (m) => {
      modeInput.value = m;
      errEl.classList.add('hidden');
      nameWrap.classList.toggle('hidden', m !== 'register');
      submitBtn.textContent = m === 'register' ? 'Create Private Account' : 'Sign In';
      tabLogin.className = `py-2 rounded-lg text-xs font-bold cursor-pointer ${m === 'login' ? 'bg-white text-ink-900 shadow-xs' : 'text-ink-500'}`;
      tabReg.className = `py-2 rounded-lg text-xs font-bold cursor-pointer ${m === 'register' ? 'bg-white text-ink-900 shadow-xs' : 'text-ink-500'}`;
    };

    tabLogin.onclick = () => setMode('login');
    tabReg.onclick = () => setMode('register');

    let isSubmitting = false;
    document.getElementById('authForm').onsubmit = async (e) => {
      e.preventDefault();
      if (isSubmitting) return;
      isSubmitting = true;
      errEl.classList.add('hidden');
      submitBtn.disabled = true;
      const mode = modeInput.value;
      submitBtn.textContent = mode === 'register' ? 'Creating account…' : 'Signing in…';
      const email = document.getElementById('authEmailInput').value.trim();
      const password = document.getElementById('authPasswordInput').value;
      const name = document.getElementById('authNameInput').value.trim();

      try {
        let user;
        if (mode === 'register') {
          user = await Store.register(name, email, password);
        } else {
          user = await Store.login(email, password);
        }
        closeModal();
        updateAuthUI(user);
        refreshAccountFilters();
        const currSel = document.getElementById('currencySelector');
        if (currSel) currSel.value = Store.getState().currency;
        renderAll();
        showToast(mode === 'register' ? `Welcome, ${user.name}!` : `Welcome back, ${user.name}!`);
      } catch (err) {
        errEl.textContent = err.message || 'Authentication failed';
        errEl.classList.remove('hidden');
        submitBtn.textContent = mode === 'register' ? 'Create Private Account' : 'Sign In';
      } finally {
        isSubmitting = false;
        submitBtn.disabled = false;
      }
    };
  }

  function bindNavigation() {
    document.querySelectorAll('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        switchView(btn.getAttribute('data-view'));
      });
    });

    const collapseBtn = document.getElementById('collapseSidebarBtn');
    const sidebar = document.getElementById('sidebar');
    if (collapseBtn && sidebar) {
      collapseBtn.addEventListener('click', () => {
        sidebar.classList.toggle('collapsed');
      });
    }
  }

  function switchView(viewName) {
    currentView = viewName;
    document.querySelectorAll('.view-section').forEach((sec) => sec.classList.add('hidden'));
    const target = document.getElementById(`view-${viewName}`);
    if (target) target.classList.remove('hidden');

    document.querySelectorAll('.nav-item, .mobile-nav-item').forEach((el) => {
      el.classList.toggle('active', el.getAttribute('data-view') === viewName);
    });

    renderAll();
  }

  function bindFilters() {
    const periodSelect = document.getElementById('globalPeriodFilter');
    const customBar = document.getElementById('customDateBar');
    const applyCustomBtn = document.getElementById('applyCustomDateBtn');

    periodSelect?.addEventListener('change', (e) => {
      currentPeriod = e.target.value;
      if (currentPeriod === 'custom') {
        customBar?.classList.remove('hidden');
      } else {
        customBar?.classList.add('hidden');
        renderAll();
      }
    });

    applyCustomBtn?.addEventListener('click', () => {
      customStart = document.getElementById('customStartDate')?.value || '';
      customEnd = document.getElementById('customEndDate')?.value || '';
      renderAll();
      showToast('Custom date range applied');
    });

    const currencySelect = document.getElementById('currencySelector');
    if (currencySelect) {
      currencySelect.value = Store.getState().currency;
      currencySelect.addEventListener('change', (e) => {
        Store.setCurrency(e.target.value);
        renderAll();
        showToast(`Currency switched to ${e.target.value}`);
      });
    }

    const searchInput = document.getElementById('globalSearchInput');
    searchInput?.addEventListener('input', (e) => {
      globalSearch = e.target.value.trim();
      renderAll();
    });

    document.querySelectorAll('.tx-quick-filter').forEach((btn) => {
      btn.addEventListener('click', () => {
        quickTxFilter = btn.getAttribute('data-tx-filter');
        document.querySelectorAll('.tx-quick-filter').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        renderDashboardTransactions();
      });
    });

    ['ledgerTypeFilter', 'ledgerCategoryFilter', 'ledgerAccountFilter', 'ledgerSearchInput'].forEach((id) => {
      const el = document.getElementById(id);
      el?.addEventListener(id === 'ledgerSearchInput' ? 'input' : 'change', renderFullLedger);
    });

    document.getElementById('editMonthlyLimitBtn')?.addEventListener('click', openMonthlyLimitModal);
    document.getElementById('editMonthlyLimitBtn2')?.addEventListener('click', openMonthlyLimitModal);
    document.getElementById('notificationsBtn')?.addEventListener('click', openNotificationsModal);

    const restoreInput = document.getElementById('restoreJsonInput');
    restoreInput?.addEventListener('change', handleRestoreJSON);
  }

  function populateStaticSelects() {
    const catSelect = document.getElementById('ledgerCategoryFilter');
    if (catSelect) {
      Store.CATEGORIES.forEach((c) => {
        const opt = document.createElement('option');
        opt.value = c.id;
        opt.textContent = c.label;
        catSelect.appendChild(opt);
      });
    }
    refreshAccountFilters();
  }

  function refreshAccountFilters() {
    const accSelect = document.getElementById('ledgerAccountFilter');
    if (!accSelect) return;
    const prev = accSelect.value;
    accSelect.innerHTML = '<option value="all">All Accounts</option>';
    Store.getState().accounts.forEach((a) => {
      const opt = document.createElement('option');
      opt.value = a.id;
      opt.textContent = a.name;
      accSelect.appendChild(opt);
    });
    accSelect.value = prev || 'all';
  }

  function getActiveTransactions() {
    return Store.getFilteredTransactions(currentPeriod, customStart, customEnd, globalSearch);
  }

  function renderAll() {
    const state = Store.getState();
    const currSel = document.getElementById('currencySelector');
    if (currSel && currSel.value !== state.currency) {
      currSel.value = state.currency;
    }
    const filteredTxs = getActiveTransactions();
    const summary = Store.computeSummary(filteredTxs);

    const txCountBadge = document.getElementById('sidebarTxCount');
    if (txCountBadge) txCountBadge.textContent = state.transactions.length;

    renderHeroAndKPIs(summary, filteredTxs);
    renderMonthlyLimit(summary);
    renderHappyLevel(summary);
    renderCostAnalysis(summary);
    Charts.updateHealthGauge(summary.happyScore, Store.formatMoney(summary.netProfit));
    renderGoals();
    renderCardsCarousel();
    renderQuickRecurring();
    renderDashboardTransactions();

    if (currentView === 'transactions') renderFullLedger();
    if (currentView === 'budgets') renderCategoryBudgets(summary);
    if (currentView === 'goals') {
      renderFullGoals();
      renderFullRecurring();
    }
    if (currentView === 'accounts') renderFullAccounts();

    updateNotificationDot();
  }

  function renderHeroAndKPIs(summary, filteredTxs) {
    document.getElementById('heroNetBalance').textContent = Store.formatMoney(summary.totalAccountBalance);
    document.getElementById('kpiTotalIncome').textContent = Store.formatMoney(summary.totalIncome);
    document.getElementById('kpiTotalExpenses').textContent = Store.formatMoney(summary.totalExpenses);
    document.getElementById('kpiNetProfit').textContent = Store.formatMoney(summary.netProfit);
    document.getElementById('kpiIncomeCount').textContent = `${summary.incomeCount} income entries`;
    document.getElementById('kpiExpenseCount').textContent = `${summary.expenseCount} expense entries`;
    document.getElementById('kpiSavingsRate').textContent = `${summary.savingsRate}% savings rate`;

    const trendBadge = document.getElementById('balanceTrendBadge');
    if (trendBadge) {
      const isPositive = summary.netProfit >= 0;
      trendBadge.textContent = isPositive ? `+${summary.savingsRate}% saved` : 'Deficit';
      trendBadge.className = isPositive
        ? 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-limebrand-100 text-limebrand-700'
        : 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-100 text-red-700';
    }

    Charts.renderCashflowChart(filteredTxs, currentPeriod);
  }

  function renderMonthlyLimit(summary) {
    const limit = Store.getState().monthlyLimit;
    const spent = summary.totalExpenses;
    const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
    const bar = document.getElementById('monthlyLimitBar');
    const badge = document.getElementById('monthlyLimitBadge');

    if (bar) {
      bar.style.width = `${Math.min(100, pct)}%`;
      bar.className = 'h-full rounded-full transition-all duration-500 ';
      if (pct >= 100) bar.className += 'bg-red-500';
      else if (pct >= 80) bar.className += 'bg-amber-400';
      else bar.className += 'bg-limebrand-500';
    }

    if (badge) {
      badge.textContent = `${pct}% used`;
      if (pct >= 100) {
        badge.className = 'px-2 py-0.5 rounded-full bg-red-100 text-red-700';
      } else if (pct >= 80) {
        badge.className = 'px-2 py-0.5 rounded-full bg-amber-100 text-amber-700';
      } else {
        badge.className = 'px-2 py-0.5 rounded-full bg-limebrand-100 text-limebrand-700';
      }
    }

    document.getElementById('monthlyLimitSpent').textContent = `${Store.formatMoney(spent)} spent`;
    document.getElementById('monthlyLimitTotal').textContent = `of ${Store.formatMoney(limit)}`;
  }

  function renderHappyLevel(summary) {
    const score = summary.happyScore;
    const pill = document.getElementById('happyStatusPill');
    const tip = document.getElementById('smartBudgetTip');
    const coin = document.getElementById('happyCoinWidget');
    const pctEl = document.getElementById('happyCoinPct');
    const sidebarLabel = document.getElementById('sidebarHappyLabel');

    let label = 'Thriving';
    let pillCls = 'bg-limebrand-100 text-limebrand-700';
    let coinCls = 'bg-limebrand-400 text-ink-900 shadow-limebrand-500/20';
    let tipMsg = 'Great pacing! Your spending is comfortably below your monthly limit.';

    if (score < 45) {
      label = 'Over Budget';
      pillCls = 'bg-red-100 text-red-700';
      coinCls = 'bg-red-500 text-white shadow-red-500/20';
      tipMsg = 'Spending has exceeded safe limits. Review top categories or pause non-essential bills.';
    } else if (score < 70) {
      label = 'Watch Out';
      pillCls = 'bg-amber-100 text-amber-700';
      coinCls = 'bg-amber-400 text-ink-900 shadow-amber-400/20';
      tipMsg = 'You are approaching 80% of your budget threshold. Keep daily expenses lean.';
    }

    if (pill) {
      pill.textContent = `Happy Coin · ${label}`;
      pill.className = `px-2.5 py-0.5 rounded-full text-[11px] font-bold ${pillCls}`;
    }
    if (tip) tip.textContent = tipMsg;
    if (coin) {
      coin.className = `w-16 h-16 shrink-0 rounded-2xl flex flex-col items-center justify-center shadow-md ${coinCls}`;
    }
    if (pctEl) pctEl.textContent = `${score}%`;
    if (sidebarLabel) sidebarLabel.textContent = `${label} · ${score}%`;
  }

  function renderCostAnalysis(summary) {
    const totalEl = document.getElementById('costAnalysisTotal');
    const barEl = document.getElementById('costSegmentedBar');
    const listEl = document.getElementById('costCategoryList');
    if (!totalEl || !barEl || !listEl) return;

    totalEl.textContent = Store.formatMoney(summary.totalExpenses);
    barEl.innerHTML = '';
    listEl.innerHTML = '';

    const entries = Object.entries(summary.categoryTotals).sort((a, b) => b[1] - a[1]);
    if (entries.length === 0) {
      listEl.innerHTML = '<p class="text-xs text-ink-400 py-4 text-center">No expenses in this period.</p>';
      return;
    }

    entries.slice(0, 6).forEach(([catId, amount]) => {
      const cat = Store.CATEGORIES.find((c) => c.id === catId) || { label: catId, color: '#94A3B8' };
      const pct = summary.totalExpenses > 0 ? Math.round((amount / summary.totalExpenses) * 100) : 0;

      const seg = document.createElement('div');
      seg.style.width = `${Math.max(4, pct)}%`;
      seg.style.backgroundColor = cat.color;
      seg.title = `${cat.label}: ${pct}%`;
      barEl.appendChild(seg);

      const row = document.createElement('div');
      row.className = 'flex items-center justify-between py-0.5';
      row.innerHTML = `
        <div class="flex items-center gap-2 min-w-0">
          <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${cat.color}"></span>
          <span class="text-ink-700 font-medium truncate">${cat.label}</span>
        </div>
        <div class="flex items-center gap-2 shrink-0 tabular-nums">
          <span class="text-ink-400">${pct}%</span>
          <span class="font-bold text-ink-900">${Store.formatMoney(amount)}</span>
        </div>
      `;
      listEl.appendChild(row);
    });
  }

  function renderGoals() {
    const container = document.getElementById('goalTrackerList');
    if (!container) return;
    const goals = Store.getState().goals;
    container.innerHTML = '';

    if (goals.length === 0) {
      container.innerHTML = '<p class="text-xs text-ink-400 text-center py-6">No goals yet. Add one to start saving.</p>';
      return;
    }

    goals.slice(0, 3).forEach((g) => {
      const pct = Math.min(100, Math.round((g.current / g.target) * 100));
      const item = document.createElement('div');
      item.className = 'p-3 rounded-xl bg-slate-50/80 border border-slate-100';
      item.innerHTML = `
        <div class="flex items-center justify-between text-xs mb-1.5">
          <span class="font-bold text-ink-900 truncate">${escapeHtml(g.name)}</span>
          <button onclick="App.openDepositModal('${g.id}')" class="text-[11px] font-bold text-limebrand-700 hover:underline cursor-pointer">+ Deposit</button>
        </div>
        <div class="w-full h-2 bg-slate-200/70 rounded-full overflow-hidden mb-1.5">
          <div class="h-full bg-limebrand-500 rounded-full transition-all duration-500" style="width:${pct}%"></div>
        </div>
        <div class="flex items-center justify-between text-[11px] text-ink-500 tabular-nums">
          <span>${Store.formatMoney(g.current)} / ${Store.formatMoney(g.target)}</span>
          <span class="font-bold text-ink-700">${pct}%</span>
        </div>
      `;
      container.appendChild(item);
    });
  }

  function getCardThemeClass(theme) {
    if (theme === 'lime') return 'virtual-card-lime';
    if (theme === 'dark') return 'virtual-card-dark';
    if (theme === 'blue') return 'virtual-card-blue';
    if (theme === 'purple') return 'virtual-card-purple';
    return 'virtual-card-slate border border-slate-200';
  }

  function renderCardsCarousel() {
    const container = document.getElementById('cardsCarousel');
    if (!container) return;
    const accounts = Store.getState().accounts;
    container.innerHTML = '';

    accounts.forEach((acc) => {
      const themeCls = getCardThemeClass(acc.theme);

      const card = document.createElement('div');
      card.className = `${themeCls} min-w-[230px] flex-1 rounded-2xl p-4 flex flex-col justify-between h-[132px] snap-start shadow-sm cursor-pointer transition-transform hover:scale-[1.01]`;
      card.onclick = () => openEditAccountModal(acc.id);
      card.title = 'Click to edit virtual card name, balance, or color';
      card.innerHTML = `
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-bold opacity-90 truncate">${escapeHtml(acc.name)}</span>
          <span class="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider opacity-80 shrink-0">
            VIRTUAL
            <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </span>
        </div>
        <div>
          <p class="text-xl font-extrabold tabular-nums">${Store.formatMoney(acc.balance)}</p>
          <p class="text-[11px] font-semibold opacity-75 mt-0.5">Tap to edit card</p>
        </div>
      `;
      container.appendChild(card);
    });
  }

  function renderQuickRecurring() {
    const container = document.getElementById('quickRecurringStrip');
    if (!container) return;
    const recurring = Store.getState().recurring;
    container.innerHTML = '';

    recurring.forEach((rec) => {
      const btn = document.createElement('button');
      btn.className = 'flex flex-col items-center gap-1 min-w-[64px] p-1.5 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer shrink-0';
      btn.title = `Pay ${rec.title} (${Store.formatMoney(rec.amount)})`;
      btn.onclick = () => logRecurringNow(rec.id);
      btn.innerHTML = `
        <div class="w-10 h-10 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-xs font-extrabold text-ink-800">
          ${escapeHtml(rec.title.slice(0, 2).toUpperCase())}
        </div>
        <span class="text-[11px] font-semibold text-ink-700 truncate max-w-[64px]">${escapeHtml(rec.title)}</span>
        <span class="text-[10px] font-bold text-ink-400 tabular-nums">${Store.formatMoney(rec.amount)}</span>
      `;
      container.appendChild(btn);
    });
  }

  function logRecurringNow(recId) {
    const rec = Store.getState().recurring.find((r) => r.id === recId);
    if (!rec) return;
    Store.addTransaction({
      type: 'expense',
      title: `${rec.title} (Recurring)`,
      category: rec.category,
      amount: rec.amount,
      date: new Date().toISOString().split('T')[0],
      accountId: rec.accountId,
      note: 'Quick recurring payment',
    });
    renderAll();
    showToast(`Logged ${rec.title} (${Store.formatMoney(rec.amount)})`);
  }

  function renderDashboardTransactions() {
    const container = document.getElementById('dashboardTxList');
    if (!container) return;
    let txs = getActiveTransactions();
    if (quickTxFilter !== 'all') {
      txs = txs.filter((t) => t.type === quickTxFilter);
    }

    container.innerHTML = '';
    if (txs.length === 0) {
      container.innerHTML = '<p class="text-xs text-ink-400 text-center py-8">No transactions match this filter.</p>';
      return;
    }

    txs.slice(0, 8).forEach((tx) => {
      container.appendChild(createTxRow(tx, false));
    });
  }

  function renderFullLedger() {
    const container = document.getElementById('fullLedgerContainer');
    if (!container) return;

    const typeFilter = document.getElementById('ledgerTypeFilter')?.value || 'all';
    const catFilter = document.getElementById('ledgerCategoryFilter')?.value || 'all';
    const accFilter = document.getElementById('ledgerAccountFilter')?.value || 'all';
    const search = (document.getElementById('ledgerSearchInput')?.value || '').trim().toLowerCase();

    let txs = getActiveTransactions().filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (catFilter !== 'all' && tx.category !== catFilter) return false;
      if (accFilter !== 'all' && tx.accountId !== accFilter) return false;
      if (search) {
        const hit =
          tx.title.toLowerCase().includes(search) ||
          tx.category.toLowerCase().includes(search) ||
          (tx.note || '').toLowerCase().includes(search);
        if (!hit) return false;
      }
      return true;
    });

    container.innerHTML = '';
    if (txs.length === 0) {
      container.innerHTML = '<p class="text-sm text-ink-400 text-center py-10">No matching transactions found.</p>';
      return;
    }

    txs.forEach((tx) => {
      container.appendChild(createTxRow(tx, true));
    });
  }

  function createTxRow(tx, showDelete = false) {
    const cat = Store.CATEGORIES.find((c) => c.id === tx.category) || { color: '#94A3B8', label: tx.category };
    const isIncome = tx.type === 'income';
    const acc = Store.getState().accounts.find((a) => a.id === tx.accountId);

    const row = document.createElement('div');
    row.className = 'flex items-center justify-between gap-3 py-2.5 px-2 rounded-xl hover:bg-slate-50 transition-colors group';
    row.innerHTML = `
      <div class="flex items-center gap-3 min-w-0">
        <div class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 font-bold text-xs" style="background:${cat.color}20; color:${cat.color}">
          ${escapeHtml(tx.category.slice(0, 2).toUpperCase())}
        </div>
        <div class="min-w-0">
          <p class="text-xs sm:text-sm font-bold text-ink-900 truncate">${escapeHtml(tx.title)}</p>
          <p class="text-[11px] text-ink-400 truncate">${escapeHtml(tx.category)} · ${tx.date}${acc ? ' · ' + escapeHtml(acc.name) : ''}</p>
        </div>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        <span class="text-xs sm:text-sm font-extrabold tabular-nums ${isIncome ? 'text-limebrand-600' : 'text-ink-900'}">
          ${isIncome ? '+' : '-'}${Store.formatMoney(tx.amount)}
        </span>
        ${
          showDelete
            ? `<button onclick="App.deleteTx('${tx.id}')" class="p-1.5 rounded-lg text-ink-400 hover:text-red-600 hover:bg-red-50 cursor-pointer" title="Delete entry" aria-label="Delete transaction">
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>
              </button>`
            : ''
        }
      </div>
    `;
    return row;
  }

  function renderCategoryBudgets(summary) {
    const grid = document.getElementById('categoryBudgetsGrid');
    if (!grid) return;
    const limits = Store.getState().categoryLimits;
    grid.innerHTML = '';

    Store.CATEGORIES.filter((c) => c.type === 'expense').forEach((cat) => {
      const spent = summary.categoryTotals[cat.id] || 0;
      const limit = limits[cat.id] ?? cat.defaultLimit;
      const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;

      let barColor = 'bg-limebrand-500';
      let statusBadge = '<span class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-limebrand-100 text-limebrand-700">On Track</span>';
      if (pct >= 100) {
        barColor = 'bg-red-500';
        statusBadge = '<span class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700">Over Budget</span>';
      } else if (pct >= 80) {
        barColor = 'bg-amber-400';
        statusBadge = '<span class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">80%+ Warning</span>';
      }

      const card = document.createElement('div');
      card.className = 'p-4 rounded-2xl border border-slate-200/80 bg-slate-50/50';
      card.innerHTML = `
        <div class="flex items-center justify-between mb-2">
          <div class="flex items-center gap-2">
            <span class="w-3 h-3 rounded-full" style="background:${cat.color}"></span>
            <h3 class="text-sm font-bold text-ink-900">${cat.label}</h3>
          </div>
          ${statusBadge}
        </div>
        <div class="w-full h-2.5 bg-slate-200/80 rounded-full overflow-hidden mb-2">
          <div class="h-full ${barColor} rounded-full" style="width:${Math.min(100, pct)}%"></div>
        </div>
        <div class="flex items-center justify-between text-xs text-ink-600 tabular-nums">
          <span>${Store.formatMoney(spent)} spent</span>
          <button onclick="App.openCategoryLimitModal('${cat.id}')" class="font-bold text-ink-900 hover:text-limebrand-700 underline cursor-pointer">
            Limit: ${Store.formatMoney(limit)}
          </button>
        </div>
      `;
      grid.appendChild(card);
    });
  }

  function renderFullGoals() {
    const list = document.getElementById('fullGoalsList');
    if (!list) return;
    const goals = Store.getState().goals;
    list.innerHTML = '';

    goals.forEach((g) => {
      const pct = Math.min(100, Math.round((g.current / g.target) * 100));
      const div = document.createElement('div');
      div.className = 'p-4 rounded-2xl border border-slate-200/80 bg-slate-50/50';
      div.innerHTML = `
        <div class="flex items-center justify-between mb-2">
          <h3 class="text-sm font-bold text-ink-900">${escapeHtml(g.name)}</h3>
          <div class="flex items-center gap-2">
            <button onclick="App.openDepositModal('${g.id}')" class="px-2.5 py-1 rounded-lg bg-limebrand-100 text-limebrand-700 text-xs font-bold cursor-pointer">+ Deposit</button>
            <button onclick="App.removeGoal('${g.id}')" class="text-xs text-ink-400 hover:text-red-600 cursor-pointer">Remove</button>
          </div>
        </div>
        <div class="w-full h-3 bg-slate-200/70 rounded-full overflow-hidden mb-1.5">
          <div class="h-full bg-limebrand-500 rounded-full" style="width:${pct}%"></div>
        </div>
        <div class="flex justify-between text-xs text-ink-500 tabular-nums">
          <span>${Store.formatMoney(g.current)} saved</span>
          <span>Target: ${Store.formatMoney(g.target)} (${pct}%)</span>
        </div>
      `;
      list.appendChild(div);
    });
  }

  function renderFullRecurring() {
    const list = document.getElementById('fullRecurringList');
    if (!list) return;
    const recs = Store.getState().recurring;
    list.innerHTML = '';

    recs.forEach((r) => {
      const div = document.createElement('div');
      div.className = 'p-3.5 rounded-2xl border border-slate-200/80 flex items-center justify-between gap-3';
      div.innerHTML = `
        <div>
          <p class="text-sm font-bold text-ink-900">${escapeHtml(r.title)}</p>
          <p class="text-xs text-ink-500">${escapeHtml(r.category)} · Due day ${r.dueDay} monthly</p>
        </div>
        <div class="flex items-center gap-2.5">
          <span class="text-sm font-extrabold text-ink-900 tabular-nums">${Store.formatMoney(r.amount)}</span>
          <button onclick="App.logRecurringNow('${r.id}')" class="px-3 py-1.5 rounded-xl bg-ink-900 text-white text-xs font-bold cursor-pointer">Pay now</button>
        </div>
      `;
      list.appendChild(div);
    });
  }

  function renderFullAccounts() {
    updateAuthUI(Store.getCurrentUser());
    const grid = document.getElementById('fullAccountsGrid');
    if (!grid) return;
    grid.innerHTML = '';

    Store.getState().accounts.forEach((acc) => {
      const themeCls = getCardThemeClass(acc.theme);

      const card = document.createElement('div');
      card.className = `${themeCls} rounded-2xl p-5 flex flex-col justify-between h-[145px] shadow-sm`;
      card.innerHTML = `
        <div class="flex items-center justify-between gap-2">
          <span class="text-sm font-bold truncate">${escapeHtml(acc.name)}</span>
          <button onclick="App.openEditAccountModal('${acc.id}')" class="px-2.5 py-1 rounded-full bg-black/15 hover:bg-black/25 text-[11px] font-bold cursor-pointer transition-colors">Edit</button>
        </div>
        <div>
          <p class="text-2xl font-extrabold tabular-nums">${Store.formatMoney(acc.balance)}</p>
          <p class="text-xs opacity-75 mt-0.5">Virtual Card</p>
        </div>
      `;
      grid.appendChild(card);
    });
  }

  /* ================= MODALS ================= */
  function bindModals() {
    const backdrop = document.getElementById('modalBackdrop');
    backdrop?.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });
  }

  function showModal(html) {
    const backdrop = document.getElementById('modalBackdrop');
    const content = document.getElementById('modalContent');
    if (!backdrop || !content) return;
    content.innerHTML = html;
    backdrop.classList.remove('hidden');
  }

  function closeModal() {
    document.getElementById('modalBackdrop')?.classList.add('hidden');
  }

  function openTransactionModal(defaultType = 'expense') {
    const accounts = Store.getState().accounts;
    const today = new Date().toISOString().split('T')[0];
    const curr = Store.getCurrency();

    const buildCatOptions = (type) =>
      Store.CATEGORIES.filter((c) => c.type === type)
        .map((c) => `<option value="${c.id}">${c.label}</option>`)
        .join('');

    showModal(`
      <div class="flex items-center justify-between mb-4">
        <h2 class="text-lg font-extrabold text-ink-900">Add Transaction</h2>
        <button onclick="App.closeModal()" class="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-ink-500 cursor-pointer">✕</button>
      </div>
      <form id="txForm" class="space-y-3.5">
        <div class="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
          <button type="button" id="typeExpenseBtn" class="py-2 rounded-lg text-xs font-bold cursor-pointer ${defaultType === 'expense' ? 'bg-white text-ink-900 shadow-xs' : 'text-ink-500'}">Expense</button>
          <button type="button" id="typeIncomeBtn" class="py-2 rounded-lg text-xs font-bold cursor-pointer ${defaultType === 'income' ? 'bg-white text-ink-900 shadow-xs' : 'text-ink-500'}">Income</button>
        </div>
        <input type="hidden" id="txTypeInput" value="${defaultType}" />

        <div>
          <label class="block text-xs font-bold text-ink-600 mb-1">Amount (${curr.code} · ${curr.symbol})</label>
          <input id="txAmountInput" type="number" step="0.01" min="0.01" required placeholder="0.00" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base font-bold focus:outline-none focus:ring-2 focus:ring-limebrand-400" />
        </div>

        <div>
          <label class="block text-xs font-bold text-ink-600 mb-1">Description</label>
          <input id="txTitleInput" type="text" required placeholder="e.g., Grocery shopping, Client payout" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-limebrand-400" />
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-bold text-ink-600 mb-1">Category</label>
            <select id="txCategoryInput" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
              ${buildCatOptions(defaultType)}
            </select>
          </div>
          <div>
            <label class="block text-xs font-bold text-ink-600 mb-1">Date</label>
            <input id="txDateInput" type="date" value="${today}" required class="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
          </div>
        </div>

        <div>
          <label class="block text-xs font-bold text-ink-600 mb-1">Account</label>
          <select id="txAccountInput" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
            ${accounts.map((a) => `<option value="${a.id}">${escapeHtml(a.name)}</option>`).join('')}
          </select>
        </div>

        <div>
          <label class="block text-xs font-bold text-ink-600 mb-1">Note (optional)</label>
          <input id="txNoteInput" type="text" placeholder="Optional details..." class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm" />
        </div>

        <button type="submit" class="w-full py-3 rounded-xl bg-ink-900 hover:bg-ink-800 text-white text-sm font-bold cursor-pointer transition-colors">Save Transaction</button>
      </form>
    `);

    const expBtn = document.getElementById('typeExpenseBtn');
    const incBtn = document.getElementById('typeIncomeBtn');
    const typeInput = document.getElementById('txTypeInput');
    const catInput = document.getElementById('txCategoryInput');

    const switchType = (t) => {
      typeInput.value = t;
      catInput.innerHTML = buildCatOptions(t);
      expBtn.className = `py-2 rounded-lg text-xs font-bold cursor-pointer ${t === 'expense' ? 'bg-white text-ink-900 shadow-xs' : 'text-ink-500'}`;
      incBtn.className = `py-2 rounded-lg text-xs font-bold cursor-pointer ${t === 'income' ? 'bg-white text-ink-900 shadow-xs' : 'text-ink-500'}`;
    };

    expBtn.onclick = () => switchType('expense');
    incBtn.onclick = () => switchType('income');

    document.getElementById('txForm').onsubmit = (e) => {
      e.preventDefault();
      Store.addTransaction({
        type: typeInput.value,
        amount: Store.toBaseUSD(document.getElementById('txAmountInput').value),
        title: document.getElementById('txTitleInput').value.trim(),
        category: catInput.value,
        date: document.getElementById('txDateInput').value,
        accountId: document.getElementById('txAccountInput').value,
        note: document.getElementById('txNoteInput').value.trim(),
      });
      closeModal();
      renderAll();
      showToast('Transaction added');
    };
  }

  function openMonthlyLimitModal() {
    const current = Store.getState().monthlyLimit;
    const curr = Store.getCurrency();
    const displayCurrent = String(Store.fromBaseUSD(current));
    showModal(`
      <div class="flex items-center justify-between mb-4">
        <h2 class="text-lg font-extrabold text-ink-900">Monthly Spending Limit</h2>
        <button onclick="App.closeModal()" class="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer">✕</button>
      </div>
      <form id="limitForm" class="space-y-4">
        <div>
          <label class="block text-xs font-bold text-ink-600 mb-1">Limit Amount (${curr.code} · ${curr.symbol})</label>
          <input id="limitInput" type="number" step="0.01" min="1" value="${displayCurrent}" required class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base font-bold" />
        </div>
        <button type="submit" class="w-full py-2.5 rounded-xl bg-ink-900 text-white text-sm font-bold cursor-pointer">Update Limit</button>
      </form>
    `);
    document.getElementById('limitForm').onsubmit = (e) => {
      e.preventDefault();
      const raw = document.getElementById('limitInput').value;
      const valUSD = raw === displayCurrent ? current : Store.toBaseUSD(raw);
      Store.setMonthlyLimit(valUSD);
      closeModal();
      renderAll();
      showToast('Monthly limit updated');
    };
  }

  function openCategoryLimitModal(catId) {
    const current = Store.getState().categoryLimits[catId] ?? 500;
    const curr = Store.getCurrency();
    const displayCurrent = String(Store.fromBaseUSD(current));
    showModal(`
      <div class="flex items-center justify-between mb-4">
        <h2 class="text-lg font-extrabold text-ink-900">${catId} Limit</h2>
        <button onclick="App.closeModal()" class="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer">✕</button>
      </div>
      <form id="catLimitForm" class="space-y-4">
        <div>
          <label class="block text-xs font-bold text-ink-600 mb-1">Limit Amount (${curr.code} · ${curr.symbol})</label>
          <input id="catLimitInput" type="number" step="0.01" min="0" value="${displayCurrent}" required class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base font-bold" />
        </div>
        <button type="submit" class="w-full py-2.5 rounded-xl bg-limebrand-500 text-white text-sm font-bold cursor-pointer">Save Category Limit</button>
      </form>
    `);
    document.getElementById('catLimitForm').onsubmit = (e) => {
      e.preventDefault();
      const raw = document.getElementById('catLimitInput').value;
      const valUSD = raw === displayCurrent ? current : Store.toBaseUSD(raw);
      Store.setCategoryLimit(catId, valUSD);
      closeModal();
      renderAll();
      showToast(`${catId} limit updated`);
    };
  }

  function openGoalModal() {
    const curr = Store.getCurrency();
    showModal(`
      <div class="flex items-center justify-between mb-4">
        <h2 class="text-lg font-extrabold text-ink-900">New Savings Goal</h2>
        <button onclick="App.closeModal()" class="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer">✕</button>
      </div>
      <form id="goalForm" class="space-y-3.5">
        <div>
          <label class="block text-xs font-bold text-ink-600 mb-1">Goal Name</label>
          <input id="goalName" type="text" required placeholder="e.g., Vacation, Laptop" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm" />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-bold text-ink-600 mb-1">Target (${curr.symbol})</label>
            <input id="goalTarget" type="number" step="0.01" min="1" required class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-bold" />
          </div>
          <div>
            <label class="block text-xs font-bold text-ink-600 mb-1">Initial Saved (${curr.symbol})</label>
            <input id="goalCurrent" type="number" step="0.01" min="0" value="0" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-bold" />
          </div>
        </div>
        <button type="submit" class="w-full py-2.5 rounded-xl bg-ink-900 text-white text-sm font-bold cursor-pointer">Create Goal</button>
      </form>
    `);
    document.getElementById('goalForm').onsubmit = (e) => {
      e.preventDefault();
      Store.addGoal(
        document.getElementById('goalName').value.trim(),
        Store.toBaseUSD(document.getElementById('goalTarget').value),
        Store.toBaseUSD(document.getElementById('goalCurrent').value)
      );
      closeModal();
      renderAll();
      showToast('Savings goal added');
    };
  }

  function openDepositModal(goalId) {
    const curr = Store.getCurrency();
    showModal(`
      <div class="flex items-center justify-between mb-4">
        <h2 class="text-lg font-extrabold text-ink-900">Deposit to Goal</h2>
        <button onclick="App.closeModal()" class="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer">✕</button>
      </div>
      <form id="depForm" class="space-y-4">
        <input id="depAmount" type="number" min="0.01" step="0.01" required placeholder="Amount to add (${curr.symbol})" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base font-bold" />
        <button type="submit" class="w-full py-2.5 rounded-xl bg-limebrand-500 text-white text-sm font-bold cursor-pointer">Add Deposit</button>
      </form>
    `);
    document.getElementById('depForm').onsubmit = (e) => {
      e.preventDefault();
      Store.depositGoal(goalId, Store.toBaseUSD(document.getElementById('depAmount').value));
      closeModal();
      renderAll();
      showToast('Goal progress updated');
    };
  }

  function openTransferModal() {
    const accounts = Store.getState().accounts;
    const curr = Store.getCurrency();
    const opts = accounts.map((a) => `<option value="${a.id}">${escapeHtml(a.name)} (${Store.formatMoney(a.balance)})</option>`).join('');
    showModal(`
      <div class="flex items-center justify-between mb-4">
        <h2 class="text-lg font-extrabold text-ink-900">Transfer Between Accounts</h2>
        <button onclick="App.closeModal()" class="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer">✕</button>
      </div>
      <form id="transferForm" class="space-y-3.5">
        <div>
          <label class="block text-xs font-bold text-ink-600 mb-1">From</label>
          <select id="trFrom" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">${opts}</select>
        </div>
        <div>
          <label class="block text-xs font-bold text-ink-600 mb-1">To</label>
          <select id="trTo" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">${opts}</select>
        </div>
        <div>
          <label class="block text-xs font-bold text-ink-600 mb-1">Amount (${curr.code} · ${curr.symbol})</label>
          <input id="trAmount" type="number" min="0.01" step="0.01" required class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-bold" />
        </div>
        <button type="submit" class="w-full py-2.5 rounded-xl bg-ink-900 text-white text-sm font-bold cursor-pointer">Complete Transfer</button>
      </form>
    `);
    document.getElementById('transferForm').onsubmit = (e) => {
      e.preventDefault();
      const ok = Store.transferFunds(
        document.getElementById('trFrom').value,
        document.getElementById('trTo').value,
        Store.toBaseUSD(document.getElementById('trAmount').value)
      );
      if (!ok) {
        showToast('Select two different accounts and a valid amount');
        return;
      }
      closeModal();
      renderAll();
      showToast('Transfer completed');
    };
  }

  function buildColorSwatches(selectedTheme = 'lime') {
    const colors = [
      { id: 'lime', label: 'Lime', swatch: 'bg-[#84CC16]' },
      { id: 'dark', label: 'Dark', swatch: 'bg-[#0F172A]' },
      { id: 'slate', label: 'Silver', swatch: 'bg-[#CBD5E1]' },
      { id: 'blue', label: 'Blue', swatch: 'bg-[#2563EB]' },
      { id: 'purple', label: 'Purple', swatch: 'bg-[#7C3AED]' },
    ];
    return colors
      .map(
        (c) => `
        <button type="button" data-card-color="${c.id}" class="card-color-btn flex flex-col items-center gap-1 p-2 rounded-xl border-2 cursor-pointer transition-all ${
          selectedTheme === c.id ? 'border-ink-900 bg-slate-50' : 'border-transparent hover:bg-slate-50'
        }">
          <span class="w-7 h-7 rounded-full ${c.swatch} shadow-xs"></span>
          <span class="text-[10px] font-bold text-ink-700">${c.label}</span>
        </button>`
      )
      .join('');
  }

  function wireColorSwatches(hiddenInputId) {
    document.querySelectorAll('.card-color-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.getAttribute('data-card-color');
        document.getElementById(hiddenInputId).value = val;
        document.querySelectorAll('.card-color-btn').forEach((b) => {
          b.classList.toggle('border-ink-900', b === btn);
          b.classList.toggle('bg-slate-50', b === btn);
          b.classList.toggle('border-transparent', b !== btn);
        });
      });
    });
  }

  function openAccountModal() {
    const curr = Store.getCurrency();
    showModal(`
      <div class="flex items-center justify-between mb-4">
        <h2 class="text-lg font-extrabold text-ink-900">New Virtual Card</h2>
        <button onclick="App.closeModal()" class="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer">✕</button>
      </div>
      <form id="accForm" class="space-y-3.5">
        <div>
          <label class="block text-xs font-bold text-ink-600 mb-1">Card Name</label>
          <input id="accName" type="text" required placeholder="e.g., Daily Spending, Savings Card" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm" />
        </div>
        <div>
          <label class="block text-xs font-bold text-ink-600 mb-1">Starting Balance (${curr.code} · ${curr.symbol})</label>
          <input id="accBalance" type="number" step="0.01" value="0" required class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-bold" />
        </div>
        <div>
          <label class="block text-xs font-bold text-ink-600 mb-1.5">Card Color</label>
          <input type="hidden" id="accTheme" value="lime" />
          <div class="grid grid-cols-5 gap-1.5">${buildColorSwatches('lime')}</div>
        </div>
        <button type="submit" class="w-full py-2.5 rounded-xl bg-ink-900 text-white text-sm font-bold cursor-pointer">Create Virtual Card</button>
      </form>
    `);
    wireColorSwatches('accTheme');
    document.getElementById('accForm').onsubmit = (e) => {
      e.preventDefault();
      Store.addAccount(
        document.getElementById('accName').value.trim(),
        Store.toBaseUSD(document.getElementById('accBalance').value),
        'virtual',
        document.getElementById('accTheme').value
      );
      refreshAccountFilters();
      closeModal();
      renderAll();
      showToast('Virtual card created');
    };
  }

  function openEditAccountModal(accId) {
    const acc = Store.getState().accounts.find((a) => a.id === accId);
    if (!acc) return;
    const canDelete = Store.getState().accounts.length > 1;
    const curr = Store.getCurrency();
    const displayBalance = String(Store.fromBaseUSD(acc.balance));

    showModal(`
      <div class="flex items-center justify-between mb-4">
        <h2 class="text-lg font-extrabold text-ink-900">Edit Virtual Card</h2>
        <button onclick="App.closeModal()" class="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer">✕</button>
      </div>
      <form id="editAccForm" class="space-y-3.5">
        <div>
          <label class="block text-xs font-bold text-ink-600 mb-1">Card Name</label>
          <input id="editAccName" type="text" value="${escapeHtml(acc.name)}" required class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-semibold" />
        </div>
        <div>
          <label class="block text-xs font-bold text-ink-600 mb-1">Balance (${curr.code} · ${curr.symbol})</label>
          <input id="editAccBalance" type="number" step="0.01" value="${displayBalance}" required class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-base font-bold" />
        </div>
        <div>
          <label class="block text-xs font-bold text-ink-600 mb-1.5">Card Color</label>
          <input type="hidden" id="editAccTheme" value="${acc.theme || 'lime'}" />
          <div class="grid grid-cols-5 gap-1.5">${buildColorSwatches(acc.theme || 'lime')}</div>
        </div>
        <button type="submit" class="w-full py-2.5 rounded-xl bg-ink-900 text-white text-sm font-bold cursor-pointer">Save Changes</button>
        ${
          canDelete
            ? `<button type="button" id="deleteAccBtn" class="w-full py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold cursor-pointer">Delete Virtual Card</button>`
            : ''
        }
      </form>
    `);
    wireColorSwatches('editAccTheme');

    document.getElementById('editAccForm').onsubmit = (e) => {
      e.preventDefault();
      const rawBal = document.getElementById('editAccBalance').value;
      const balanceUSD = rawBal === displayBalance ? acc.balance : Store.toBaseUSD(rawBal);
      Store.updateAccount(acc.id, {
        name: document.getElementById('editAccName').value,
        balance: balanceUSD,
        theme: document.getElementById('editAccTheme').value,
      });
      refreshAccountFilters();
      closeModal();
      renderAll();
      showToast('Virtual card updated');
    };

    const delBtn = document.getElementById('deleteAccBtn');
    if (delBtn) {
      delBtn.onclick = () => {
        Store.deleteAccount(acc.id);
        refreshAccountFilters();
        closeModal();
        renderAll();
        showToast('Virtual card removed');
      };
    }
  }

  function openRecurringModal() {
    const curr = Store.getCurrency();
    const opts = Store.getState().accounts.map((a) => `<option value="${a.id}">${escapeHtml(a.name)}</option>`).join('');
    const catOpts = Store.CATEGORIES.filter((c) => c.type === 'expense')
      .map((c) => `<option value="${c.id}">${c.label}</option>`)
      .join('');

    showModal(`
      <div class="flex items-center justify-between mb-4">
        <h2 class="text-lg font-extrabold text-ink-900">Add Recurring Bill</h2>
        <button onclick="App.closeModal()" class="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer">✕</button>
      </div>
      <form id="recForm" class="space-y-3.5">
        <input id="recTitle" type="text" required placeholder="Bill Name (e.g., Internet, Rent)" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm" />
        <div class="grid grid-cols-2 gap-3">
          <input id="recAmount" type="number" step="0.01" min="0.01" required placeholder="Amount (${curr.symbol})" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-bold" />
          <input id="recDay" type="number" min="1" max="31" value="1" required placeholder="Due Day" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm" />
        </div>
        <select id="recCat" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">${catOpts}</select>
        <select id="recAcc" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">${opts}</select>
        <button type="submit" class="w-full py-2.5 rounded-xl bg-limebrand-500 text-white text-sm font-bold cursor-pointer">Save Recurring Bill</button>
      </form>
    `);
    document.getElementById('recForm').onsubmit = (e) => {
      e.preventDefault();
      Store.addRecurring(
        document.getElementById('recTitle').value.trim(),
        document.getElementById('recCat').value,
        Store.toBaseUSD(document.getElementById('recAmount').value),
        document.getElementById('recDay').value,
        document.getElementById('recAcc').value
      );
      closeModal();
      renderAll();
      showToast('Recurring bill saved');
    };
  }

  function updateNotificationDot() {
    const dot = document.getElementById('notifDot');
    if (!dot) return;
    const summary = Store.computeSummary(getActiveTransactions());
    const hasAlert = summary.limitRatio >= 0.8 || Store.getState().recurring.length > 0;
    dot.classList.toggle('hidden', !hasAlert);
  }

  function openNotificationsModal() {
    const summary = Store.computeSummary(getActiveTransactions());
    const recs = Store.getState().recurring;
    const alerts = [];

    if (summary.limitRatio >= 1) {
      alerts.push({ title: 'Monthly Limit Exceeded', desc: 'Your expenses have crossed 100% of your monthly limit.', color: 'bg-red-50 text-red-700' });
    } else if (summary.limitRatio >= 0.8) {
      alerts.push({ title: '80% Budget Warning', desc: 'You have used over 80% of your monthly spending limit.', color: 'bg-amber-50 text-amber-700' });
    }

    recs.forEach((r) => {
      alerts.push({
        title: `Upcoming Bill: ${r.title}`,
        desc: `Due day ${r.dueDay} · ${Store.formatMoney(r.amount)}`,
        color: 'bg-slate-50 text-ink-800',
      });
    });

    showModal(`
      <div class="flex items-center justify-between mb-4">
        <h2 class="text-lg font-extrabold text-ink-900">Reminders & Alerts</h2>
        <button onclick="App.closeModal()" class="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer">✕</button>
      </div>
      <div class="space-y-2.5">
        ${alerts
          .map(
            (a) => `
          <div class="p-3 rounded-xl ${a.color}">
            <p class="text-xs font-bold">${escapeHtml(a.title)}</p>
            <p class="text-[11px] opacity-85 mt-0.5">${escapeHtml(a.desc)}</p>
          </div>`
          )
          .join('')}
      </div>
    `);
  }

  /* ================= EXPORT & BACKUP ================= */
  function exportCSV() {
    const txs = getActiveTransactions();
    const curr = Store.getCurrency();
    const header = ['Date', 'Type', 'Title', 'Category', `Amount (${curr.code})`, 'Note'];
    const rows = txs.map((t) => [t.date, t.type, `"${t.title.replace(/"/g, '""')}"`, t.category, Store.fromBaseUSD(t.amount), `"${(t.note || '').replace(/"/g, '""')}"`]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    downloadFile('kiwi-money-manager-transactions.csv', csv, 'text/csv');
    showToast('Exported transactions to CSV');
  }

  function exportBackupJSON() {
    const data = JSON.stringify(Store.getState(), null, 2);
    downloadFile('kiwi-money-manager-backup.json', data, 'application/json');
    showToast('Backup JSON downloaded');
  }

  function handleRestoreJSON(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        Store.replaceState(parsed);
        renderAll();
        showToast('Backup restored successfully');
      } catch {
        showToast('Invalid JSON backup file');
      }
    };
    reader.readAsText(file);
  }

  function resetDemoData() {
    Store.resetDemo();
    renderAll();
    showToast('Demo data restored');
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function deleteTx(id) {
    Store.deleteTransaction(id);
    renderAll();
    showToast('Transaction removed');
  }

  function removeGoal(id) {
    Store.deleteGoal(id);
    renderAll();
    showToast('Goal removed');
  }

  function showToast(message) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = 'px-4 py-2.5 rounded-xl bg-ink-900 text-white text-xs font-semibold shadow-lg pointer-events-auto';
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 2600);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  document.addEventListener('DOMContentLoaded', init);

  return {
    switchView,
    openTransactionModal,
    openMonthlyLimitModal,
    openCategoryLimitModal,
    openGoalModal,
    openDepositModal,
    openTransferModal,
    openAccountModal,
    openEditAccountModal,
    openRecurringModal,
    logRecurringNow,
    deleteTx,
    removeGoal,
    exportCSV,
    exportBackupJSON,
    resetDemoData,
    openAuthModal,
    handleHeaderAuthClick,
    handleLogout,
    closeModal,
  };
})();

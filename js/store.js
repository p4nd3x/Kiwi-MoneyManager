/**
 * store.js — LocalStorage-persisted state & financial calculations
 * Inspired by ACRU Dashboard & Happy Money (com.happy.money_manager)
 */

const Store = (() => {
  const STORAGE_KEY_PREFIX = 'acru_happymoney_v1_';

  let currentUser = null;
  let syncStatus = { state: 'local', storage: 'localStorage', message: 'Guest · Local' };
  let syncTimer = null;
  let syncListeners = [];

  const CURRENCIES = {
    USD: { symbol: '$', code: 'USD', rate: 1 },
    EUR: { symbol: '€', code: 'EUR', rate: 0.92 },
    GBP: { symbol: '£', code: 'GBP', rate: 0.79 },
    EGP: { symbol: 'E£', code: 'EGP', rate: 49.5 },
    SAR: { symbol: '﷼', code: 'SAR', rate: 3.75 },
    AED: { symbol: 'د.إ', code: 'AED', rate: 3.67 },
  };

  const CATEGORIES = [
    { id: 'Housing', label: 'Housing', color: '#84CC16', type: 'expense', defaultLimit: 2400 },
    { id: 'Subscriptions', label: 'Subscriptions', color: '#FACC15', type: 'expense', defaultLimit: 450 },
    { id: 'Food', label: 'Food & Dining', color: '#38BDF8', type: 'expense', defaultLimit: 1100 },
    { id: 'Transportation', label: 'Transportation', color: '#FB923C', type: 'expense', defaultLimit: 600 },
    { id: 'Healthcare', label: 'Healthcare', color: '#A78BFA', type: 'expense', defaultLimit: 500 },
    { id: 'Investments', label: 'Investments', color: '#14171A', type: 'expense', defaultLimit: 1000 },
    { id: 'Others', label: 'Others', color: '#94A3B8', type: 'expense', defaultLimit: 450 },
    { id: 'Salary', label: 'Salary', color: '#65A30D', type: 'income', defaultLimit: 0 },
    { id: 'Freelance', label: 'Freelance & Consulting', color: '#10B981', type: 'income', defaultLimit: 0 },
    { id: 'Dividends', label: 'Dividends & Returns', color: '#0EA5E9', type: 'income', defaultLimit: 0 },
  ];

  function isoDaysAgo(days) {
    const d = new Date();
    d.setDate(d.getDate() - days);
    return d.toISOString().split('T')[0];
  }

  function createEmptyUserState() {
    return {
      currency: 'USD',
      monthlyLimit: 2000,
      categoryLimits: {
        Housing: 800,
        Subscriptions: 100,
        Food: 400,
        Transportation: 200,
        Healthcare: 150,
        Investments: 200,
        Others: 150,
      },
      accounts: [
        { id: 'acc-1', name: 'Main Virtual Card', last4: '0001', type: 'virtual', theme: 'lime', balance: 0 },
      ],
      transactions: [],
      goals: [],
      recurring: [],
    };
  }

  function createDefaultState() {
    return {
      currency: 'USD',
      monthlyLimit: 7500,
      categoryLimits: {
        Housing: 2400,
        Subscriptions: 450,
        Food: 1100,
        Transportation: 600,
        Healthcare: 500,
        Investments: 1000,
        Others: 450,
      },
      accounts: [
        { id: 'acc-1', name: 'Kiwi Main Card', last4: '4821', type: 'card', theme: 'lime', balance: 6850 },
        { id: 'acc-2', name: 'Vault Checking', last4: '9014', type: 'bank', theme: 'dark', balance: 4400 },
        { id: 'acc-3', name: 'Cash Wallet', last4: 'CASH', type: 'cash', theme: 'slate', balance: 1200 },
      ],
      transactions: [
        { id: 'tx-1', type: 'income', title: 'Monthly Tech Salary', category: 'Salary', amount: 8800, date: isoDaysAgo(2), accountId: 'acc-2', note: 'Direct deposit' },
        { id: 'tx-2', type: 'expense', title: 'Apartment Rent & HOA', category: 'Housing', amount: 2150, date: isoDaysAgo(3), accountId: 'acc-2', note: 'Monthly housing' },
        { id: 'tx-3', type: 'income', title: 'Consulting Services', category: 'Freelance', amount: 4200, date: isoDaysAgo(6), accountId: 'acc-1', note: 'UI/UX sprint invoice' },
        { id: 'tx-4', type: 'expense', title: 'Cloud & Media Subscriptions', category: 'Subscriptions', amount: 340, date: isoDaysAgo(7), accountId: 'acc-1', note: 'Figma, AWS, Spotify' },
        { id: 'tx-5', type: 'expense', title: 'Whole Foods & Dining', category: 'Food', amount: 890, date: isoDaysAgo(9), accountId: 'acc-1', note: 'Groceries + dinner' },
        { id: 'tx-6', type: 'expense', title: 'Index ETF Contribution', category: 'Investments', amount: 950, date: isoDaysAgo(12), accountId: 'acc-2', note: 'Auto-invest S&P 500' },
        { id: 'tx-7', type: 'income', title: 'Dividend Payout', category: 'Dividends', amount: 2000, date: isoDaysAgo(15), accountId: 'acc-2', note: 'Quarterly yield' },
        { id: 'tx-8', type: 'expense', title: 'Fuel & Transit Pass', category: 'Transportation', amount: 460, date: isoDaysAgo(16), accountId: 'acc-3', note: 'Commute & Uber' },
        { id: 'tx-9', type: 'expense', title: 'Dental & Pharmacy', category: 'Healthcare', amount: 380, date: isoDaysAgo(20), accountId: 'acc-1', note: 'Annual checkup' },
        { id: 'tx-10', type: 'expense', title: 'Home Office Gear', category: 'Others', amount: 530, date: isoDaysAgo(24), accountId: 'acc-1', note: 'Desk lamp & stand' },
      ],
      goals: [
        { id: 'goal-1', name: 'Emergency Reserve', current: 7500, target: 10000, icon: 'shield' },
        { id: 'goal-2', name: 'Japan Travel Fund', current: 2650, target: 5000, icon: 'plane' },
        { id: 'goal-3', name: 'New Car Downpayment', current: 4200, target: 15000, icon: 'car' },
      ],
      recurring: [
        { id: 'rec-1', title: 'Rent', category: 'Housing', amount: 2150, dueDay: 1, accountId: 'acc-2' },
        { id: 'rec-2', title: 'Cloud Pro', category: 'Subscriptions', amount: 49, dueDay: 15, accountId: 'acc-1' },
        { id: 'rec-3', title: 'Fiber Net', category: 'Subscriptions', amount: 75, dueDay: 18, accountId: 'acc-1' },
        { id: 'rec-4', title: 'Gym Club', category: 'Healthcare', amount: 65, dueDay: 22, accountId: 'acc-1' },
      ],
    };
  }

  function getStorageKey() {
    return `${STORAGE_KEY_PREFIX}${currentUser ? currentUser.id : 'guest'}`;
  }

  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(getStorageKey());
      if (!raw) return createEmptyUserState();
      const parsed = JSON.parse(raw);
      return { ...createEmptyUserState(), ...parsed };
    } catch {
      return createEmptyUserState();
    }
  }

  function getCurrentUser() {
    return currentUser;
  }

  function onSyncChange(cb) {
    if (typeof cb === 'function') syncListeners.push(cb);
  }

  function notifySync(status) {
    syncStatus = status;
    syncListeners.forEach((cb) => cb(syncStatus));
  }

  function getSyncStatus() {
    return syncStatus;
  }

  async function checkAuth() {
    if (typeof window === 'undefined' || window.location.protocol === 'file:') {
      currentUser = null;
      state = loadState();
      notifySync({ state: 'local', storage: 'localStorage', message: 'Guest · Local' });
      return null;
    }
    try {
      const res = await fetch('/api/auth/me', { credentials: 'same-origin', cache: 'no-store' });
      if (!res.ok) throw new Error('Auth check failed');
      const data = await res.json();
      currentUser = data.user || null;
      state = loadState();
      if (currentUser) {
        await syncFromBackend();
      } else {
        notifySync({ state: 'local', storage: 'localStorage', message: 'Guest · Sign In' });
      }
      return currentUser;
    } catch {
      currentUser = null;
      state = loadState();
      notifySync({ state: 'local', storage: 'localStorage', message: 'Guest · Local' });
      return null;
    }
  }

  async function register(name, email, password) {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ name, email, password }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || 'Registration failed');
    currentUser = data.user;
    // Fresh empty ledger for new user (no demo money or fake transactions)
    state = createEmptyUserState();
    localStorage.setItem(getStorageKey(), JSON.stringify(state));
    await pushToBackend();
    return currentUser;
  }

  async function login(email, password) {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || 'Login failed');
    currentUser = data.user;
    state = loadState();
    await syncFromBackend();
    return currentUser;
  }

  async function logout() {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
    } catch {
      // ignore network errors on logout
    }
    currentUser = null;
    state = loadState();
    notifySync({ state: 'local', storage: 'localStorage', message: 'Guest · Sign In' });
  }

  async function pushToBackend() {
    if (!currentUser || typeof window === 'undefined' || window.location.protocol === 'file:') {
      notifySync({ state: 'local', storage: 'localStorage', message: currentUser ? 'Offline · Local' : 'Guest · Sign In' });
      return;
    }
    try {
      notifySync({ ...syncStatus, state: 'syncing', message: 'Syncing…' });
      const res = await fetch('/api/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(state),
      });
      if (res.status === 401) {
        currentUser = null;
        notifySync({ state: 'local', storage: 'localStorage', message: 'Session Expired' });
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const label = data.storage === 'vercel-kv' ? 'Cloud · Vercel KV' : data.storage === 'local-file' ? 'Synced · Private' : 'Synced · Temp';
      notifySync({ state: 'synced', storage: data.storage, message: label });
    } catch {
      notifySync({ state: 'local', storage: 'localStorage', message: 'Offline · Local' });
    }
  }

  async function syncFromBackend() {
    if (!currentUser || typeof window === 'undefined' || window.location.protocol === 'file:') {
      return false;
    }
    try {
      notifySync({ state: 'syncing', storage: 'connecting', message: 'Loading…' });
      const res = await fetch('/api/state', { credentials: 'same-origin', cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data && data.state && Array.isArray(data.state.transactions)) {
        state = { ...createEmptyUserState(), ...data.state };
        localStorage.setItem(getStorageKey(), JSON.stringify(state));
        const label = data.storage === 'vercel-kv' ? 'Cloud · Vercel KV' : data.storage === 'local-file' ? 'Synced · Private' : 'Synced · Temp';
        notifySync({ state: 'synced', storage: data.storage, message: label });
        return true;
      }
      // First-time authenticated user on server: initialize empty state
      state = createEmptyUserState();
      localStorage.setItem(getStorageKey(), JSON.stringify(state));
      await pushToBackend();
      return true;
    } catch {
      notifySync({ state: 'local', storage: 'localStorage', message: 'Offline · Local' });
      return false;
    }
  }

  function saveState() {
    localStorage.setItem(getStorageKey(), JSON.stringify(state));
    clearTimeout(syncTimer);
    syncTimer = setTimeout(pushToBackend, 350);
  }

  function getState() {
    return state;
  }

  function getCurrency() {
    return CURRENCIES[state.currency] || CURRENCIES.USD;
  }

  function fromBaseUSD(amountInUSD) {
    const curr = getCurrency();
    const val = Number(amountInUSD || 0) * curr.rate;
    const rounded = Math.round(val * 100) / 100;
    return Object.is(rounded, -0) ? 0 : rounded;
  }

  function toBaseUSD(amountInActiveCurrency) {
    const curr = getCurrency();
    const num = parseFloat(amountInActiveCurrency);
    if (!Number.isFinite(num)) return 0;
    return num / (curr.rate || 1);
  }

  function formatMoney(amountInUSD, compact = false) {
    const curr = getCurrency();
    const rawConverted = Number(amountInUSD || 0) * curr.rate;
    const converted = Math.abs(rawConverted) < 0.005 ? 0 : Math.round(rawConverted * 100) / 100;
    const absVal = Math.abs(converted);
    const sign = converted < 0 ? '-' : '';
    if (compact && absVal >= 1000) {
      return `${sign}${curr.symbol}${(absVal / 1000).toFixed(1)}k`;
    }
    return `${sign}${curr.symbol}${absVal.toLocaleString('en-US', {
      minimumFractionDigits: absVal % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    })}`;
  }

  function getFilteredTransactions(period = '30d', customStart = '', customEnd = '', searchQuery = '') {
    const now = new Date();
    now.setHours(23, 59, 59, 999);

    return state.transactions
      .filter((tx) => {
        const txDate = new Date(tx.date + 'T12:00:00');
        if (period !== 'all') {
          if (period === 'custom') {
            if (customStart && txDate < new Date(customStart + 'T00:00:00')) return false;
            if (customEnd && txDate > new Date(customEnd + 'T23:59:59')) return false;
          } else {
            const days = parseInt(period.replace('d', ''), 10);
            const cutoff = new Date(now);
            cutoff.setDate(cutoff.getDate() - days);
            cutoff.setHours(0, 0, 0, 0);
            if (txDate < cutoff) return false;
          }
        }
        if (searchQuery) {
          const q = searchQuery.toLowerCase();
          const match =
            tx.title.toLowerCase().includes(q) ||
            tx.category.toLowerCase().includes(q) ||
            (tx.note || '').toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  }

  function computeSummary(filteredTxs) {
    let totalIncome = 0;
    let totalExpenses = 0;
    let incomeCount = 0;
    let expenseCount = 0;
    const categoryTotals = {};

    filteredTxs.forEach((tx) => {
      if (tx.type === 'income') {
        totalIncome += tx.amount;
        incomeCount++;
      } else {
        totalExpenses += tx.amount;
        expenseCount++;
        categoryTotals[tx.category] = (categoryTotals[tx.category] || 0) + tx.amount;
      }
    });

    const netProfit = totalIncome - totalExpenses;
    const totalAccountBalance = state.accounts.reduce((sum, a) => sum + a.balance, 0);
    const savingsRate = totalIncome > 0 ? Math.max(0, Math.round((netProfit / totalIncome) * 1000) / 10) : 0;

    const limitRatio = state.monthlyLimit > 0 ? totalExpenses / state.monthlyLimit : 0;
    let happyScore = Math.round(
      Math.min(100, Math.max(15, savingsRate * 0.65 + Math.max(0, 1 - limitRatio) * 55 + 15))
    );

    return {
      totalAccountBalance,
      totalIncome,
      totalExpenses,
      netProfit,
      incomeCount,
      expenseCount,
      savingsRate,
      categoryTotals,
      happyScore,
      limitRatio,
    };
  }

  function addTransaction(tx) {
    const newTx = {
      id: 'tx-' + Date.now(),
      ...tx,
      amount: parseFloat(tx.amount),
    };
    state.transactions.unshift(newTx);

    const acc = state.accounts.find((a) => a.id === newTx.accountId);
    if (acc) {
      acc.balance += newTx.type === 'income' ? newTx.amount : -newTx.amount;
    }
    saveState();
    return newTx;
  }

  function deleteTransaction(id) {
    const idx = state.transactions.findIndex((t) => t.id === id);
    if (idx === -1) return;
    const tx = state.transactions[idx];
    const acc = state.accounts.find((a) => a.id === tx.accountId);
    if (acc) {
      acc.balance -= tx.type === 'income' ? tx.amount : -tx.amount;
    }
    state.transactions.splice(idx, 1);
    saveState();
  }

  function transferFunds(fromId, toId, amount) {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0 || fromId === toId) return false;
    const fromAcc = state.accounts.find((a) => a.id === fromId);
    const toAcc = state.accounts.find((a) => a.id === toId);
    if (!fromAcc || !toAcc) return false;
    fromAcc.balance -= amt;
    toAcc.balance += amt;
    saveState();
    return true;
  }

  function addGoal(name, target, current = 0) {
    state.goals.push({
      id: 'goal-' + Date.now(),
      name,
      target: parseFloat(target),
      current: parseFloat(current) || 0,
      icon: 'target',
    });
    saveState();
  }

  function depositGoal(id, amount) {
    const goal = state.goals.find((g) => g.id === id);
    if (!goal) return;
    goal.current = Math.min(goal.target * 2, goal.current + parseFloat(amount));
    saveState();
  }

  function deleteGoal(id) {
    state.goals = state.goals.filter((g) => g.id !== id);
    saveState();
  }

  function addAccount(name, balance, type = 'virtual', theme = 'lime') {
    state.accounts.push({
      id: 'acc-' + Date.now(),
      name,
      balance: parseFloat(balance) || 0,
      type: 'virtual',
      theme,
      last4: String(Math.floor(1000 + Math.random() * 9000)),
    });
    saveState();
  }

  function updateAccount(id, updates) {
    const acc = state.accounts.find((a) => a.id === id);
    if (!acc) return false;
    if (updates.name !== undefined) acc.name = String(updates.name).trim() || acc.name;
    if (updates.balance !== undefined) acc.balance = parseFloat(updates.balance) || 0;
    if (updates.theme !== undefined) acc.theme = updates.theme;
    acc.type = 'virtual';
    saveState();
    return true;
  }

  function deleteAccount(id) {
    if (state.accounts.length <= 1) return false;
    state.accounts = state.accounts.filter((a) => a.id !== id);
    saveState();
    return true;
  }

  function addRecurring(title, category, amount, dueDay, accountId) {
    state.recurring.push({
      id: 'rec-' + Date.now(),
      title,
      category,
      amount: parseFloat(amount),
      dueDay: parseInt(dueDay, 10) || 1,
      accountId,
    });
    saveState();
  }

  function setCurrency(code) {
    if (CURRENCIES[code]) {
      state.currency = code;
      saveState();
    }
  }

  function setMonthlyLimit(limit) {
    const val = parseFloat(limit);
    if (val > 0) {
      state.monthlyLimit = val;
      saveState();
    }
  }

  function setCategoryLimit(catId, limit) {
    const val = parseFloat(limit);
    if (val >= 0) {
      state.categoryLimits[catId] = val;
      saveState();
    }
  }

  function replaceState(newState) {
    state = { ...createDefaultState(), ...newState };
    saveState();
  }

  function resetDemo() {
    state = createDefaultState();
    saveState();
  }

  return {
    CATEGORIES,
    CURRENCIES,
    getState,
    getCurrency,
    fromBaseUSD,
    toBaseUSD,
    formatMoney,
    getFilteredTransactions,
    computeSummary,
    addTransaction,
    deleteTransaction,
    transferFunds,
    addGoal,
    depositGoal,
    deleteGoal,
    addAccount,
    updateAccount,
    deleteAccount,
    addRecurring,
    setCurrency,
    setMonthlyLimit,
    setCategoryLimit,
    replaceState,
    resetDemo,
    getCurrentUser,
    getSyncStatus,
    onSyncChange,
    checkAuth,
    register,
    login,
    logout,
    syncFromBackend,
    pushToBackend,
  };
})();

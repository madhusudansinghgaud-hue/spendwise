import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { AVATAR_OPTIONS } from '../constants';
import toast from 'react-hot-toast';
import Icon from '../components/Icon';

const SUGGESTED_CATEGORIES = [
  { id: 'groceries', name: 'Groceries', icon: '🛒', color: '#10b981', is_essential: true, priority: 1, enabled: true },
  { id: 'food_dining', name: 'Food and Dining', icon: '🍔', color: '#ef4444', is_essential: false, priority: 6, enabled: true },
  { id: 'fuel_transport', name: 'Fuel and Transportation', icon: '🚗', color: '#3b82f6', is_essential: true, priority: 1, enabled: true },
  { id: 'rent_utilities', name: 'Rent and Utilities', icon: '🏠', color: '#6366f1', is_essential: true, priority: 1, enabled: false },
  { id: 'mobile_internet', name: 'Mobile and Internet', icon: '📱', color: '#06b6d4', is_essential: true, priority: 2, enabled: true },
  { id: 'personal_care', name: 'Personal Care', icon: '💈', color: '#8b5cf6', is_essential: false, priority: 6, enabled: true },
  { id: 'entertainment', name: 'Entertainment', icon: '🎮', color: '#ec4899', is_essential: false, priority: 6, enabled: false },
  { id: 'healthcare', name: 'Healthcare', icon: '💊', color: '#14b8a6', is_essential: true, priority: 1, enabled: false },
  { id: 'education', name: 'Education', icon: '📚', color: '#f59e0b', is_essential: true, priority: 1, enabled: false },
  { id: 'shopping', name: 'Shopping', icon: '🛍️', color: '#e11d48', is_essential: false, priority: 6, enabled: false },
  { id: 'emergency_buffer', name: 'Emergency Buffer', icon: '🛡️', color: '#10b981', is_essential: true, priority: 3, enabled: true },
  { id: 'investments', name: 'Investments', icon: '📈', color: '#6366f1', is_essential: false, priority: 4, enabled: true },
  { id: 'savings', name: 'Savings', icon: '💰', color: '#0ea5e9', is_essential: false, priority: 5, enabled: true },
  { id: 'other_expenses', name: 'Other Expenses', icon: '📦', color: '#64748b', is_essential: false, priority: 6, enabled: false },
];

const CUSTOM_EMOJIS = ['🏋️', '🐶', '🍿', '✈️', '🎵', '💻', '🎁', '⚡', '🚴‍♂️', '💇‍♂️', '🍼', '🌿', '☕'];

function computeClientAllocation(income, categories) {
  const available = Math.max(0, income);
  if (available <= 0) return { allocations: [], total: 0, reserve: 0 };

  const enabled = categories.filter((c) => c.enabled);
  if (enabled.length === 0) return { allocations: [], total: 0, reserve: available };

  const weights = {
    rent: 0.35, grocer: 0.25, fuel: 0.1, transport: 0.1, utilit: 0.08, mobile: 0.05,
    internet: 0.05, health: 0.08, educat: 0.1, personal: 0.07, dining: 0.08, food: 0.1,
    shopping: 0.06, entertain: 0.05, buffer: 0.1, emergency: 0.1, invest: 0.1, saving: 0.1,
  };

  const getWeight = (name) => {
    const lname = name.toLowerCase();
    for (const [k, w] of Object.entries(weights)) {
      if (lname.includes(k)) return w;
    }
    return 0.06;
  };

  const hasBuffer = enabled.some((c) => c.name.toLowerCase().includes('buffer') || c.name.toLowerCase().includes('emergency'));
  const hasInvest = enabled.some((c) => c.name.toLowerCase().includes('invest'));
  const hasSavings = enabled.some((c) => c.name.toLowerCase().includes('saving'));

  const regularCats = enabled.filter((c) => {
    const n = c.name.toLowerCase();
    return !n.includes('buffer') && !n.includes('emergency') && !n.includes('invest') && !n.includes('saving');
  });

  const reserveGoal = Math.round(available * 0.15);
  const goalPool = Math.round(available * 0.25);
  const spendingPool = Math.max(0, available - goalPool - reserveGoal);

  const totalCatWeight = regularCats.reduce((sum, c) => sum + getWeight(c.name), 0) || 1.0;

  const result = [];
  let allocatedSum = 0;

  for (const c of regularCats) {
    const ratio = getWeight(c.name) / totalCatWeight;
    const amount = Math.max(50, Math.round(spendingPool * ratio));
    result.push({ ...c, monthly_allocation: amount, daily_limit: Math.round((amount / 30) * 10) / 10 });
    allocatedSum += amount;
  }

  const activeGoalsCount = (hasBuffer ? 1 : 0) + (hasInvest ? 1 : 0) + (hasSavings ? 1 : 0);
  const perGoal = activeGoalsCount > 0 ? Math.round(goalPool / activeGoalsCount) : 0;

  for (const c of enabled) {
    const n = c.name.toLowerCase();
    if (n.includes('buffer') || n.includes('emergency') || n.includes('invest') || n.includes('saving')) {
      const amount = Math.max(100, perGoal);
      result.push({ ...c, monthly_allocation: amount, daily_limit: Math.round((amount / 30) * 10) / 10 });
      allocatedSum += amount;
    }
  }

  if (allocatedSum > available) {
    const scale = available / allocatedSum;
    for (const item of result) {
      item.monthly_allocation = Math.round(item.monthly_allocation * scale);
      item.daily_limit = Math.round((item.monthly_allocation / 30) * 10) / 10;
    }
    allocatedSum = result.reduce((s, i) => s + i.monthly_allocation, 0);
  }

  return { allocations: result, total: allocatedSum, reserve: Math.max(0, available - allocatedSum) };
}

export default function AuthOnboarding() {
  const { onboardUser, loginUser, theme, toggleTheme } = useAuth();

  const [activeTab, setActiveTab] = useState('new');
  const [step, setStep] = useState(1);

  const [monthlyIncome, setMonthlyIncome] = useState(10000);
  const [otherIncome, setOtherIncome] = useState(0);
  const [existingObligations, setExistingObligations] = useState(0);
  const [displayName, setDisplayName] = useState('');
  const [avatar, setAvatar] = useState('👨‍💻');
  const [username, setUsername] = useState('');

  const [categories, setCategories] = useState(SUGGESTED_CATEGORIES);
  const [editingCatId, setEditingCatId] = useState(null);
  const [editingName, setEditingName] = useState('');

  const [showAddCustom, setShowAddCustom] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customIcon, setCustomIcon] = useState('🏋️');
  const [customEssential, setCustomEssential] = useState(true);

  const [generatedBudget, setGeneratedBudget] = useState({ allocations: [], total: 0, reserve: 0 });
  const [submitting, setSubmitting] = useState(false);

  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    const effectiveIncome = Math.max(0, (parseFloat(monthlyIncome) || 0) + (parseFloat(otherIncome) || 0) - (parseFloat(existingObligations) || 0));
    setGeneratedBudget(computeClientAllocation(effectiveIncome, categories));
  }, [monthlyIncome, otherIncome, existingObligations, categories]);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!loginUsername.trim() || !loginPassword) {
      toast.error('Enter your username and password');
      return;
    }
    setLoginBusy(true);
    try {
      await loginUser(loginUsername, loginPassword);
    } finally {
      setLoginBusy(false);
    }
  };

  const handleProceedToStep2 = (e) => {
    e.preventDefault();
    if (!displayName.trim()) {
      toast.error('Enter your name');
      return;
    }
    const num = parseFloat(monthlyIncome);
    if (isNaN(num) || num <= 0) {
      toast.error('Enter a valid monthly income');
      return;
    }
    if (password.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    if (password !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    const cleanUsername = (username.trim() || displayName.trim().toLowerCase().replace(/\s+/g, '_'))
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '');
    if (cleanUsername.length < 3) {
      toast.error('Username must be at least 3 characters (letters, numbers, underscores)');
      return;
    }
    setUsername(cleanUsername);
    setStep(2);
  };

  const handleToggleCategory = (id) => {
    setCategories(categories.map((c) => (c.id === id ? { ...c, enabled: !c.enabled } : c)));
  };

  const handleTogglePriority = (id) => {
    setCategories(categories.map((c) => {
      if (c.id === id) {
        const nextEssential = !c.is_essential;
        return { ...c, is_essential: nextEssential, priority: nextEssential ? 1 : 6 };
      }
      return c;
    }));
  };

  const handleRemoveCategory = (id) => {
    setCategories(categories.filter((c) => c.id !== id));
    toast.success('Category removed');
  };

  const handleStartRename = (cat) => {
    setEditingCatId(cat.id);
    setEditingName(cat.name);
  };

  const handleSaveRename = (id) => {
    if (!editingName.trim()) {
      toast.error('Name cannot be empty');
      return;
    }
    setCategories(categories.map((c) => (c.id === id ? { ...c, name: editingName.trim() } : c)));
    setEditingCatId(null);
    toast.success('Category renamed');
  };

  const handleAddCustomCategory = (e) => {
    e.preventDefault();
    if (!customName.trim()) {
      toast.error('Enter a category name');
      return;
    }
    setCategories([...categories, {
      id: `custom_${Date.now()}`,
      name: customName.trim(),
      icon: customIcon,
      color: '#0f766e',
      is_essential: customEssential,
      priority: customEssential ? 1 : 6,
      enabled: true,
    }]);
    setCustomName('');
    setShowAddCustom(false);
    toast.success(`Added "${customName.trim()}"`);
  };

  const handleProceedToStep3 = () => {
    if (categories.filter((c) => c.enabled).length === 0) {
      toast.error('Select at least one category');
      return;
    }
    setStep(3);
  };

  const handleFinalLaunch = async () => {
    const selectedCategories = categories.filter((c) => c.enabled).map((c) => {
      const matched = generatedBudget.allocations.find((a) => a.id === c.id);
      const alloc = matched ? matched.monthly_allocation : 0;
      return {
        name: c.name,
        icon: c.icon,
        color: c.color,
        daily_limit: Math.round((alloc / 30) * 10) / 10,
        monthly_limit: alloc,
        is_essential: c.is_essential,
        priority: c.priority || (c.is_essential ? 1 : 6),
        allocation_mode: 'auto',
      };
    });

    setSubmitting(true);
    try {
      await onboardUser({
        username,
        password,
        display_name: displayName,
        avatar,
        role_title: 'Smart budgeter',
        theme,
        monthly_income: parseFloat(monthlyIncome) || 10000,
        other_income: parseFloat(otherIncome) || 0,
        existing_obligations: parseFloat(existingObligations) || 0,
        categories: selectedCategories,
        allocation_mode: 'auto',
      });
      toast.success('Welcome to SpendWise. Your budget is active.');
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.detail || 'Setup failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const steps = [
    { n: 1, label: 'Income' },
    { n: 2, label: 'Categories' },
    { n: 3, label: 'Review' },
  ];

  return (
    <div className="onboard-shell">
      <header className="onboard-top">
        <div className="onboard-brand">
          <span className="brand-mark">SW</span>
          <div>
            <h1>SpendWise</h1>
            <p>Income-aware budget console</p>
          </div>
        </div>
        <button type="button" className="btn-secondary" onClick={toggleTheme}>
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={15} />
          <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
        </button>
      </header>

      <main className="onboard-card">
        <div className="console-tabs">
          <button
            type="button"
            className={activeTab === 'new' ? 'is-active' : ''}
            onClick={() => setActiveTab('new')}
          >
            New workspace
          </button>
          <button
            type="button"
            className={activeTab === 'login' ? 'is-active' : ''}
            onClick={() => setActiveTab('login')}
          >
            Log in
          </button>
        </div>

        {activeTab === 'login' ? (
          <section>
            <h2 className="onboard-title">Log in</h2>
            <p className="onboard-sub">Enter your username and password to open your workspace.</p>

            <form onSubmit={handleLogin}>
              <div className="form-group">
                <label className="form-label">Username</label>
                <input
                  type="text"
                  className="form-input"
                  autoComplete="username"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Password</label>
                <input
                  type="password"
                  className="form-input"
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  required
                />
              </div>

              <div className="onboard-actions">
                <button type="submit" className="btn-pill-coral" disabled={loginBusy}>
                  {loginBusy ? 'Logging in…' : 'Log in'}
                </button>
              </div>
            </form>
          </section>
        ) : (
          <section>
            <div className="step-rail">
              {steps.map((item, i) => (
                <React.Fragment key={item.n}>
                  <div className={`step-node ${step >= item.n ? 'is-done' : ''} ${step === item.n ? 'is-current' : ''}`}>
                    <span className="step-index">{item.n}</span>
                    <span className="step-label">{item.label}</span>
                  </div>
                  {i < steps.length - 1 && <span className={`step-line ${step > item.n ? 'is-done' : ''}`} />}
                </React.Fragment>
              ))}
            </div>

            {step === 1 && (
              <form onSubmit={handleProceedToStep2}>
                <h2 className="onboard-title">Monthly income after deductions</h2>
                <p className="onboard-sub">
                  This is the single source of truth. Every allocation is checked against it.
                </p>

                <div className="inline-form onboard-profile-row">
                  <div className="form-group">
                    <label className="form-label">Avatar</label>
                    <select className="form-input avatar-select" value={avatar} onChange={(e) => setAvatar(e.target.value)}>
                      {AVATAR_OPTIONS.map((a) => <option key={a} value={a}>{a}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Name or nickname</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Priya"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                    />
                  </div>
                </div>

                <div className="inline-form onboard-split">
                  <div className="form-group">
                    <label className="form-label">Username <span className="optional">optional</span></label>
                    <input
                      type="text"
                      className="form-input"
                      autoComplete="username"
                      placeholder="auto from your name"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Password</label>
                    <input
                      type="password"
                      className="form-input"
                      autoComplete="new-password"
                      minLength={8}
                      placeholder="At least 8 characters"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Confirm password</label>
                  <input
                    type="password"
                    className="form-input"
                    autoComplete="new-password"
                    minLength={8}
                    placeholder="Repeat your password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>

                <div className="console-field">
                  <label className="form-label">Monthly salary / income (₹)</label>
                  <div className="currency-input">
                    <span>₹</span>
                    <input
                      type="number"
                      step="100"
                      min="100"
                      className="form-input"
                      placeholder="e.g. 50000"
                      required
                      value={monthlyIncome}
                      onChange={(e) => setMonthlyIncome(e.target.value)}
                    />
                  </div>
                  <div className="quick-values">
                    {[10000, 25000, 50000, 75000, 100000].map((val) => (
                      <button
                        type="button"
                        key={val}
                        className={parseFloat(monthlyIncome) === val ? 'is-active' : ''}
                        onClick={() => setMonthlyIncome(val)}
                      >
                        ₹{val.toLocaleString('en-IN')}
                      </button>
                    ))}
                  </div>
                  <p className="console-hint">You can change this later in settings.</p>
                </div>

                <div className="inline-form onboard-split">
                  <div className="form-group">
                    <label className="form-label">Other monthly income <span className="optional">optional</span></label>
                    <input
                      type="number"
                      min="0"
                      className="form-input"
                      placeholder="0"
                      value={otherIncome}
                      onChange={(e) => setOtherIncome(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Fixed obligations / EMI <span className="optional">optional</span></label>
                    <input
                      type="number"
                      min="0"
                      className="form-input"
                      placeholder="0"
                      value={existingObligations}
                      onChange={(e) => setExistingObligations(e.target.value)}
                    />
                  </div>
                </div>

                <div className="onboard-actions">
                  <button type="submit" className="btn-pill-coral">
                    Continue to categories <Icon name="arrowRight" size={14} />
                  </button>
                </div>
              </form>
            )}

            {step === 2 && (
              <div>
                <h2 className="onboard-title">Select expense categories</h2>
                <p className="onboard-sub">
                  Toggle what you want to track. Rename, add custom categories, or change priority.
                </p>

                <div className="category-toolbar">
                  <div className="category-toolbar-actions">
                    <button type="button" className="btn-chip" onClick={() => setCategories(categories.map((c) => ({ ...c, enabled: true })))}>
                      Select all
                    </button>
                    <button type="button" className="btn-chip" onClick={() => setCategories(categories.map((c) => ({ ...c, enabled: c.is_essential })))}>
                      Essentials only
                    </button>
                  </div>
                  <button type="button" className="btn-chip btn-chip-accent" onClick={() => setShowAddCustom(true)}>
                    <Icon name="plus" size={12} /> Custom category
                  </button>
                </div>

                {showAddCustom && (
                  <div className="custom-category-panel">
                    <h4>Add custom category</h4>
                    <div className="custom-category-row">
                      <input
                        type="text"
                        placeholder="Category name (e.g. Gym, Books)"
                        className="form-input"
                        value={customName}
                        onChange={(e) => setCustomName(e.target.value)}
                      />
                      <select className="form-input icon-select" value={customIcon} onChange={(e) => setCustomIcon(e.target.value)}>
                        {CUSTOM_EMOJIS.map((em) => <option key={em} value={em}>{em}</option>)}
                      </select>
                      <button
                        type="button"
                        className="btn-chip"
                        onClick={() => setCustomEssential(!customEssential)}
                      >
                        {customEssential ? 'Essential' : 'Discretionary'}
                      </button>
                    </div>
                    <div className="custom-category-actions">
                      <button type="button" className="btn-link-action" onClick={() => setShowAddCustom(false)}>Cancel</button>
                      <button type="button" className="btn-pill-coral" onClick={handleAddCustomCategory}>Save category</button>
                    </div>
                  </div>
                )}

                <div className="category-select-grid">
                  {categories.map((c) => (
                    <div key={c.id} className={`category-select-card ${c.enabled ? 'is-enabled' : ''}`}>
                      <div className="category-select-top">
                        <span className="category-select-name">
                          <span className="category-emoji">{c.icon}</span>
                          {editingCatId === c.id ? (
                            <input
                              type="text"
                              value={editingName}
                              onChange={(e) => setEditingName(e.target.value)}
                              onBlur={() => handleSaveRename(c.id)}
                              onKeyDown={(e) => e.key === 'Enter' && handleSaveRename(c.id)}
                              autoFocus
                              className="inline-edit-input"
                            />
                          ) : (
                            <strong>{c.name}</strong>
                          )}
                        </span>
                        <input
                          type="checkbox"
                          checked={c.enabled}
                          onChange={() => handleToggleCategory(c.id)}
                          className="console-checkbox"
                          aria-label={`Track ${c.name}`}
                        />
                      </div>
                      <div className="category-select-bottom">
                        <button
                          type="button"
                          className={`priority-pill ${c.is_essential ? 'is-essential' : ''}`}
                          onClick={() => handleTogglePriority(c.id)}
                        >
                          {c.is_essential ? 'Essential' : 'Discretionary'}
                        </button>
                        <div className="category-select-tools">
                          <button type="button" onClick={() => handleStartRename(c)} className="icon-text-btn">Rename</button>
                          <button type="button" onClick={() => handleRemoveCategory(c.id)} className="icon-text-btn is-danger">Remove</button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="onboard-actions split">
                  <button type="button" className="btn-secondary" onClick={() => setStep(1)}>Back</button>
                  <button type="button" className="btn-pill-coral" onClick={handleProceedToStep3}>
                    Generate budget <Icon name="arrowRight" size={14} />
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div>
                <h2 className="onboard-title">Generated monthly budget</h2>
                <p className="onboard-sub">
                  A starting plan for ₹{parseFloat(monthlyIncome).toLocaleString('en-IN')}. Adjust it any time.
                </p>

                <div className="summary-strip">
                  <div>
                    <span>Available income</span>
                    <strong>₹{parseFloat(monthlyIncome).toLocaleString('en-IN')}</strong>
                  </div>
                  <div>
                    <span>Planned allocations</span>
                    <strong>₹{generatedBudget.total.toLocaleString('en-IN')}</strong>
                  </div>
                  <div>
                    <span>Unallocated reserve</span>
                    <strong>₹{generatedBudget.reserve.toLocaleString('en-IN')}</strong>
                  </div>
                </div>

                <div className="onboard-table-wrap">
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>Category</th>
                        <th>Priority</th>
                        <th className="align-right">Daily</th>
                        <th className="align-right">Monthly</th>
                      </tr>
                    </thead>
                    <tbody>
                      {generatedBudget.allocations.map((a, idx) => (
                        <tr key={a.id || idx}>
                          <td className="console-strong"><span className="category-emoji">{a.icon}</span> {a.name}</td>
                          <td>
                            <span className={`priority-pill ${a.is_essential ? 'is-essential' : ''}`}>
                              {a.is_essential ? 'Essential' : 'Discretionary'}
                            </span>
                          </td>
                          <td className="align-right table-amount">₹{a.daily_limit}</td>
                          <td className="align-right table-amount">₹{a.monthly_allocation.toLocaleString('en-IN')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="onboard-actions split">
                  <button type="button" className="btn-secondary" onClick={() => setStep(2)}>Back</button>
                  <button type="button" className="btn-pill-coral" disabled={submitting} onClick={handleFinalLaunch}>
                    {submitting ? 'Setting up…' : 'Launch workspace'}
                  </button>
                </div>
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="onboard-foot">
        <span>SpendWise v2.0</span>
        <span>Local-first budget ledger</span>
      </footer>
    </div>
  );
}

import { useState, useEffect } from 'react';
import { dashboardApi } from '../api';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell, CartesianGrid } from 'recharts';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import Icon from '../components/Icon';

function money(value) {
  return `₹${Math.abs(value || 0).toLocaleString('en-IN')}`;
}

export default function Dashboard() {
  const { user, theme, toggleTheme, setShowProfileModal } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showNotifications, setShowNotifications] = useState(false);

  const currentDate = new Date();
  const monthName = currentDate.toLocaleString('default', { month: 'long' });
  const yearNum = currentDate.getFullYear();

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const res = await dashboardApi.getSummary();
      setData(res.data);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    const timer = setInterval(fetchDashboardData, 60000);
    return () => clearInterval(timer);
  }, []);

  if (loading || !data) {
    return (
      <div className="loading-container">
        <div className="spinner"></div>
        <p>Loading dashboard…</p>
      </div>
    );
  }

  const income = data.monthly_income || 0;
  const expenses = data.monthly_expenses || 0;
  const investments = data.monthly_investments || 0;
  const remaining = data.remaining_amount !== undefined ? data.remaining_amount : income - expenses - investments;
  const totalSavings = data.total_savings || 0;

  const spentPct = income > 0 ? Math.min(100, (expenses / income) * 100) : 0;
  const investedPct = income > 0 ? Math.min(100 - spentPct, (investments / income) * 100) : 0;
  const remainingPct = Math.max(0, 100 - spentPct - investedPct);

  const trendData = (data.trend || []).map((t) => ({ label: t.date, spend: t.amount }));
  const overBudgetCats = (data.category_summary || []).filter((c) => c.exceeded);

  const metrics = [
    { label: 'Income', value: income, note: 'received this month', tone: 'pos' },
    { label: 'Expenses', value: expenses, note: income > 0 ? `${Math.round((expenses / income) * 100)}% of income` : 'total spending', tone: 'neg' },
    { label: 'Invested', value: investments, note: 'SIP, stocks and wealth', tone: 'neutral' },
    { label: 'Savings', value: totalSavings, note: 'lifetime accumulated', tone: 'neutral' },
  ];

  return (
    <div className="dashboard-page">
      <header className="dash-top-header">
        <div>
          <span className="eyebrow">Overview · {monthName} {yearNum}</span>
          <h1 className="dash-page-title">Financial console</h1>
        </div>

        <div className="dash-header-actions">
          <button
            type="button"
            className="dash-theme-btn"
            onClick={toggleTheme}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} />
          </button>

          <div className="dash-date-badge">
            {monthName.slice(0, 3).toUpperCase()} {yearNum}
          </div>

          <button
            type="button"
            className="dash-profile-chip-btn"
            onClick={() => setShowProfileModal(true)}
            title="Edit profile"
          >
            <span className="chip-avatar">{(user?.display_name || 'SW').slice(0, 2).toUpperCase()}</span>
            <span className="chip-name">{user?.display_name || 'Profile'}</span>
          </button>

          <button
            type="button"
            className="dash-bell-btn"
            onClick={() => setShowNotifications(!showNotifications)}
            title="Budget alerts"
          >
            <Icon name="bell" size={16} />
            {overBudgetCats.length > 0 && <span className="bell-red-badge">{overBudgetCats.length}</span>}
          </button>
        </div>
      </header>

      {showNotifications && (
        <div className="notifications-popover">
          <div className="popover-header">
            <span>Budget alerts · {overBudgetCats.length}</span>
            <button type="button" onClick={() => setShowNotifications(false)} aria-label="Close">✕</button>
          </div>
          {overBudgetCats.length > 0 ? (
            overBudgetCats.map((cat, i) => (
              <div key={i} className="popover-item alert">
                <div>
                  <strong>{cat.name} over budget</strong>
                  <p>
                    {money(cat.monthly_spent)} spent of {money(cat.monthly_limit)} · {money(cat.excess)} over
                  </p>
                </div>
              </div>
            ))
          ) : (
            <div className="popover-item clean">
              <p>All categories are within their monthly budgets.</p>
            </div>
          )}
        </div>
      )}

      <section className="console-readout">
        <div className="console-readout-main">
          <span className="console-label">Unallocated · {monthName}</span>
          <div className={`console-figure ${remaining < 0 ? 'is-negative' : ''}`}>
            {remaining < 0 ? '−' : ''}{money(remaining)}
          </div>
          <p className="console-note">
            {remaining >= 0
              ? 'Available after expenses and investments this month.'
              : 'Monthly deficit — spending has passed income.'}
          </p>
          <div className="console-allocation">
            <div className="console-allocation-track">
              <div style={{ width: `${spentPct}%`, background: 'var(--danger)' }} title={`Expenses ${spentPct.toFixed(0)}%`} />
              <div style={{ width: `${investedPct}%`, background: 'var(--text-muted)' }} title={`Invested ${investedPct.toFixed(0)}%`} />
              <div style={{ width: `${remainingPct}%`, background: 'var(--accent-solid)' }} title={`Unallocated ${remainingPct.toFixed(0)}%`} />
            </div>
            <div className="console-allocation-legend">
              <span><i style={{ background: 'var(--danger)' }} />Spent {spentPct.toFixed(0)}%</span>
              <span><i style={{ background: 'var(--text-muted)' }} />Invested {investedPct.toFixed(0)}%</span>
              <span><i style={{ background: 'var(--accent-solid)' }} />Unallocated {remainingPct.toFixed(0)}%</span>
            </div>
          </div>
        </div>

        <div className="console-readout-side">
          {metrics.map((metric) => (
            <div className="console-metric" key={metric.label}>
              <span className="console-metric-label">{metric.label}</span>
              <span className={`console-metric-value ${metric.tone === 'neg' ? 'is-negative' : ''}`}>{money(metric.value)}</span>
              <span className="console-metric-note">{metric.note}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="console-actions">
        <Link to="/transactions" className="btn-pill-coral">
          <Icon name="plus" size={14} /> Add expense
        </Link>
        <Link to="/transactions" className="btn-pill-navy">Log income</Link>
        <Link to="/transactions" className="btn-pill-navy">Add investment</Link>
        <span className="console-actions-spacer" />
        <Link to="/budget" className="console-text-link">Budgets <Icon name="arrowRight" size={13} /></Link>
        <Link to="/analysis" className="console-text-link">Analysis <Icon name="arrowRight" size={13} /></Link>
      </div>

      <div className="console-grid">
        <section className="card-soft console-card console-chart-card">
          <div className="console-card-head">
            <div>
              <h2 className="section-title">Seven-day spend</h2>
              <p className="section-subtitle">Daily expenses, last week</p>
            </div>
            <Link to="/transactions" className="console-text-link">All <Icon name="arrowRight" size={13} /></Link>
          </div>
          <div className="console-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendData} margin={{ top: 8, right: 4, left: -12, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--hairline)" />
                <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={10} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--text-muted)" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(v) => `₹${v}`} />
                <Tooltip
                  cursor={{ fill: 'var(--table-row-hover)' }}
                  formatter={(val) => [`₹${Number(val).toLocaleString('en-IN')}`, 'Spent']}
                />
                <Bar dataKey="spend" radius={[3, 3, 0, 0]} maxBarSize={28}>
                  {trendData.map((_, idx) => (
                    <Cell key={idx} fill={idx === trendData.length - 1 ? 'var(--accent-solid)' : 'var(--text-muted)'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card-soft console-card">
          <div className="console-card-head">
            <div>
              <h2 className="section-title">Budget health</h2>
              <p className="section-subtitle">Monthly spend against limits</p>
            </div>
            <Link to="/budget" className="console-text-link">Adjust <Icon name="arrowRight" size={13} /></Link>
          </div>

          <div className="console-budget-list">
            {(data.category_summary || []).filter((c) => c.monthly_limit > 0).slice(0, 6).map((cat) => {
              const spent = cat.monthly_spent || 0;
              const limit = cat.monthly_limit || 0;
              const pct = limit > 0 ? (spent / limit) * 100 : 0;
              const exc = limit > 0 && spent > limit;
              return (
                <div className="console-budget-row" key={cat.id}>
                  <div className="console-budget-line">
                    <span className="console-budget-name">{cat.name}</span>
                    <span className={`console-budget-value ${exc ? 'is-negative' : ''}`}>
                      {money(spent)} <span>/ {money(limit)}</span>
                    </span>
                  </div>
                  <div className="console-budget-track">
                    <div
                      className={exc ? 'is-negative' : pct >= 80 ? 'is-warning' : ''}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
            {(data.category_summary || []).filter((c) => c.monthly_limit > 0).length === 0 && (
              <p className="console-empty">
                No budgets set. <Link to="/budget">Set up budgets</Link>
              </p>
            )}
          </div>
        </section>
      </div>

      <section className="card-soft console-card console-table-card">
        <div className="console-card-head">
          <div>
            <h2 className="section-title">Recent activity</h2>
            <p className="section-subtitle">Latest expenses recorded</p>
          </div>
          <Link to="/transactions" className="console-text-link">View all <Icon name="arrowRight" size={13} /></Link>
        </div>
        <div className="table-responsive">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Category</th>
                <th>Date</th>
                <th className="align-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {(!data.recent_transactions || data.recent_transactions.length === 0) ? (
                <tr>
                  <td colSpan="4" className="console-empty-cell">
                    No transactions yet. <Link to="/transactions">Add your first expense</Link>
                  </td>
                </tr>
              ) : (
                data.recent_transactions.slice(0, 6).map((tx) => (
                  <tr key={tx.id}>
                    <td className="console-strong">{tx.title}</td>
                    <td>{tx.category}</td>
                    <td className="console-muted">
                      {new Date(tx.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                    </td>
                    <td className="table-amount coral align-right">−{money(tx.amount)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

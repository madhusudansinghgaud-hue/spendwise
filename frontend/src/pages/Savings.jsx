import { useState, useEffect } from 'react';
import { savingsApi, analysisApi } from '../api';
import toast from 'react-hot-toast';

const fmt = (n) => (n || 0).toLocaleString('en-IN');

function formatMonthLabel(str) {
  try {
    const [y, m] = str.split('-');
    return new Date(parseInt(y), parseInt(m) - 1, 1).toLocaleString('default', { month: 'long', year: 'numeric' });
  } catch {
    return str;
  }
}

export default function Savings() {
  const [summary, setSummary]           = useState(null);
  const [history, setHistory]           = useState(null);
  const [availableMonths, setAvailableMonths] = useState([]);
  const [loading, setLoading]           = useState(true);
  const [settling, setSettling]         = useState(false);

  const today = new Date();
  const currentMonthStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);

  // Manual deposit modal
  const [showDepositModal, setShowDepositModal] = useState(false);
  const [depositAmount, setDepositAmount]       = useState('');
  const [depositTitle, setDepositTitle]         = useState('Emergency Fund Deposit');
  const [depositSource, setDepositSource]       = useState('manual_deposit');

  const fetchMonths = async () => {
    try {
      const res = await analysisApi.getMonths();
      if (res.data?.length) setAvailableMonths(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchSavingsData = async (month) => {
    try {
      setLoading(true);
      const [sumRes, histRes] = await Promise.all([
        savingsApi.getSummary(month),
        savingsApi.getHistory()
      ]);
      setSummary(sumRes.data);
      setHistory(histRes.data);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load savings data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchMonths(); }, []);
  useEffect(() => { fetchSavingsData(selectedMonth); }, [selectedMonth]);

  // Settle leftover money into savings
  const handleSettleMonth = async () => {
    try {
      setSettling(true);
      const res = await savingsApi.settleMonth({
        month_year: selectedMonth,
        notes: `Month-end leftover settlement for ${selectedMonth}`
      });
      if (res.data.status === 'already_settled') {
        toast(res.data.message);
      } else {
        toast.success(res.data.message);
      }
      fetchSavingsData(selectedMonth);
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.detail || 'Failed to settle month into savings');
    } finally {
      setSettling(false);
    }
  };

  // Add manual deposit
  const handleDeposit = async (e) => {
    e.preventDefault();
    const amt = parseFloat(depositAmount);
    if (!amt || amt <= 0) { toast.error('Please enter a valid deposit amount'); return; }
    try {
      await savingsApi.deposit({ amount: amt, title: depositTitle, source: depositSource });
      toast.success(`Deposited ₹${amt.toLocaleString('en-IN')} to savings`);
      setShowDepositModal(false);
      setDepositAmount('');
      setDepositTitle('Emergency Fund Deposit');
      fetchSavingsData(selectedMonth);
    } catch (err) {
      console.error(err);
      toast.error('Failed to process savings deposit');
    }
  };

  const fin               = summary?.month_financials || { income: 0, expenses: 0, investments: 0, remaining: 0, positive_leftover: 0 };
  const totalLifetime     = summary?.total_savings || 0;
  const autoSavedTotal    = summary?.auto_saved_total || 0;
  const manualSavedTotal  = summary?.manual_savings_total || 0;
  const isSettled         = summary?.is_settled || false;

  const sourceLabel = (src) => ({
    auto_leftover: 'Auto leftover',
    manual_deposit: 'Manual deposit',
    emergency_buffer: 'Emergency reserve',
    goal_allocation: 'Goal allocation',
  }[src] || src);

  return (
    <div className="page-container">

      {/* ── Page Header ── */}
      <div className="page-header-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <span className="eyebrow">Savings</span>
          <h1 className="page-title" style={{ margin: '4px 0 6px' }}>Savings vault</h1>
          <p className="page-subtitle">
            Move month-end leftover into savings and track accumulated wealth.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div className="dash-date-badge" style={{ padding: '0 8px', gap: '6px' }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '10px', color: 'var(--text-muted)' }}>Period</span>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              style={{ background: 'transparent', border: 'none', color: 'var(--text-body)', fontFamily: 'var(--font-mono)', fontSize: '11px', cursor: 'pointer', outline: 'none' }}
            >
              {availableMonths.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          </div>
          <button
            type="button"
            onClick={() => setShowDepositModal(true)}
            className="btn-pill-coral"
          >
            + Manual deposit
          </button>
        </div>
      </div>

      {/* ── Total Savings Hero Card ── */}
      <div className="card-soft console-card" style={{ margin: '20px 0' }}>
        <span className="console-label">Total savings accumulated</span>
        <div className="console-figure">₹{fmt(totalLifetime)}</div>
        <p className="console-note">
          ₹{fmt(autoSavedTotal)} auto-saved from month-end leftover + ₹{fmt(manualSavedTotal)} manual deposits
        </p>
      </div>

      {/* ── Monthly Remaining Calculation ── */}
      <div className="card-soft" style={{ padding: '24px', marginBottom: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
          <div>
            <h3 style={{ margin: 0, color: 'var(--text-dark)', fontSize: '17px', fontWeight: 500 }}>
              Month-end calculation — {formatMonthLabel(selectedMonth)}
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '13px', marginTop: '4px' }}>
              Formula: <strong>Income − Expenses − Investments = Remaining → Auto-Savings</strong>
            </p>
          </div>
          {isSettled ? (
            <span className="status-tag tag-done">
              Settled (+₹{fmt(summary?.settled_record?.savings_added)})
            </span>
          ) : (
            <span className="status-tag tag-warn">
              Pending settlement
            </span>
          )}
        </div>

        {/* Formula summary */}
        <div className="console-stats" style={{ margin: '0 0 18px' }}>
          <div className="console-stat">
            <span>1 · Income</span>
            <strong>₹{fmt(fin.income)}</strong>
          </div>
          <div className="console-stat">
            <span>2 · Expenses</span>
            <strong className="is-negative">{fin.expenses > 0 ? '−' : ''}₹{fmt(fin.expenses)}</strong>
          </div>
          <div className="console-stat">
            <span>3 · Investments</span>
            <strong>{fin.investments > 0 ? '−' : ''}₹{fmt(fin.investments)}</strong>
          </div>
          <div className="console-stat">
            <span>4 · Remaining</span>
            <strong className={fin.remaining >= 0 ? 'is-positive' : 'is-negative'}>
              {fin.remaining < 0 ? '−' : ''}₹{fmt(Math.abs(fin.remaining))}
            </strong>
          </div>
        </div>

        {/* Action Row */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px' }}>
          <span style={{ fontSize: '13px', color: 'var(--text-dark)', fontWeight: 500 }}>
            {isSettled
              ? `Already settled on ${summary?.settled_record?.settled_at ? new Date(summary.settled_record.settled_at).toLocaleDateString('en-IN') : '—'}. No double counting.`
              : fin.remaining > 0
                ? `Add ₹${fmt(fin.remaining)} leftover to the savings vault.`
                : 'No positive leftover to transfer for this month.'}
          </span>

          <button
            type="button"
            className="btn-pill-coral"
            onClick={handleSettleMonth}
            disabled={settling || isSettled}
            style={{ opacity: isSettled ? 0.6 : 1, cursor: isSettled ? 'not-allowed' : 'pointer', padding: '10px 22px' }}
          >
            {isSettled ? 'Already settled' : settling ? 'Settling…' : `Add ₹${fmt(Math.max(0, fin.remaining))} to savings`}
          </button>
        </div>
      </div>

      {/* ── Historical Monthly Settlements ── */}
      <div className="card-soft console-table-card" style={{ marginBottom: '24px' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--card-border)' }}>
          <h3 style={{ margin: 0, color: 'var(--text-dark)', fontSize: '16px', fontWeight: 500 }}>
            Historical monthly settlements
          </h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '12px', margin: '4px 0 0' }}>
            Each month settles once.
          </p>
        </div>
        {!history?.monthly_records || history.monthly_records.length === 0 ? (
          <div className="empty-state-box" style={{ margin: '20px', padding: '32px 20px', textAlign: 'center', fontSize: '13px' }}>
            No months settled yet. Use “Add leftover to savings” above to record the first month-end closure.
          </div>
        ) : (
          <div className="table-responsive">
            <table className="custom-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={{ padding: '13px 16px', textAlign: 'left' }}>Month</th>
                  <th style={{ padding: '13px 16px', textAlign: 'right' }}>Income</th>
                  <th style={{ padding: '13px 16px', textAlign: 'right' }}>Expenses</th>
                  <th style={{ padding: '13px 16px', textAlign: 'right' }}>Investments</th>
                  <th style={{ padding: '13px 16px', textAlign: 'right' }}>Remaining</th>
                  <th style={{ padding: '13px 16px', textAlign: 'right' }}>Added to savings</th>
                  <th style={{ padding: '13px 16px', textAlign: 'left' }}>Settled on</th>
                  <th style={{ padding: '13px 16px', textAlign: 'left' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {history.monthly_records.map((rec) => (
                  <tr key={rec.id} style={{ borderBottom: '1px solid var(--card-border)' }}>
                    <td style={{ padding: '12px 16px', fontWeight: 500, color: 'var(--text-dark)', fontSize: '13px', whiteSpace: 'nowrap' }}>
                      {formatMonthLabel(rec.month_year)}
                    </td>
                    <td className="table-amount" style={{ padding: '12px 16px', textAlign: 'right', color: 'var(--success)', fontSize: '13px' }}>₹{fmt(rec.income)}</td>
                    <td className="table-amount" style={{ padding: '12px 16px', textAlign: 'right', color: 'var(--danger)', fontSize: '13px' }}>₹{fmt(rec.expenses)}</td>
                    <td className="table-amount" style={{ padding: '12px 16px', textAlign: 'right', color: 'var(--text-body)', fontSize: '13px' }}>₹{fmt(rec.investments)}</td>
                    <td className="table-amount" style={{ padding: '12px 16px', textAlign: 'right', fontSize: '13px', color: rec.remaining_amount >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                      {rec.remaining_amount >= 0 ? '' : '−'}₹{fmt(Math.abs(rec.remaining_amount))}
                    </td>
                    <td className="table-amount" style={{ padding: '12px 16px', textAlign: 'right', color: 'var(--accent)', fontSize: '13px' }}>
                      +₹{fmt(rec.savings_added)}
                    </td>
                    <td style={{ padding: '12px 16px', color: 'var(--text-muted)', fontSize: '12px', whiteSpace: 'nowrap' }}>
                      {rec.settled_at ? new Date(rec.settled_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <span className="status-tag tag-done">Settled</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── All Savings Transactions ── */}
      <div className="card-soft console-table-card" style={{ marginBottom: '24px' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--card-border)' }}>
          <h3 style={{ margin: 0, color: 'var(--text-dark)', fontSize: '16px', fontWeight: 500 }}>
            Savings transactions
          </h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '12px', margin: '4px 0 0' }}>
            Recent automatic and manual entries.
          </p>
        </div>
        {!history?.transactions || history.transactions.length === 0 ? (
          <div className="empty-state-box" style={{ margin: '20px', padding: '32px 20px', textAlign: 'center', fontSize: '13px' }}>
            No savings transactions yet. Settle a month or add a manual deposit.
          </div>
        ) : (
          <div className="table-responsive">
            <table className="custom-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={{ padding: '13px 16px', textAlign: 'left' }}>Description</th>
                  <th style={{ padding: '13px 16px', textAlign: 'left' }}>Source</th>
                  <th style={{ padding: '13px 16px', textAlign: 'left' }}>Month</th>
                  <th style={{ padding: '13px 16px', textAlign: 'left' }}>Date</th>
                  <th style={{ padding: '13px 16px', textAlign: 'right' }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {history.transactions.map((tx) => (
                  <tr key={tx.id} style={{ borderBottom: '1px solid var(--card-border)' }}>
                    <td style={{ padding: '12px 16px', fontWeight: 500, color: 'var(--text-dark)', fontSize: '13px' }}>{tx.title}</td>
                    <td style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-muted)' }}>
                      {sourceLabel(tx.source)}
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-muted)' }}>
                      {tx.month_year ? formatMonthLabel(tx.month_year) : '—'}
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '12px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {new Date(tx.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="table-amount" style={{ padding: '12px 16px', textAlign: 'right', color: 'var(--accent)', fontSize: '13px' }}>
                      +₹{fmt(tx.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Manual Deposit Modal ── */}
      {showDepositModal && (
        <div className="modal-backdrop">
          <div className="card-soft modal-card" style={{ maxWidth: '420px', width: '90%', padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, color: 'var(--text-dark)', fontSize: '18px' }}>Manual savings deposit</h3>
              <button type="button" onClick={() => setShowDepositModal(false)} style={{ background: 'none', border: 'none', fontSize: '18px', cursor: 'pointer', color: 'var(--text-muted)' }}>✕</button>
            </div>

            <form onSubmit={handleDeposit}>
              <div className="form-group">
                <label className="form-label">Deposit Amount (₹) *</label>
                <input type="number" step="100" className="form-input" placeholder="e.g. 5000" required
                  value={depositAmount} onChange={(e) => setDepositAmount(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Purpose / Goal</label>
                <input type="text" className="form-input" placeholder="e.g. Emergency Fund, Vacation Savings"
                  value={depositTitle} onChange={(e) => setDepositTitle(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Type</label>
                <select className="form-input" value={depositSource} onChange={(e) => setDepositSource(e.target.value)}>
                  <option value="manual_deposit">Personal Savings Deposit</option>
                  <option value="emergency_buffer">Emergency Cushion Reserve</option>
                  <option value="goal_allocation">Goal-Specific Allocation</option>
                </select>
              </div>
              <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
                <button type="button" onClick={() => setShowDepositModal(false)}
                  style={{ flex: 1, padding: '10px', borderRadius: '12px', border: '1px solid var(--card-border)', background: 'var(--bg-main)', color: 'var(--text-dark)', cursor: 'pointer' }}>
                  Cancel
                </button>
                <button type="submit" className="btn-pill-coral" style={{ flex: 1, padding: '10px' }}>
                  Deposit to vault
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

import { useState, useEffect } from 'react';
import { bufferApi } from '../api';
import toast from 'react-hot-toast';

export default function BufferSpace() {
  const [bufferStatus, setBufferStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [dailyBufferInput, setDailyBufferInput] = useState(150);
  const [monthlyBufferInput, setMonthlyBufferInput] = useState(3000);

  const fetchStatus = async () => {
    try {
      setLoading(true);
      const res = await bufferApi.getStatus();
      setBufferStatus(res.data);
      setDailyBufferInput(res.data.daily_buffer);
      setMonthlyBufferInput(res.data.monthly_buffer);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load buffer space');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      await bufferApi.updateSettings({
        daily_buffer: parseFloat(dailyBufferInput),
        monthly_buffer: parseFloat(monthlyBufferInput),
      });
      toast.success('Buffer limits updated');
      setShowSettings(false);
      fetchStatus();
    } catch (err) {
      console.error(err);
      toast.error('Failed to update buffer settings');
    }
  };

  if (loading || !bufferStatus) {
    return (
      <div className="loading-container">
        <div className="spinner"></div>
        <p>Loading buffer space…</p>
      </div>
    );
  }

  const dailyPct = Math.min(100, Math.round(bufferStatus.daily_percent || 0));
  const monthlyPct = Math.min(100, Math.round(bufferStatus.monthly_percent || 0));

  const money = (n) => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });

  const pools = [
    {
      label: "Today's cushion",
      title: 'Daily buffer pool',
      remaining: bufferStatus.daily_remaining,
      total: bufferStatus.daily_buffer,
      used: bufferStatus.daily_used,
      pct: dailyPct,
      usageLabel: 'Used',
      hint: 'Absorb small incidental overspends here with one tap.',
    },
    {
      label: 'Monthly reserve',
      title: 'Monthly safety net',
      remaining: bufferStatus.monthly_remaining,
      total: bufferStatus.monthly_buffer,
      used: bufferStatus.monthly_used,
      pct: monthlyPct,
      usageLabel: 'Absorbed',
      hint: 'Capping unplanned expenses here protects your savings rate.',
    },
  ];

  return (
    <div className="page-container">
      <div className="page-header-row" style={{ alignItems: 'flex-end' }}>
        <div>
          <span className="eyebrow">Buffer</span>
          <h1 className="page-title">Buffer space</h1>
          <p className="page-subtitle">
            A financial shock absorber for unexpected expenses, so planned savings stay intact.
          </p>
        </div>
        <button className="btn-pill-coral" onClick={() => setShowSettings(true)}>
          Adjust limits
        </button>
      </div>

      <div className="console-pools-grid" style={{ marginBottom: '24px' }}>
        {pools.map((pool) => (
          <section className="card-soft console-card" key={pool.title}>
            <span className="console-label">{pool.label}</span>
            <h2 className="section-title" style={{ margin: '2px 0 14px' }}>{pool.title}</h2>

            <div className="console-figure" style={{ fontSize: '38px' }}>
              ₹{money(pool.remaining)}
            </div>
            <p className="console-note" style={{ marginBottom: '14px' }}>
              of ₹{money(pool.total)} remaining
            </p>

            <div className="console-budget-track" style={{ height: '6px' }}>
              <div style={{ width: `${pool.pct}%`, background: 'var(--accent-solid)' }} />
            </div>
            <div className="progress-labels" style={{ marginTop: '8px', marginBottom: '14px' }}>
              <span>{pool.usageLabel}: ₹{money(pool.used)}</span>
              <span>{100 - pool.pct}% left</span>
            </div>

            <div className="console-hint" style={{ borderTop: '1px solid var(--hairline)', paddingTop: '12px' }}>
              {pool.hint}
            </div>
          </section>
        ))}
      </div>

      <div className="card-soft console-table-card">
        <div className="console-card-head" style={{ padding: '16px 20px', marginBottom: 0, borderBottom: '1px solid var(--hairline)' }}>
          <div>
            <h2 className="section-title">Recent absorptions</h2>
            <p className="section-subtitle">Overspends covered by the buffer.</p>
          </div>
          <span className="badge-pill-outline">{bufferStatus.recent_usages?.length || 0} recorded</span>
        </div>

        {(!bufferStatus.recent_usages || bufferStatus.recent_usages.length === 0) ? (
          <div className="empty-state-box" style={{ border: 0, padding: '40px 20px' }}>
            <h4 style={{ margin: '0 0 4px', color: 'var(--text-dark)', fontWeight: 500 }}>No overspends absorbed yet</h4>
            <p style={{ color: 'var(--text-muted)', fontSize: '13px', margin: 0 }}>
              The buffer is fully intact.
            </p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Reason</th>
                  <th className="align-right">Amount</th>
                  <th>Date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {bufferStatus.recent_usages.map((item) => (
                  <tr key={item.id}>
                    <td className="console-strong">{item.category_name}</td>
                    <td>{item.reason || 'Quota excess absorption'}</td>
                    <td className="align-right table-amount">₹{money(item.amount)}</td>
                    <td className="console-muted">
                      {new Date(item.date).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td><span className="status-tag tag-done">Absorbed</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showSettings && (
        <div className="modal-overlay" onClick={() => setShowSettings(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Configure buffer</h3>
              <button className="modal-close-btn" onClick={() => setShowSettings(false)}>✕</button>
            </div>
            <form onSubmit={handleSaveSettings}>
              <div className="form-group">
                <label className="form-label">Daily buffer cushion (₹)</label>
                <input
                  type="number"
                  className="form-input"
                  value={dailyBufferInput}
                  onChange={(e) => setDailyBufferInput(e.target.value)}
                  placeholder="e.g. 150"
                  required
                  min="0"
                />
                <span className="form-helper">Maximum amount to absorb per day for incidental overspends.</span>
              </div>

              <div className="form-group">
                <label className="form-label">Monthly emergency reserve (₹)</label>
                <input
                  type="number"
                  className="form-input"
                  value={monthlyBufferInput}
                  onChange={(e) => setMonthlyBufferInput(e.target.value)}
                  placeholder="e.g. 3000"
                  required
                  min="0"
                />
                <span className="form-helper">Total monthly cushion allocated from your spending budget.</span>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowSettings(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-pill-coral">
                  Save settings
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

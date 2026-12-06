import { useState, useEffect } from 'react';
import { bufferApi, categoriesApi } from '../api';
import toast from 'react-hot-toast';

export default function QuotaAlert({ alert, onClose, onRefresh }) {
  const [absorbing, setAbsorbing] = useState(false);
  const [rebalancing, setRebalancing] = useState(false);
  const [bufferAvailable, setBufferAvailable] = useState(alert?.buffer_available ?? 150);
  const [rebalanceList, setRebalanceList] = useState([]);

  useEffect(() => {
    if (alert) {
      if (alert.buffer_available !== undefined) {
        setBufferAvailable(alert.buffer_available);
      }
      if (alert.rebalance_candidates) {
        setRebalanceList(alert.rebalance_candidates);
      }
    }
  }, [alert]);

  if (!alert) return null;

  const isExceeded = alert.type === 'daily_exceeded' || alert.spent >= alert.limit;
  const percent = alert.limit > 0 ? ((alert.spent / alert.limit) * 100).toFixed(0) : 100;
  const excess = alert.excess || Math.max(0, alert.spent - alert.limit);

  // Handle 1-click buffer absorption
  const handleAbsorbBuffer = async () => {
    try {
      setAbsorbing(true);
      await bufferApi.absorb({
        amount: excess,
        category_id: alert.category_id,
        reason: `Exceeded quota on ${alert.category || 'Category'}`
      });
      toast.success(`Absorbed ₹${excess.toFixed(0)} into the buffer. Budget protected.`);
      if (onRefresh) onRefresh();
      onClose();
    } catch (err) {
      console.error(err);
      toast.error('Failed to absorb with buffer: ' + (err.response?.data?.detail || err.message));
    } finally {
      setAbsorbing(false);
    }
  };

  // Handle smart category rebalancing
  const handleApplyRebalance = async () => {
    try {
      setRebalancing(true);
      // Create adjustments list from candidates
      let remainingToCover = excess;
      const adjustments = [];

      for (const cand of rebalanceList) {
        if (remainingToCover <= 0) break;
        const cut = Math.min(remainingToCover, cand.available);
        if (cut > 0) {
          adjustments.push({
            category_id: cand.id,
            reduce_by: cut
          });
          remainingToCover -= cut;
        }
      }

      if (adjustments.length === 0) {
        toast.error('No donor categories with available budget found.');
        return;
      }

      await categoriesApi.rebalance({
        exceeded_category_id: alert.category_id,
        adjustments
      });

      toast.success(`Rebalanced ₹${(excess - remainingToCover).toFixed(0)} across other categories.`);
      if (onRefresh) onRefresh();
      onClose();
    } catch (err) {
      console.error(err);
      toast.error('Failed to rebalance categories');
    } finally {
      setRebalancing(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card alert-console" onClick={e => e.stopPropagation()}>
        <div className="alert-console-head">
          <div>
            <span className="console-label">Daily quota</span>
            <h3>{isExceeded ? 'Daily quota exceeded' : 'Approaching daily quota'}</h3>
            <p>
              {alert.category} · ₹{alert.spent?.toFixed(0)} of ₹{alert.limit?.toFixed(0)} used ({percent}%)
            </p>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="alert-console-body">
          <div className="alert-preview is-single">
            <div>
              <span>Spent today</span>
              <span className="table-amount">₹{alert.spent?.toFixed(0)}</span>
            </div>
            <div>
              <span>Daily limit</span>
              <span className="table-amount">₹{alert.limit?.toFixed(0)}</span>
            </div>
            <div>
              <span>{excess > 0 ? 'Over limit' : 'Remaining'}</span>
              <span className={`table-amount ${excess > 0 ? 'is-negative' : 'is-positive'}`}>
                ₹{(excess > 0 ? excess : Math.max(0, alert.limit - alert.spent)).toFixed(0)}
              </span>
            </div>
          </div>

          <div className="console-budget-track" style={{ marginBottom: '20px' }}>
            <div
              className={percent >= 100 ? 'is-negative' : ''}
              style={{ width: `${Math.min(percent, 100)}%` }}
            />
          </div>

          <div className="alert-option" style={{ marginBottom: '12px' }}>
            <div className="alert-option-head">
              <h4>Absorb with buffer money</h4>
              <p>
                The buffer cushion has ₹{bufferAvailable.toFixed(0)} available today.
              </p>
            </div>
            <button
              type="button"
              className="btn-pill-coral"
              onClick={handleAbsorbBuffer}
              disabled={absorbing || bufferAvailable <= 0}
            >
              {absorbing ? 'Absorbing…' : `Absorb ₹${excess.toFixed(0)} into buffer`}
            </button>
          </div>

          {rebalanceList && rebalanceList.length > 0 && (
            <div className="alert-option">
              <div className="alert-option-head">
                <h4>Adjust other categories</h4>
                <p>
                  Reduce other category daily allowances so total daily spend stays within budget.
                </p>
              </div>

              <div className="alert-preview is-single">
                {rebalanceList.map((cand) => (
                  <div key={cand.id}>
                    <span>{cand.icon ? `${cand.icon} ` : ''}{cand.name}</span>
                    <span className="table-amount">
                      ₹{cand.available?.toFixed(0)} available · −₹{cand.suggested_cut?.toFixed(0)}
                    </span>
                  </div>
                ))}
              </div>

              <button
                type="button"
                className="btn-pill-navy"
                onClick={handleApplyRebalance}
                disabled={rebalancing}
              >
                {rebalancing ? 'Applying…' : 'Auto-rebalance categories for today'}
              </button>
            </div>
          )}
        </div>

        <div className="alert-console-foot">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}

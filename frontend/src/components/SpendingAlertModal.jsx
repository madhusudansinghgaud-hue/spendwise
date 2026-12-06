import React, { useEffect, useState } from 'react';

export default function SpendingAlertModal({
  isOpen,
  alertData,
  expensePayload,
  onConfirmWithReallocation,
  onConfirmOverBudget,
  onUpdateExpenseAmount,
  onCancel,
  loading = false
}) {
  const [activeOption, setActiveOption] = useState('category'); // 'category', 'buffer', 'reduce', 'proceed'
  const [selectedSourceCatId, setSelectedSourceCatId] = useState('');
  const [transferAmount, setTransferAmount] = useState(0);
  const [adjustedExpenseAmount, setAdjustedExpenseAmount] = useState('');

  useEffect(() => {
    if (!isOpen || !alertData) return;
    setActiveOption('category');
    setSelectedSourceCatId(alertData.eligible_transfer_categories?.[0]?.id || '');
    setTransferAmount(alertData.monthly_excess > 0 ? alertData.monthly_excess : alertData.daily_excess || 0);
    setAdjustedExpenseAmount(expensePayload?.amount || '');
  }, [isOpen, alertData, expensePayload]);

  if (!isOpen || !alertData) return null;

  const {
    category_name,
    category_icon,
    exceeded_daily,
    daily_limit,
    daily_spent,
    daily_remaining,
    daily_excess,
    exceeded_monthly,
    monthly_budget,
    monthly_spent,
    monthly_remaining,
    monthly_excess,
    available_buffer,
    eligible_transfer_categories = []
  } = alertData;

  const selectedSourceCat = eligible_transfer_categories.find(
    (c) => String(c.id) === String(selectedSourceCatId)
  );

  const neededExcess = monthly_excess > 0 ? monthly_excess : daily_excess;

  // Handlers
  const handleExecuteTransfer = () => {
    if (!selectedSourceCat) return;
    const amt = parseFloat(transferAmount) || neededExcess;
    onConfirmWithReallocation({
      source_type: 'category',
      source_category_id: parseInt(selectedSourceCatId),
      amount: amt,
      reason: `Transfer to cover ${category_name} budget`
    });
  };

  const handleExecuteBuffer = () => {
    const amt = parseFloat(transferAmount) || neededExcess;
    onConfirmWithReallocation({
      source_type: 'buffer',
      source_category_id: null,
      amount: Math.min(amt, available_buffer),
      reason: `Emergency Buffer used for ${category_name}`
    });
  };

  const handleApplyReducedAmount = () => {
    const num = parseFloat(adjustedExpenseAmount);
    if (!num || num <= 0) return;
    onUpdateExpenseAmount(num);
  };

  const options = [
    { id: 'category', label: 'Transfer' },
    { id: 'buffer', label: 'Buffer' },
    { id: 'reduce', label: 'Reduce' },
    { id: 'proceed', label: 'Over budget' }
  ];

  return (
    <div className="modal-overlay" onClick={loading ? undefined : onCancel}>
      <div
        className="modal-card alert-console"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Budget limit exceeded"
      >
        <div className="alert-console-head">
          <div>
            <span className="console-label">Budget alert</span>
            <h3>Budget limit exceeded</h3>
            <p>
              Review before recording ₹{expensePayload?.amount?.toLocaleString()} for {category_name}
            </p>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onCancel}
            disabled={loading}
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="alert-console-body">
          {exceeded_daily && (
            <div className="alert-callout">
              <strong>Daily limit exceeded</strong>
              <p>
                ₹{daily_remaining.toLocaleString()} remains in today’s {category_name} allowance
                (limit ₹{daily_limit.toLocaleString()}, spent today ₹{daily_spent.toLocaleString()}).
                This expense exceeds the daily limit by ₹{daily_excess.toLocaleString()}.
              </p>
            </div>
          )}

          {exceeded_monthly && (
            <div className="alert-callout is-warning">
              <strong>Monthly budget exceeded</strong>
              <p>
                ₹{monthly_remaining.toLocaleString()} remains in the monthly {category_name} budget
                (limit ₹{monthly_budget.toLocaleString()}, spent this month ₹{monthly_spent.toLocaleString()}).
                This expense exceeds the monthly budget by ₹{monthly_excess.toLocaleString()}.
              </p>
            </div>
          )}

          <div className="console-stats alert-metrics">
            <div className="console-stat">
              <span>Expense</span>
              <strong>₹{expensePayload?.amount?.toLocaleString()}</strong>
            </div>
            <div className="console-stat">
              <span>Overage</span>
              <strong className="is-negative">+₹{neededExcess?.toLocaleString()}</strong>
            </div>
            <div className="console-stat">
              <span>Available buffer</span>
              <strong>₹{available_buffer?.toLocaleString()}</strong>
            </div>
          </div>

          <div className="console-filter-tabs alert-tabs" style={{ width: '100%' }}>
            {options.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setActiveOption(opt.id)}
                className={activeOption === opt.id ? 'is-active' : ''}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {activeOption === 'category' && (
            <div className="alert-option">
              <div className="alert-option-head">
                <h4>Transfer from another category</h4>
                <p>Move funds between category budgets without increasing total planned budget.</p>
              </div>

              {eligible_transfer_categories.length === 0 ? (
                <p className="alert-option-empty">
                  No other categories currently have surplus budget available to transfer. Use the
                  emergency buffer or accept over-budget.
                </p>
              ) : (
                <>
                  <div className="form-group">
                    <label className="form-label">Source category</label>
                    <select
                      className="form-input"
                      value={selectedSourceCatId}
                      onChange={(e) => setSelectedSourceCatId(e.target.value)}
                    >
                      {eligible_transfer_categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.icon ? `${c.icon} ` : ''}{c.name} (₹{c.available.toLocaleString()} available)
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedSourceCat && (
                    <div className="alert-preview">
                      <div>
                        <span>{selectedSourceCat.name}</span>
                        <span className="table-amount">
                          ₹{selectedSourceCat.monthly_budget.toLocaleString()} →{' '}
                          ₹{Math.max(0, selectedSourceCat.monthly_budget - (parseFloat(transferAmount) || neededExcess)).toLocaleString()}
                        </span>
                      </div>
                      <div>
                        <span>{category_name}</span>
                        <span className="table-amount">
                          ₹{monthly_budget.toLocaleString()} →{' '}
                          ₹{(monthly_budget + (parseFloat(transferAmount) || neededExcess)).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    className="btn-pill-coral"
                    onClick={handleExecuteTransfer}
                    disabled={loading || !selectedSourceCat}
                  >
                    {loading ? 'Reallocating…' : `Transfer ₹${(parseFloat(transferAmount) || neededExcess).toLocaleString()} and record`}
                  </button>
                </>
              )}
            </div>
          )}

          {activeOption === 'buffer' && (
            <div className="alert-option">
              <div className="alert-option-head">
                <h4>Cover with emergency buffer</h4>
                <p>Use the dedicated free-cash buffer without increasing income.</p>
              </div>

              <div className="alert-preview is-single">
                <div><span>Available buffer</span><span className="table-amount">₹{available_buffer.toLocaleString()}</span></div>
                <div><span>Amount to cover</span><span className="table-amount">₹{neededExcess.toLocaleString()}</span></div>
                <div><span>Buffer after</span><span className="table-amount">₹{Math.max(0, available_buffer - neededExcess).toLocaleString()}</span></div>
              </div>

              {available_buffer < neededExcess && (
                <p className="alert-option-empty">
                  Buffer covers ₹{available_buffer.toLocaleString()}; a shortfall of
                  ₹{(neededExcess - available_buffer).toLocaleString()} remains.
                </p>
              )}

              <button
                type="button"
                className="btn-pill-coral"
                onClick={handleExecuteBuffer}
                disabled={loading || available_buffer <= 0}
              >
                {loading ? 'Processing…' : `Cover ₹${Math.min(neededExcess, available_buffer).toLocaleString()} and record`}
              </button>
            </div>
          )}

          {activeOption === 'reduce' && (
            <div className="alert-option">
              <div className="alert-option-head">
                <h4>Reduce the expense amount</h4>
                <p>
                  Adjust the amount to stay within the remaining allowance
                  (₹{Math.max(0, daily_remaining || monthly_remaining).toLocaleString()} available).
                </p>
              </div>

              <div className="form-group">
                <label className="form-label">New expense amount (₹)</label>
                <input
                  type="number"
                  step="any"
                  className="form-input"
                  value={adjustedExpenseAmount}
                  onChange={(e) => setAdjustedExpenseAmount(e.target.value)}
                />
              </div>

              <button
                type="button"
                className="btn-pill-coral"
                onClick={handleApplyReducedAmount}
                disabled={loading || !adjustedExpenseAmount || parseFloat(adjustedExpenseAmount) <= 0}
              >
                Apply ₹{parseFloat(adjustedExpenseAmount || 0).toLocaleString()} and re-check
              </button>
            </div>
          )}

          {activeOption === 'proceed' && (
            <div className="alert-option">
              <div className="alert-option-head">
                <h4>Proceed as over budget</h4>
                <p>
                  Record this expense as-is. It is tagged <strong>Over budget</strong> in transaction
                  history and reduces remaining monthly cash flow.
                </p>
              </div>

              <button
                type="button"
                className="btn-pill-coral"
                onClick={onConfirmOverBudget}
                disabled={loading}
              >
                {loading ? 'Recording…' : 'Accept over-budget and record'}
              </button>
            </div>
          )}
        </div>

        <div className="alert-console-foot">
          <button type="button" className="btn-secondary" onClick={onCancel} disabled={loading}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

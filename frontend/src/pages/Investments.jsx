import { useState, useEffect } from 'react';
import { investmentsApi } from '../api';
import toast from 'react-hot-toast';

const INVESTMENT_TYPES = ['SIP', 'FD', 'RD', 'Stocks', 'Mutual Funds', 'PPF', 'NPS', 'Gold', 'Crypto', 'Real Estate', 'Savings'];

function InvestmentModal({ plan, onClose, onSave }) {
  const [form, setForm] = useState({
    name: plan?.name || 'My Investment Plan',
    monthly_salary: plan?.monthly_salary || '',
    investment_target: plan?.investment_target || '',
    investment_type: plan?.investment_type || 'SIP',
    notes: plan?.notes || ''
  });

  const spending_budget = (parseFloat(form.monthly_salary) || 0) - (parseFloat(form.investment_target) || 0);
  const savings_rate = form.monthly_salary > 0
    ? ((parseFloat(form.investment_target) || 0) / parseFloat(form.monthly_salary) * 100).toFixed(1)
    : 0;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.monthly_salary || !form.investment_target) return toast.error('All fields required');
    if (parseFloat(form.investment_target) >= parseFloat(form.monthly_salary)) {
      return toast.error('Investment cannot exceed salary!');
    }
    onSave({
      ...form,
      monthly_salary: parseFloat(form.monthly_salary),
      investment_target: parseFloat(form.investment_target)
    });
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ maxWidth: '500px' }} onClick={e => e.stopPropagation()}>
        <div className="modal-title">{plan ? 'Edit investment plan' : 'Set up investment plan'}</div>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Plan Name</label>
            <input
              className="form-input"
              value={form.name}
              onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Monthly Salary (₹)</label>
              <input
                className="form-input"
                type="number"
                placeholder="e.g. 50000"
                value={form.monthly_salary}
                onChange={e => setForm(p => ({ ...p, monthly_salary: e.target.value }))}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Investment Target (₹)</label>
              <input
                className="form-input"
                type="number"
                placeholder="e.g. 10000"
                value={form.investment_target}
                onChange={e => setForm(p => ({ ...p, investment_target: e.target.value }))}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Investment Type</label>
            <select
              className="form-input"
              value={form.investment_type}
              onChange={e => setForm(p => ({ ...p, investment_type: e.target.value }))}
            >
              {INVESTMENT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Notes</label>
            <input
              className="form-input"
              placeholder="e.g. SIP via Groww app..."
              value={form.notes}
              onChange={e => setForm(p => ({ ...p, notes: e.target.value }))}
            />
          </div>

          {/* Live Preview */}
          {form.monthly_salary && form.investment_target && (
            <div style={{
              background: 'var(--table-row-hover)',
              border: '1px solid var(--hairline)',
              borderRadius: '8px',
              padding: '16px',
              marginBottom: '20px'
            }}>
              <div className="console-label" style={{ marginBottom: '12px' }}>Preview</div>
              <div style={{ display: 'flex', gap: '16px' }}>
                <div style={{ flex: 1 }}>
                  <div className="table-amount" style={{ fontSize: '20px' }}>₹{form.investment_target}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>Invest</div>
                </div>
                <div style={{ flex: 1 }}>
                  <div className="table-amount" style={{ fontSize: '20px' }}>₹{spending_budget.toFixed(0)}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>Spend</div>
                </div>
                <div style={{ flex: 1 }}>
                  <div className="table-amount" style={{ fontSize: '20px' }}>{savings_rate}%</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>Savings rate</div>
                </div>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: '12px' }}>
            <button type="button" className="btn-secondary" style={{ flex: 1 }} onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-pill-coral" style={{ flex: 1 }}>
              {plan ? 'Update plan' : 'Activate plan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Investments() {
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => { fetchPlan(); }, []);

  const fetchPlan = async () => {
    try {
      const res = await investmentsApi.getActive();
      setPlan(res.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (form) => {
    try {
      await investmentsApi.create(form);
      toast.success('Investment plan activated');
      setShowModal(false);
      fetchPlan();
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Failed to save plan');
    }
  };

  if (loading) return <div className="loading"><div className="spinner" /></div>;

  const spendBudget = plan ? plan.spending_budget : 0;
  const investPct = plan ? plan.savings_rate : 0;

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <span className="eyebrow">Investments</span>
            <div className="page-title">Investments</div>
            <div className="page-subtitle">Plan savings and investment goals.</div>
          </div>
          <button className="btn-pill-coral" onClick={() => setShowModal(true)}>
            {plan ? 'Edit plan' : 'Set up plan'}
          </button>
        </div>
      </div>

      {!plan ? (
        <div className="card console-empty-card" style={{ textAlign: 'center', padding: '60px 40px' }}>
          <div style={{ fontSize: '22px', fontWeight: 500, marginBottom: '8px', color: 'var(--text-dark)' }}>No investment plan yet</div>
          <div style={{ color: 'var(--text-secondary)', marginBottom: '24px' }}>
            Set a salary and investment goal to get started.
          </div>
          <button className="btn-pill-coral" onClick={() => setShowModal(true)}>
            Create investment plan
          </button>
        </div>
      ) : (
        <>
          {/* Main Plan Card */}
          <div style={{ marginBottom: '24px' }}>
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px' }}>
                <div>
                  <span className="console-label">Active plan</span>
                  <div style={{ fontSize: '24px', fontWeight: 500, color: 'var(--text-dark)' }}>{plan.name}</div>
                  <span className="badge badge-accent" style={{ marginTop: '6px' }}>{plan.investment_type}</span>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span className="console-label">Savings rate</span>
                  <div className="console-figure" style={{ fontSize: '40px' }}>
                    {plan.savings_rate.toFixed(1)}%
                  </div>
                </div>
              </div>

              {/* Budget Breakdown */}
              <div style={{ display: 'flex', gap: '12px' }}>
                {[
                  { label: 'Salary', value: plan.monthly_salary, tone: '' },
                  { label: 'Invest', value: plan.investment_target, tone: 'pos' },
                  { label: 'Spend budget', value: spendBudget, tone: '' },
                ].map(item => (
                  <div key={item.label} style={{
                    flex: 1,
                    padding: '16px',
                    background: 'var(--table-row-hover)',
                    borderRadius: '8px',
                    border: '1px solid var(--hairline)',
                  }}>
                    <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginBottom: '6px' }}>{item.label}</div>
                    <div className={`table-amount ${item.tone === 'pos' ? 'is-positive' : ''}`} style={{ fontSize: '20px' }}>
                      ₹{item.value.toFixed(0)}
                    </div>
                  </div>
                ))}
              </div>

              {/* Investment bar */}
              <div style={{ marginTop: '20px' }}>
                <div className="progress-bar-label">
                  <span>Investment allocation</span>
                  <span>{investPct.toFixed(1)}% of salary</span>
                </div>
                <div className="progress-bar" style={{ height: '10px' }}>
                  <div
                    className="progress-fill safe"
                    style={{ width: `${investPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Tips */}
            <div className="grid-2">
              {[
                {
                  index: '01',
                  title: '50/30/20 rule',
                  body: `Your plan: ${(100 - investPct).toFixed(0)}% spending, ${investPct.toFixed(0)}% investing. Ideal: 50% needs, 30% wants, 20% savings.`,
                },
                {
                  index: '02',
                  title: 'Annual projection',
                  body: `If you invest ₹${plan.investment_target.toFixed(0)} per month, you save ₹${(plan.investment_target * 12).toFixed(0)} per year.`,
                },
                {
                  index: '03',
                  title: 'Auto-debit',
                  body: 'Set up an auto-debit for your SIP on salary day so you pay yourself first.',
                },
                {
                  index: '04',
                  title: 'Ten-year goal',
                  body: `At 12% annual returns, ₹${plan.investment_target}/month could grow to ₹${(plan.investment_target * 12 * ((Math.pow(1.01, 120) - 1) / 0.01)).toFixed(0)} in 10 years.`,
                },
              ].map(tip => (
                <div key={tip.title} className="card console-tip-card">
                  <span className="console-tip-index">{tip.index}</span>
                  <div style={{ fontWeight: 500, marginBottom: '4px', color: 'var(--text-dark)' }}>{tip.title}</div>
                  <div style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>{tip.body}</div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {showModal && (
        <InvestmentModal
          plan={plan}
          onClose={() => setShowModal(false)}
          onSave={handleSave}
        />
      )}
    </div>
  );
}

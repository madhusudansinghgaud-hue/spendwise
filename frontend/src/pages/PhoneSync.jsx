import { useState } from 'react';
import { expensesApi } from '../api';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

export default function PhoneSync() {
  const { user } = useAuth();
  const [testSms, setTestSms] = useState('Sent Rs.180.00 from HDFC Bank to CHAI POINT via UPI Ref 429381923019 on 07-Oct-26');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [webhookSecret, setWebhookSecret] = useState(
    () => (typeof window !== 'undefined' ? localStorage.getItem('spendwise_webhook_secret') || '' : '')
  );

  // Dynamically use current origin (works over HTTPS tunnel, Wi-Fi LAN IP, or localhost)
  const webhookUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/api/expenses/webhook`
    : '/api/expenses/webhook';
  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const sampleMessages = [
    {
      bank: 'HDFC UPI (Beverages / Chai)',
      text: 'Sent Rs.180.00 from HDFC Bank to CHAI POINT via UPI Ref 429381923019 on 07-Oct-26'
    },
    {
      bank: 'SBI UPI (Cigarettes over limit)',
      text: 'Dear UPI user A/C *4892 debited by Rs.160.00 on 07-Oct-26 to PAAN CORNER MARLBORO ref no 3291823901'
    },
    {
      bank: 'Paytm UPI (Groceries)',
      text: 'Paid Rs.450.00 to BLINKIT COMMERCE PVT LTD on Paytm via UPI Ref 9102837461'
    },
    {
      bank: 'ICICI UPI (Food / Burger)',
      text: 'Your ICICI Bank A/C XX104 is debited with INR 350.00 on 07-Oct-26. Info: UPI/SWIGGY/4829103'
    }
  ];

  const handleTestWebhook = async () => {
    if (!testSms) return;
    try {
      setTesting(true);
      const res = await expensesApi.webhook(
        { sms: testSms, sender: 'Phone-Test', user_id: user?.id, username: user?.username },
        webhookSecret.trim()
      );
      setTestResult(res.data);
      if (res.data.status === 'success') {
        toast.success(`Expense recorded: ₹${res.data.expense.amount} for ${res.data.expense.category}`);
        if (res.data.alert) {
          toast.error(`Quota exceeded for ${res.data.alert.category}.`, { duration: 5000 });
        }
      } else if (res.data.status === 'duplicate') {
        toast('This transaction was already recorded. Duplicates are blocked.');
      } else {
        toast('Message received but not recognized as a debit transaction.');
      }
    } catch (err) {
      console.error(err);
      toast.error('Webhook error: ' + (err.response?.data?.detail || err.message));
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="page-container">
      {/* Page Header */}
      <div className="page-header-row">
        <div>
          <span className="eyebrow">Phone sync</span>
          <h1 className="page-title">Phone sync</h1>
          <p className="page-subtitle">
            Connect an Android phone through a webhook so UPI payments log without typing.
          </p>
        </div>
      </div>

      {/* Webhook URL Banner */}
      <div className="card-soft hero-webhook-card">
        <div className="webhook-badge-row">
          <span className="badge-tag coral">Active webhook</span>
          <span className="badge-pill-outline">Live</span>
        </div>
        <h3 style={{ margin: '12px 0 6px', color: 'var(--text-dark)', fontSize: '18px', fontWeight: 500 }}>Webhook URL</h3>
        <p style={{ color: 'var(--text-muted)', fontSize: '13px', marginBottom: '14px' }}>
          The endpoint that accepts SMS transaction alerts from your phone automation app.
        </p>

        <div className="webhook-copy-box">
          <code className="webhook-code">{webhookUrl}</code>
          <button 
            className="btn-copy-code"
            onClick={() => {
              navigator.clipboard.writeText(webhookUrl);
              toast.success('Webhook URL copied');
            }}
          >
            Copy URL
          </button>
        </div>
      </div>

      {/* Live Test Simulator */}
      <div className="phone-sync-grid">
        <div className="card-soft">
          <h3 className="section-title">Webhook simulator</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '13px', marginBottom: '16px' }}>
            Send a sample bank SMS to test auto-detection.
          </p>

          <div className="sample-sms-chips">
            {sampleMessages.map((s, idx) => (
              <button 
                key={idx}
                type="button"
                className="chip-btn"
                onClick={() => setTestSms(s.text)}
              >
                {s.bank}
              </button>
            ))}
          </div>

          <div className="form-group" style={{ marginTop: '14px' }}>
            <label className="form-label">Incoming SMS body</label>
            <textarea 
              className="form-input form-textarea"
              rows="3"
              value={testSms}
              onChange={(e) => setTestSms(e.target.value)}
              placeholder="Paste or type sample UPI SMS..."
            />
          </div>

          <div className="form-group" style={{ marginTop: '14px' }}>
            <label className="form-label">Webhook secret <span className="optional">optional</span></label>
            <input
              className="form-input"
              type="password"
              value={webhookSecret}
              onChange={(e) => {
                setWebhookSecret(e.target.value);
                if (typeof window !== 'undefined') {
                  localStorage.setItem('spendwise_webhook_secret', e.target.value);
                }
              }}
              placeholder="Only needed if SMS_WEBHOOK_SECRET is set on the server"
            />
            {webhookSecret.trim() && (
              <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '6px' }}>
                Sent as the <code>X-Webhook-Secret</code> header. Add the same header to MacroDroid/Tasker.
              </p>
            )}
          </div>

          <button 
            className="btn-pill-coral" 
            style={{ width: '100%', padding: '12px', marginTop: '10px' }}
            onClick={handleTestWebhook}
            disabled={testing}
          >
            {testing ? 'Sending…' : 'Test webhook ingestion'}
          </button>

          {/* Result view */}
          {testResult && (
            <div className="test-result-box">
              <div className="result-header">
                <strong>Status:</strong> <span className={`status-pill ${testResult.status}`}>{testResult.status}</span>
              </div>
              <p style={{ fontSize: '13px', margin: '6px 0', color: 'var(--text-dark)' }}>{testResult.message}</p>
              {testResult.alert && (
                <div className="alert-inline-warning">
                  <strong>Quota alert:</strong> {testResult.alert.category} exceeded limit by ₹{testResult.alert.excess}.
                  {testResult.alert.buffer_available > 0 && (
                    <div style={{ marginTop: '4px', fontSize: '12px' }}>
                      Buffer available to absorb: ₹{testResult.alert.buffer_available}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 3-Step Setup Guide */}
        <div className="card-soft">
          <h3 className="section-title">Android setup</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '13px', marginBottom: '16px' }}>
            MacroDroid or Tasker, under two minutes, no coding.
          </p>

          <div className="guide-steps-list">
            <div className="guide-step-item">
              <div className="step-number">1</div>
              <div className="step-content">
                <strong>Install MacroDroid (Free on Play Store)</strong>
                <p>Open Google Play Store on your phone and install <em>MacroDroid</em> or <em>Tasker</em>.</p>
              </div>
            </div>

            <div className="guide-step-item">
              <div className="step-number">2</div>
              <div className="step-content">
                <strong>Add Trigger: SMS Received</strong>
                <p>Choose <strong>Triggers → Incoming SMS</strong>. Set sender filter to: <code>*HDFC*, *SBI*, *PAYTM*, *AXIS*, *ICICI*, *UPI*</code>.</p>
              </div>
            </div>

            <div className="guide-step-item">
              <div className="step-number">3</div>
              <div className="step-content">
                <strong>Add Action: HTTP Request (POST)</strong>
                <p>
                  Choose <strong>Actions → Applications → HTTP Request</strong>:
                  <br />• URL: <code>{webhookUrl}</code>
                  <br />• Method: <code>POST</code>
                  <br />• Content Body: <code>{`{"sms": "[sms_body]", "sender": "[sms_number]", "username": "your_username"}`}</code>
                  <br />• Header: <code>X-Webhook-Secret: {webhookSecret.trim() || 'your_secret'}</code> (only if a secret is configured on the server)
                </p>
              </div>
            </div>
          </div>

          <div className="console-hint-box" style={{ marginTop: '16px' }}>
            <strong style={{ display: 'block', marginBottom: '8px', color: 'var(--text-dark)', fontWeight: 500, fontSize: '13px' }}>
              Open SpendWise on your phone
            </strong>
            <p style={{ fontSize: '12px', color: 'var(--text-body)', marginBottom: '10px', lineHeight: 1.5 }}>
              Use this app URL from any Wi-Fi or mobile network:
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
              <code className="webhook-code" style={{ flex: 1, padding: '8px 10px', wordBreak: 'break-all' }}>
                {appUrl || window.location.href}
              </code>
              <button
                type="button"
                className="btn-pill-navy"
                onClick={() => {
                  navigator.clipboard.writeText(appUrl || window.location.href);
                  toast.success('App URL copied');
                }}
              >
                Copy
              </button>
            </div>

            <div className="console-hint" style={{ display: 'flex', alignItems: 'center', gap: '12px', margin: 0 }}>
              <img
                src="/phone-qr.png"
                alt="Scan to open on phone"
                style={{ width: '84px', height: '84px', borderRadius: '6px', border: '1px solid var(--hairline)' }}
              />
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                <strong style={{ color: 'var(--text-dark)', fontWeight: 500 }}>Scan with your phone camera</strong>
                <br />
                Open SpendWise, then use Add to Home Screen or Install App.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

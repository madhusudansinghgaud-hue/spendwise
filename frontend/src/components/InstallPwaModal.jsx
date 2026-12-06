import React, { useState, useEffect } from 'react';

export default function InstallPwaModal() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    // Check if already running as standalone PWA
    if (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true) {
      setIsStandalone(true);
    }

    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choiceResult = await deferredPrompt.userChoice;
      if (choiceResult.outcome === 'accepted') {
        setShowModal(false);
      }
      setDeferredPrompt(null);
    } else {
      setShowModal(true);
    }
  };

  if (isStandalone) return null;

  return (
    <>
      {/* Floating install prompt (visible on mobile / small screens) */}
      <div className="install-prompt">
        <button
          className="btn-pill-navy install-prompt-btn"
          onClick={handleInstallClick}
          title="Install SpendWise on your phone"
        >
          Install app
        </button>
      </div>

      {/* Manual instructions modal if the browser does not trigger a prompt */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)} style={{ zIndex: 10000 }}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '440px' }}>
            <div className="modal-header">
              <div>
                <span className="console-label">PWA</span>
                <h3 style={{ margin: 0 }}>Install SpendWise</h3>
              </div>
              <button className="modal-close-btn" onClick={() => setShowModal(false)} aria-label="Close">
                ✕
              </button>
            </div>

            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.6, margin: '0 0 18px' }}>
              Install the app for a full-screen experience, offline access, and faster transaction
              entry without browser chrome.
            </p>

            <div className="install-guide">
              <strong>Android · Chrome / Brave</strong>
              <ol>
                <li>Open the browser menu (three dots, top right).</li>
                <li>Choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                <li>Confirm to launch from the app drawer.</li>
              </ol>
            </div>

            <div className="install-guide">
              <strong>iPhone / iPad · Safari</strong>
              <ol>
                <li>Tap the <strong>Share</strong> button.</li>
                <li>Scroll and tap <strong>Add to Home Screen</strong>.</li>
                <li>Tap <strong>Add</strong> in the top right.</li>
              </ol>
            </div>

            <button
              className="btn-pill-coral"
              style={{ width: '100%' }}
              onClick={() => setShowModal(false)}
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}

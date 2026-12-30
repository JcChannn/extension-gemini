// content.js - Runs in isolated content script world
// Extracts full SheerID verification URL.

(function () {
  'use strict';

  let currentExtractedUrl = null;
  let bannerElement = null;
  let shadowRoot = null;

  // Drop the link from the previous page load so it is never shown as current.
  // Older links stay available in linkHistory.
  if (window.location.pathname.includes('/ai-student')) {
    chrome.storage.local.remove(['latestSheerIdUrl', 'latestCode', 'latestTimestamp']);
  }

  window.addEventListener('GoogleOneStudentLinkFound', function (e) {
    const data = e.detail;
    if (!data || !data.url) return;

    currentExtractedUrl = data.url;

    chrome.runtime.sendMessage({
      type: 'G1_STUDENT_LINK_FOUND',
      url: data.url,
      code: data.code,
      sourceUrl: data.sourceUrl,
      timestamp: data.timestamp
    }).catch(() => {});

    renderBanner();
    attachBadgeToButton();
  });

  function getOrCreateBanner() {
    if (bannerElement && shadowRoot) return shadowRoot;

    bannerElement = document.createElement('div');
    bannerElement.id = 'g1-extractor-container';
    document.documentElement.appendChild(bannerElement);

    shadowRoot = bannerElement.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = `
      :host {
        all: initial;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      }
      .g1-panel {
        position: fixed;
        bottom: 24px;
        right: 24px;
        z-index: 2147483647;
        width: 390px;
        max-width: calc(100vw - 48px);
        background: #111827;
        color: #f3f4f6;
        border: 1px solid #3b82f6;
        border-radius: 14px;
        box-shadow: 0 12px 36px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(59, 130, 246, 0.35);
        padding: 16px;
        box-sizing: border-box;
        animation: g1SlideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        transition: transform 0.2s ease, opacity 0.2s ease;
      }
      .g1-panel.minimized {
        width: auto;
        padding: 10px 16px;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 8px;
        border-color: #10b981;
      }
      .g1-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 12px;
      }
      .g1-title {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 14px;
        font-weight: 700;
        color: #ffffff;
      }
      .g1-badge {
        font-size: 11px;
        padding: 2px 7px;
        border-radius: 12px;
        font-weight: 600;
        background: rgba(16, 185, 129, 0.2);
        color: #10b981;
        border: 1px solid #10b981;
      }
      .g1-badge.waiting {
        background: rgba(245, 158, 11, 0.2);
        color: #f59e0b;
        border-color: #f59e0b;
      }
      .g1-actions-header {
        display: flex;
        gap: 6px;
      }
      .g1-icon-btn {
        background: transparent;
        border: none;
        color: #9ca3af;
        cursor: pointer;
        padding: 4px;
        border-radius: 6px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 14px;
        line-height: 1;
      }
      .g1-icon-btn:hover {
        background: rgba(255, 255, 255, 0.1);
        color: #ffffff;
      }
      .g1-card-field {
        background: #1f2937;
        border: 1px solid #374151;
        border-radius: 10px;
        padding: 10px 12px;
        margin-bottom: 10px;
      }
      .g1-field-label {
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        color: #9ca3af;
        margin-bottom: 6px;
      }
      .g1-field-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .g1-field-val {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 11px;
        font-weight: 700;
        color: #38bdf8;
        word-break: break-all;
        user-select: all;
      }
      .g1-btn {
        padding: 6px 12px;
        border-radius: 6px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        border: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
        white-space: nowrap;
        transition: background 0.15s ease, transform 0.1s ease;
      }
      .g1-btn-primary {
        background: #2563eb;
        color: #ffffff;
      }
      .g1-btn-primary:hover {
        background: #1d4ed8;
      }
      .g1-btn-success {
        background: #059669 !important;
        color: #ffffff !important;
      }
      .g1-btn-secondary {
        background: #374151;
        color: #e5e7eb;
      }
      .g1-btn-secondary:hover {
        background: #4b5563;
      }
      .g1-warning {
        background: rgba(239, 68, 68, 0.15);
        border: 1px solid rgba(239, 68, 68, 0.5);
        border-radius: 8px;
        padding: 8px 12px;
        text-align: center;
        font-size: 12px;
        font-weight: 700;
        color: #f87171;
      }
      .g1-hint {
        font-size: 11px;
        color: #9ca3af;
        margin-top: 8px;
        line-height: 1.4;
      }
      .g1-bottom-bar {
        display: flex;
        gap: 8px;
        margin-top: 10px;
      }
      @keyframes g1SlideUp {
        from {
          opacity: 0;
          transform: translateY(16px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }
    `;
    shadowRoot.appendChild(style);
    return shadowRoot;
  }

  function renderBanner() {
    const root = getOrCreateBanner();
    let container = root.querySelector('.g1-panel');
    if (!container) {
      container = document.createElement('div');
      container.className = 'g1-panel';
      root.appendChild(container);
    }

    const hasUrl = !!currentExtractedUrl;

    if (!hasUrl) {
      container.innerHTML = `
        <div class="g1-header">
          <div class="g1-title">
            <span>🎓</span> Code Extractor
            <span class="g1-badge waiting">Listening...</span>
          </div>
          <div class="g1-actions-header">
            <button class="g1-icon-btn" id="btn-minimize" title="Minimize">─</button>
            <button class="g1-icon-btn" id="btn-close" title="Close">✕</button>
          </div>
        </div>
        <div class="g1-hint">
          Refresh the page (<b>F5</b>) to extract the verification URL automatically.
        </div>
        <div class="g1-bottom-bar">
          <button class="g1-btn g1-btn-secondary" id="btn-refresh" style="flex:1;">🔄 Refresh Page</button>
        </div>
      `;
    } else {
      container.innerHTML = `
        <div class="g1-header">
          <div class="g1-title">
            <span>🎓</span> Code Extractor
            <span class="g1-badge">Ready</span>
          </div>
          <div class="g1-actions-header">
            <button class="g1-icon-btn" id="btn-minimize" title="Minimize">─</button>
            <button class="g1-icon-btn" id="btn-close" title="Close">✕</button>
          </div>
        </div>
        <div class="g1-card-field">
          <div class="g1-field-label">🔑 Verification URL</div>
          <div class="g1-field-row">
            <span class="g1-field-val" id="val-url">${escapeHtml(currentExtractedUrl)}</span>
            <button class="g1-btn g1-btn-primary" id="btn-copy-url">📋 Copy URL</button>
          </div>
        </div>
        <div class="g1-warning">⚠️ Copy only — do NOT open the link!</div>
      `;
    }

    const copyUrlBtn = container.querySelector('#btn-copy-url');
    if (copyUrlBtn && currentExtractedUrl) {
      copyUrlBtn.addEventListener('click', () => {
        copyToClipboard(currentExtractedUrl, copyUrlBtn, '✔ Copied!', '📋 Copy URL');
      });
    }

    const refreshBtn = container.querySelector('#btn-refresh');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => {
        window.location.reload();
      });
    }

    const minBtn = container.querySelector('#btn-minimize');
    if (minBtn) {
      minBtn.addEventListener('click', () => {
        toggleMinimize(container);
      });
    }

    const closeBtn = container.querySelector('#btn-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        if (bannerElement) bannerElement.style.display = 'none';
      });
    }
  }

  function toggleMinimize(container) {
    if (container.classList.contains('minimized')) {
      container.classList.remove('minimized');
      renderBanner();
    } else {
      container.classList.add('minimized');
      container.innerHTML = `
        <span>🔑</span>
        <span style="font-size:12px; font-weight:600;">Code Extractor (Click to expand)</span>
      `;
      container.onclick = () => {
        container.onclick = null;
        toggleMinimize(container);
      };
    }
  }

  function copyToClipboard(text, btnElement, successText, originalText) {
    navigator.clipboard.writeText(text).then(() => {
      if (btnElement) {
        btnElement.classList.add('g1-btn-success');
        btnElement.innerHTML = successText || '✔ Copied!';
        setTimeout(() => {
          btnElement.classList.remove('g1-btn-success');
          btnElement.innerHTML = originalText;
        }, 1800);
      }
    }).catch(() => {
      prompt('Copy:', text);
    });
  }

  function escapeHtml(str) {
    return (str || '').replace(/[&<>"']/g, function (m) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m];
    });
  }

  function attachBadgeToButton() {
    if (!currentExtractedUrl) return;

    const buttons = Array.from(document.querySelectorAll('button, a, div[role="button"]'));
    const targetButton = buttons.find(b => {
      const txt = (b.textContent || '').trim();
      return (
        txt.includes('获取学生优惠') ||
        txt.includes('学生优惠') ||
        txt.toLowerCase().includes('student') ||
        txt.toLowerCase().includes('get offer') ||
        txt.toLowerCase().includes('claim')
      );
    });

    if (!targetButton || targetButton.dataset.g1BadgeAttached) return;
    targetButton.dataset.g1BadgeAttached = 'true';

    const pillWrapper = document.createElement('div');
    pillWrapper.style.cssText = `
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 10px;
      z-index: 999;
    `;

    const urlPill = document.createElement('div');
    urlPill.style.cssText = `
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 14px;
      background: #2563eb;
      color: #ffffff;
      font-size: 12px;
      font-weight: 600;
      border-radius: 20px;
      cursor: pointer;
      box-shadow: 0 4px 12px rgba(37, 99, 235, 0.4);
      transition: all 0.2s ease;
    `;
    urlPill.innerHTML = `🔑 <span>Copy Verification URL</span>`;
    urlPill.title = `Click to copy: ${currentExtractedUrl}`;
    urlPill.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      navigator.clipboard.writeText(currentExtractedUrl).then(() => {
        urlPill.innerHTML = `✔ <span>URL Copied!</span>`;
        urlPill.style.background = '#059669';
        setTimeout(() => {
          urlPill.innerHTML = `🔑 <span>Copy Verification URL</span>`;
          urlPill.style.background = '#2563eb';
        }, 2000);
      });
    });
    pillWrapper.appendChild(urlPill);

    if (targetButton.parentNode) {
      targetButton.parentNode.insertBefore(pillWrapper, targetButton.nextSibling);
    }
  }

  function init() {
    renderBanner();

    const observer = new MutationObserver(() => {
      attachBadgeToButton();
    });
    observer.observe(document.body || document.documentElement, {
      childList: true,
      subtree: true
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

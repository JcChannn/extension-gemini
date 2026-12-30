// popup.js - Manages the popup UI for verification URL extraction

document.addEventListener('DOMContentLoaded', () => {
  const statusPill = document.getElementById('status-pill');
  const codeCard = document.getElementById('code-card');
  const codeText = document.getElementById('code-text');
  const btnCopyCode = document.getElementById('btn-copy-code-popup');

  const waitingCard = document.getElementById('waiting-card');
  const btnOpenOffer = document.getElementById('btn-open-offer');
  const btnRefreshTab = document.getElementById('btn-refresh-tab');
  const historyList = document.getElementById('history-list');
  const btnClearHistory = document.getElementById('btn-clear-history');

  let currentUrl = null;

  function loadState() {
    chrome.storage.local.get([
      'latestSheerIdUrl',
      'linkHistory'
    ], (res) => {
      currentUrl = res.latestSheerIdUrl || null;

      if (currentUrl) {
        codeText.textContent = currentUrl;
        codeCard.classList.remove('hidden');
        waitingCard.classList.add('hidden');
        statusPill.textContent = 'Ready';
        statusPill.className = 'pill pill-ready';
      } else {
        codeCard.classList.add('hidden');
        waitingCard.classList.remove('hidden');
        statusPill.textContent = 'Listening';
        statusPill.className = 'pill pill-waiting';
      }

      renderHistory(res.linkHistory || []);
    });
  }

  function renderHistory(history) {
    if (!history || history.length === 0) {
      historyList.innerHTML = '<div class="empty-history">No history yet.</div>';
      return;
    }

    historyList.innerHTML = '';
    history.forEach((item) => {
      const url = item.url;
      if (!url) return;

      const row = document.createElement('div');
      row.className = 'history-item';

      const linkSpan = document.createElement('span');
      linkSpan.className = 'history-link-text';
      linkSpan.textContent = url;
      linkSpan.title = url;

      const copyBtn = document.createElement('button');
      copyBtn.className = 'history-copy-btn';
      copyBtn.textContent = '📋';
      copyBtn.title = 'Copy this URL';
      copyBtn.addEventListener('click', () => {
        navigator.clipboard.writeText(url).then(() => {
          copyBtn.textContent = '✔';
          setTimeout(() => {
            copyBtn.textContent = '📋';
          }, 1500);
        });
      });

      row.appendChild(linkSpan);
      row.appendChild(copyBtn);
      historyList.appendChild(row);
    });
  }

  btnCopyCode.addEventListener('click', () => {
    if (!currentUrl) return;
    navigator.clipboard.writeText(currentUrl).then(() => {
      btnCopyCode.classList.add('btn-success');
      btnCopyCode.textContent = '✔ Copied!';
      setTimeout(() => {
        btnCopyCode.classList.remove('btn-success');
        btnCopyCode.textContent = '📋 Copy URL';
      }, 1800);
    });
  });

  codeText.addEventListener('click', () => {
    btnCopyCode.click();
  });

  function openTab(url) {
    chrome.tabs.create({ url }, () => {
      window.close();
    });
  }

  btnOpenOffer.addEventListener('click', () => {
    openTab('https://one.google.com/ai-student');
  });

  btnRefreshTab.addEventListener('click', () => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0] && tabs[0].id) {
        chrome.tabs.reload(tabs[0].id);
        window.close();
      }
    });
  });

  btnClearHistory.addEventListener('click', () => {
    chrome.storage.local.remove(['linkHistory', 'latestSheerIdUrl', 'latestCode', 'latestTimestamp'], () => {
      currentUrl = null;
      codeCard.classList.add('hidden');
      waitingCard.classList.remove('hidden');
      statusPill.textContent = 'Listening';
      statusPill.className = 'pill pill-waiting';
      renderHistory([]);
    });
  });

  loadState();

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'local') {
      loadState();
    }
  });
});

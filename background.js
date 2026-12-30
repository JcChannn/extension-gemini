// background.js - Service Worker for Google One Student Link Extractor

chrome.runtime.onInstalled.addListener(() => {
  console.log('[GoogleOne Extractor] Extension installed.');
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'G1_STUDENT_LINK_FOUND') {
    const url = message.url;
    const code = message.code;
    const tabId = sender.tab ? sender.tab.id : null;

    chrome.storage.local.get(['linkHistory'], (res) => {
      let history = res.linkHistory || [];
      history = history.filter(item => item.url !== url && item.code !== code);
      history.unshift({
        url: url,
        code: code,
        sourceUrl: message.sourceUrl,
        timestamp: message.timestamp || Date.now()
      });
      if (history.length > 20) history = history.slice(0, 20);

      chrome.storage.local.set({
        latestSheerIdUrl: url,
        latestCode: code,
        latestTimestamp: message.timestamp || Date.now(),
        linkHistory: history
      });
    });

    if (tabId) {
      chrome.action.setBadgeText({ tabId, text: '✔' });
      chrome.action.setBadgeBackgroundColor({ tabId, color: '#10b981' });
    }

    sendResponse({ success: true });
  }
  return true;
});

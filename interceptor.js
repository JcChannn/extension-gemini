// interceptor.js - Runs in "MAIN" world at document_start
// Hooks Fetch and XMLHttpRequest to extract full SheerID verification URL.

(function () {
  'use strict';

  if (window.__G1_EXTRACTOR_INITIALIZED__) return;
  window.__G1_EXTRACTOR_INITIALIZED__ = true;

  const foundLinks = new Set();

  function cleanUrl(raw) {
    if (!raw) return null;
    let str = raw;

    str = str.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
    str = str.replace(/\\\//g, '/');
    str = str.replace(/\\"/g, '').replace(/\\'/g, '');
    str = str.replace(/[\\"',\]}>)]+$/g, '').trim();

    try {
      const parsed = new URL(str);
      return parsed.href;
    } catch (e) {
      const cleaned = str.match(/https?:\/\/[^\s"'<>,]+/);
      return cleaned ? cleaned[0] : null;
    }
  }

  function extractPureCode(url) {
    if (!url) return null;
    try {
      const parsed = new URL(url);
      const vId = parsed.searchParams.get('verificationId');
      if (vId) return vId.trim();
    } catch (e) {}

    const match = url.match(/verificationId[=\u003d]([a-zA-Z0-9_-]+)/i);
    if (match) return match[1].trim();

    const pathMatch = url.match(/\/verify\/([a-zA-Z0-9_-]{16,})/i);
    if (pathMatch) return pathMatch[1].trim();

    return null;
  }

  function emitUrl(cleanedUrl, sourceUrl) {
    if (!cleanedUrl || !cleanedUrl.includes('sheerid.com')) return;

    if (!foundLinks.has(cleanedUrl)) {
      foundLinks.add(cleanedUrl);

      const code = extractPureCode(cleanedUrl);
      console.log('[GoogleOne Extractor] Extracted URL:', cleanedUrl);

      window.__G1_LATEST_SHEERID_URL__ = cleanedUrl;
      window.__G1_LATEST_CODE__ = code;

      if (!window.__G1_ALL_LINKS__) window.__G1_ALL_LINKS__ = [];
      window.__G1_ALL_LINKS__.push({ 
        url: cleanedUrl, 
        code: code,
        sourceUrl, 
        time: Date.now() 
      });

      window.dispatchEvent(
        new CustomEvent('GoogleOneStudentLinkFound', {
          detail: {
            url: cleanedUrl,
            code: code,
            sourceUrl: sourceUrl || 'API Response',
            timestamp: Date.now()
          }
        })
      );
    }
  }

  function scanTextForLinks(rawText, sourceUrl) {
    if (!rawText || typeof rawText !== 'string') return;
    if (!rawText.includes('sheerid')) return;

    const quotedRegex = /["'](https?(?::\\\/\\\/|:\/\/)[^"']*?sheerid\.com[^"']*?)["']/g;
    let match;
    while ((match = quotedRegex.exec(rawText)) !== null) {
      const url = cleanUrl(match[1]);
      if (url) emitUrl(url, sourceUrl);
    }

    const broadRegex = /https?(?::\\\/\\\/|:\/\/)(?:[a-zA-Z0-9_\-\.]+\.)*sheerid\.com(?::\d+)?(?:\\\/|\/)[^\s"'<>\[\]]+/g;
    while ((match = broadRegex.exec(rawText)) !== null) {
      const url = cleanUrl(match[0]);
      if (url) emitUrl(url, sourceUrl);
    }
  }

  const originalFetch = window.fetch;
  window.fetch = async function (...args) {
    const resourceUrl = typeof args[0] === 'string' ? args[0] : (args[0] && args[0].url) || '';
    try {
      const response = await originalFetch.apply(this, args);
      try {
        const clone = response.clone();
        clone.text().then(text => {
          scanTextForLinks(text, resourceUrl);
        }).catch(() => {});
      } catch (e) {}
      return response;
    } catch (err) {
      throw err;
    }
  };

  const originalXhrOpen = XMLHttpRequest.prototype.open;
  const originalXhrSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this._g1_requestUrl = url;
    return originalXhrOpen.call(this, method, url, ...rest);
  };

  XMLHttpRequest.prototype.send = function (body) {
    this.addEventListener('load', function () {
      try {
        if (this.responseType === '' || this.responseType === 'text') {
          scanTextForLinks(this.responseText, this._g1_requestUrl);
        } else if (this.responseType === 'json' && this.response) {
          scanTextForLinks(JSON.stringify(this.response), this._g1_requestUrl);
        }
      } catch (e) {}
    });
    return originalXhrSend.call(this, body);
  };

  function scanExistingDom() {
    try {
      const scripts = document.querySelectorAll('script');
      scripts.forEach(script => {
        if (script.textContent && script.textContent.includes('sheerid')) {
          scanTextForLinks(script.textContent, 'Inline Script');
        }
      });
    } catch (e) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scanExistingDom);
  } else {
    scanExistingDom();
  }
})();

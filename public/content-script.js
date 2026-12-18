// X-Vault Content Script v1.0.0
// Runs on https://x.com/i/bookmarks* and https://twitter.com/i/bookmarks*
// Features:
//  1. Single-pass Quick Sync of visible bookmarks
//  2. Human-paced Auto-Scroll Collector for X's virtualized timeline (deduped, incremental persistence, pause/stop)
//  3. Full rich-media extraction: Show-more expansion, large image URLs, external links, video indicator & quoted tweets
//  4. 100% local in-browser processing (zero external network calls)

(() => {
  const STORAGE_BOOKMARKS_KEY = 'x_vault_bookmarks_v1';
  const STORAGE_SYNC_META_KEY = 'x_vault_sync_meta_v1';

  const autoSyncState = {
    running: false,
    stopRequested: false,
    scannedIds: new Set(),
    addedCount: 0,
    scrollCycles: 0,
    maxItems: 500,
    idleCycles: 0,
  };

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Parse abbreviated X engagement counters like "1.4K", "23.8M", "942", or aria-label text.
   */
  function parseMetricValue(element) {
    if (!element) return 0;
    const aria = element.getAttribute('aria-label') || '';
    const ariaMatch = aria.match(/([\d,.]+)\s*([KMB])?/i);
    const rawText = (element.textContent || '').trim();
    const textMatch = rawText.match(/([\d,.]+)\s*([KMB])?/i);

    const match = textMatch || ariaMatch;
    if (!match) return 0;

    const num = parseFloat(match[1].replace(/,/g, ''));
    if (Number.isNaN(num)) return 0;

    const unit = (match[2] || '').toUpperCase();
    if (unit === 'K') return Math.round(num * 1000);
    if (unit === 'M') return Math.round(num * 1000000);
    if (unit === 'B') return Math.round(num * 1000000000);
    return Math.round(num);
  }

  function autoCategorize(text) {
    const lower = (text || '').toLowerCase();
    if (
      /\b(ai|llm|agent|agents|gpt|claude|deepseek|openai|anthropic|rag|prompt|mcp|cursor|model|transformer|inference|gemini)\b/.test(
        lower
      )
    ) {
      return 'ai-agents';
    }
    if (
      /\b(mrr|arr|saas|indie|startup|bootstrapped|stripe|creem|revenue|shipped|mvp|pricing|side project|founder|micro-saas|solopreneur)\b/.test(
        lower
      )
    ) {
      return 'indie-hacking';
    }
    if (
      /\b(design|ui|ux|figma|tailwind|css|typography|animation|framer|shadcn|linear|raycast|component|aesthetic|interface)\b/.test(
        lower
      )
    ) {
      return 'design-ui';
    }
    if (
      /\b(growth|distribution|seo|viral|newsletter|audience|copywriting|landing page|hook|thread|algorithm|conversion|marketing)\b/.test(
        lower
      )
    ) {
      return 'growth-x';
    }
    return 'uncategorized';
  }

  function extractInitialTags(text, folder) {
    const tags = new Set();
    const hashMatches = (text || '').match(/#([a-zA-Z0-9_]{2,24})/g) || [];
    for (const h of hashMatches) {
      tags.add(h.slice(1).toLowerCase());
    }
    if (folder === 'ai-agents') tags.add('ai');
    if (folder === 'indie-hacking') tags.add('indie');
    if (folder === 'design-ui') tags.add('ui');
    if (folder === 'growth-x') tags.add('growth');
    return Array.from(tags).slice(0, 5);
  }

  function extractTextFromContainer(container) {
    if (!container) return '';
    const parts = [];
    container.childNodes.forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        parts.push(node.textContent || '');
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        const el = node;
        if (el.tagName === 'IMG') {
          parts.push(el.getAttribute('alt') || '');
        } else {
          parts.push(el.textContent || '');
        }
      }
    });
    return parts.join('').trim();
  }

  /**
   * Expand truncated long tweets ("Show more") currently visible inside tweet articles
   */
  function expandVisibleShowMoreButtons() {
    const buttons = document.querySelectorAll(
      'article[data-testid="tweet"] [data-testid="tweet-text-show-more-link"]'
    );
    let expanded = 0;
    buttons.forEach((btn) => {
      if (btn instanceof HTMLElement && !btn.dataset.xVaultExpanded) {
        btn.dataset.xVaultExpanded = '1';
        try {
          btn.click();
          expanded += 1;
        } catch {
          // ignore click errors
        }
      }
    });
    return expanded;
  }

  function upgradeImageUrl(src) {
    if (!src || !src.startsWith('http')) return '';
    try {
      const url = new URL(src);
      if (url.hostname.includes('twimg.com') && url.searchParams.has('name')) {
        url.searchParams.set('name', 'large');
        return url.toString();
      }
      return src;
    } catch {
      return src;
    }
  }

  function extractQuotedTweet(article, mainTweetTextEl) {
    const textBlocks = Array.from(article.querySelectorAll('[data-testid="tweetText"]'));
    const quoteTextEl = textBlocks.find((el) => el !== mainTweetTextEl);
    if (!quoteTextEl) return undefined;

    const quoteContainer = quoteTextEl.closest('div[role="link"]') || quoteTextEl.parentElement;
    const quoteText = extractTextFromContainer(quoteTextEl);
    if (!quoteText) return undefined;

    let authorName = 'Quoted Author';
    let authorHandle = '@quoted';
    let url = undefined;

    if (quoteContainer) {
      const userNameBlock = quoteContainer.querySelector('[data-testid="User-Name"]');
      if (userNameBlock) {
        const spans = Array.from(userNameBlock.querySelectorAll('span'))
          .map((s) => (s.textContent || '').trim())
          .filter(Boolean);
        const handleSpan = spans.find((s) => s.startsWith('@'));
        if (handleSpan) authorHandle = handleSpan;
        const nameSpan = spans.find((s) => !s.startsWith('@') && s !== '·');
        if (nameSpan) authorName = nameSpan;
      }
      const statusLink = quoteContainer.querySelector('a[href*="/status/"]');
      if (statusLink) {
        const href = statusLink.getAttribute('href') || '';
        if (href.startsWith('/')) {
          url = `https://x.com${href}`;
        }
      }
    }

    return {
      authorName,
      authorHandle,
      text: quoteText,
      url,
    };
  }

  function extractExternalLinks(article) {
    const anchors = Array.from(article.querySelectorAll('a[href^="http"]'));
    const links = new Set();
    for (const a of anchors) {
      const href = a.getAttribute('href') || '';
      if (!href) continue;
      if (
        href.includes('x.com/') ||
        href.includes('twitter.com/') ||
        href.includes('twimg.com/')
      ) {
        continue;
      }
      links.add(href);
    }
    return Array.from(links).slice(0, 4);
  }

  /**
   * Parse a single X <article data-testid="tweet"> DOM node
   */
  function parseTweetArticle(article) {
    try {
      const timeEl = article.querySelector('time');
      const statusLinkEl =
        timeEl?.closest('a[href*="/status/"]') ||
        article.querySelector('a[href*="/status/"]');

      if (!statusLinkEl) return null;

      const href = statusLinkEl.getAttribute('href') || '';
      const statusMatch = href.match(/\/([^/]+)\/status\/(\d+)/);
      if (!statusMatch) return null;

      const handleFromUrl = statusMatch[1];
      const tweetId = statusMatch[2];
      const url = `https://x.com/${handleFromUrl}/status/${tweetId}`;
      const createdAt = timeEl?.getAttribute('datetime') || new Date().toISOString();

      // Author name & handle
      const userNameBlock = article.querySelector('[data-testid="User-Name"]');
      let authorName = handleFromUrl;
      let authorHandle = `@${handleFromUrl}`;

      if (userNameBlock) {
        const spans = Array.from(userNameBlock.querySelectorAll('span'))
          .map((s) => (s.textContent || '').trim())
          .filter(Boolean);
        const handleSpan = spans.find((s) => s.startsWith('@'));
        if (handleSpan) authorHandle = handleSpan;
        const nameSpan = spans.find((s) => !s.startsWith('@') && s !== '·');
        if (nameSpan) authorName = nameSpan;
      }

      // Avatar
      const avatarImg = article.querySelector('[data-testid="Tweet-User-Avatar"] img');
      const authorAvatar = avatarImg?.getAttribute('src') || '';

      // Primary Tweet text
      const textContainer = article.querySelector('[data-testid="tweetText"]');
      let text = extractTextFromContainer(textContainer);
      if (!text) {
        text = '[Media / Link Bookmark]';
      }

      // Engagement metrics
      const replyEl = article.querySelector('[data-testid="reply"]');
      const retweetEl =
        article.querySelector('[data-testid="retweet"]') ||
        article.querySelector('[data-testid="unretweet"]');
      const likeEl =
        article.querySelector('[data-testid="like"]') ||
        article.querySelector('[data-testid="unlike"]');
      const bookmarkEl =
        article.querySelector('[data-testid="bookmark"]') ||
        article.querySelector('[data-testid="removeBookmark"]');

      // Media images & video detection
      const mediaImages = Array.from(
        article.querySelectorAll('[data-testid="tweetPhoto"] img')
      )
        .map((img) => upgradeImageUrl(img.getAttribute('src') || ''))
        .filter(Boolean);

      const hasVideo = Boolean(
        article.querySelector('video') ||
          article.querySelector('[data-testid="videoPlayer"]') ||
          article.querySelector('[data-testid="videoComponent"]')
      );

      const externalLinks = extractExternalLinks(article);
      const quotedTweet = extractQuotedTweet(article, textContainer);

      const folder = autoCategorize(
        `${text} ${quotedTweet ? quotedTweet.text : ''}`
      );

      return {
        id: tweetId,
        authorName,
        authorHandle,
        authorAvatar,
        text,
        createdAt,
        bookmarkedAt: new Date().toISOString(),
        url,
        metrics: {
          replies: parseMetricValue(replyEl),
          retweets: parseMetricValue(retweetEl),
          likes: parseMetricValue(likeEl),
          bookmarks: parseMetricValue(bookmarkEl),
        },
        mediaUrls: mediaImages,
        hasVideo,
        externalLinks: externalLinks.length > 0 ? externalLinks : undefined,
        quotedTweet,
        folder,
        tags: extractInitialTags(text, folder),
        note: '',
        source: 'chrome-sync',
      };
    } catch (err) {
      console.warn('[X-Vault] Failed to parse tweet article:', err);
      return null;
    }
  }

  function scrapeVisibleBookmarks() {
    const articles = Array.from(document.querySelectorAll('article[data-testid="tweet"]'));
    const seen = new Set();
    const parsed = [];

    for (const article of articles) {
      const item = parseTweetArticle(article);
      if (item && !seen.has(item.id)) {
        seen.add(item.id);
        parsed.push(item);
      }
    }
    return parsed;
  }

  /**
   * Merge scraped bookmarks into chrome.storage.local without overwriting existing notes/tags/folders
   */
  async function syncToLocalStorage(scraped) {
    return new Promise((resolve) => {
      chrome.storage.local.get([STORAGE_BOOKMARKS_KEY], (result) => {
        const existing = Array.isArray(result[STORAGE_BOOKMARKS_KEY])
          ? result[STORAGE_BOOKMARKS_KEY]
          : [];
        const existingMap = new Map(existing.map((b) => [b.id, b]));
        let addedCount = 0;

        for (const item of scraped) {
          const prev = existingMap.get(item.id);
          if (prev) {
            existingMap.set(item.id, {
              ...prev,
              text: item.text.length > prev.text.length ? item.text : prev.text,
              metrics: item.metrics,
              mediaUrls: item.mediaUrls.length > 0 ? item.mediaUrls : prev.mediaUrls,
              hasVideo: item.hasVideo || prev.hasVideo,
              externalLinks: item.externalLinks || prev.externalLinks,
              quotedTweet: item.quotedTweet || prev.quotedTweet,
            });
          } else {
            existingMap.set(item.id, item);
            addedCount += 1;
          }
        }

        const merged = Array.from(existingMap.values()).sort(
          (a, b) => new Date(b.bookmarkedAt).getTime() - new Date(a.bookmarkedAt).getTime()
        );

        const syncMeta = {
          lastSyncedAt: new Date().toISOString(),
          lastScrapedCount: scraped.length,
          lastAddedCount: addedCount,
          totalStored: merged.length,
        };

        chrome.storage.local.set(
          {
            [STORAGE_BOOKMARKS_KEY]: merged,
            [STORAGE_SYNC_META_KEY]: syncMeta,
          },
          () => {
            resolve({
              ok: true,
              scrapedCount: scraped.length,
              addedCount,
              totalCount: merged.length,
              bookmarks: merged,
              syncMeta,
            });
          }
        );
      });
    });
  }

  /**
   * Floating HUD on x.com/i/bookmarks during Auto-Scroll or Quick Sync
   */
  function updateFloatingHud({ title, detail, showStopButton, autoHideMs }) {
    let hud = document.getElementById('x-vault-sync-hud');
    if (!hud) {
      hud = document.createElement('div');
      hud.id = 'x-vault-sync-hud';
      Object.assign(hud.style, {
        position: 'fixed',
        bottom: '24px',
        right: '24px',
        zIndex: '2147483647',
        background: 'rgba(15, 15, 22, 0.96)',
        color: '#f4f4f5',
        border: '1px solid rgba(99, 102, 241, 0.55)',
        boxShadow: '0 14px 36px rgba(0, 0, 0, 0.6)',
        padding: '12px 16px',
        borderRadius: '12px',
        minWidth: '260px',
        maxWidth: '340px',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        backdropFilter: 'blur(10px)',
      });
      document.body.appendChild(hud);
    }

    hud.innerHTML = '';

    const row = document.createElement('div');
    Object.assign(row.style, {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '12px',
    });

    const textWrap = document.createElement('div');
    const titleEl = document.createElement('div');
    titleEl.textContent = title;
    Object.assign(titleEl.style, {
      fontSize: '13px',
      fontWeight: '700',
      color: '#e0e7ff',
    });

    const detailEl = document.createElement('div');
    detailEl.textContent = detail;
    Object.assign(detailEl.style, {
      fontSize: '11px',
      color: '#a1a1aa',
      marginTop: '3px',
    });

    textWrap.appendChild(titleEl);
    textWrap.appendChild(detailEl);
    row.appendChild(textWrap);

    if (showStopButton) {
      const stopBtn = document.createElement('button');
      stopBtn.textContent = 'Stop';
      Object.assign(stopBtn.style, {
        background: '#ef4444',
        color: '#ffffff',
        border: 'none',
        borderRadius: '8px',
        padding: '6px 12px',
        fontSize: '11px',
        fontWeight: '700',
        cursor: 'pointer',
        flexShrink: '0',
      });
      stopBtn.addEventListener('click', () => {
        autoSyncState.stopRequested = true;
        stopBtn.textContent = 'Stopping...';
        stopBtn.disabled = true;
      });
      row.appendChild(stopBtn);
    }

    hud.appendChild(row);

    if (autoHideMs) {
      setTimeout(() => {
        if (!autoSyncState.running) {
          const current = document.getElementById('x-vault-sync-hud');
          if (current) current.remove();
        }
      }, autoHideMs);
    }
  }

  function broadcastProgress(payload) {
    try {
      chrome.runtime.sendMessage({
        type: 'X_VAULT_AUTO_SYNC_PROGRESS',
        payload,
      });
    } catch {
      // Popup/sidepanel might be closed; storage is already updated incrementally
    }
  }

  /**
   * Human-paced Auto-Scroll Collector for virtualized X Bookmarks timeline
   */
  async function runAutoScrollCollector(options = {}) {
    if (autoSyncState.running) {
      return { ok: false, message: 'Auto-sync is already running on this tab.' };
    }

    const maxItems = Number(options.maxItems) > 0 ? Number(options.maxItems) : 500;
    const maxIdleCycles = 4;

    autoSyncState.running = true;
    autoSyncState.stopRequested = false;
    autoSyncState.scannedIds = new Set();
    autoSyncState.addedCount = 0;
    autoSyncState.scrollCycles = 0;
    autoSyncState.maxItems = maxItems;
    autoSyncState.idleCycles = 0;

    let latestResult = null;

    try {
      while (!autoSyncState.stopRequested) {
        expandVisibleShowMoreButtons();
        await sleep(220);

        const visible = scrapeVisibleBookmarks();
        let newlySeenInPass = 0;
        for (const item of visible) {
          if (!autoSyncState.scannedIds.has(item.id)) {
            autoSyncState.scannedIds.add(item.id);
            newlySeenInPass += 1;
          }
        }

        if (visible.length > 0) {
          latestResult = await syncToLocalStorage(visible);
          autoSyncState.addedCount += latestResult.addedCount;
        }

        const totalStored = latestResult?.totalCount ?? autoSyncState.scannedIds.size;

        updateFloatingHud({
          title: 'X-Vault Auto-Syncing...',
          detail: `Scanned ${autoSyncState.scannedIds.size} · +${autoSyncState.addedCount} new · Vault: ${totalStored}`,
          showStopButton: true,
        });

        broadcastProgress({
          running: true,
          mode: 'chrome-extension',
          scannedCount: autoSyncState.scannedIds.size,
          addedCount: autoSyncState.addedCount,
          totalCount: totalStored,
          scrollCycles: autoSyncState.scrollCycles,
          maxItems,
          statusText: `Scanning timeline pass #${autoSyncState.scrollCycles + 1}...`,
        });

        if (autoSyncState.scannedIds.size >= maxItems) {
          break;
        }

        if (newlySeenInPass === 0) {
          autoSyncState.idleCycles += 1;
          if (autoSyncState.idleCycles >= maxIdleCycles) {
            break;
          }
        } else {
          autoSyncState.idleCycles = 0;
        }

        // Smooth human-like scroll step (70% - 95% of viewport height)
        const scrollStep = Math.round(window.innerHeight * (0.72 + Math.random() * 0.23));
        window.scrollBy({ top: scrollStep, behavior: 'smooth' });
        autoSyncState.scrollCycles += 1;

        // Humanized delay 950ms - 1450ms to let X render virtualized tweets safely
        const waitMs = 950 + Math.floor(Math.random() * 500);
        await sleep(waitMs);
      }

      const finalTotal = latestResult?.totalCount ?? autoSyncState.scannedIds.size;
      const reason = autoSyncState.stopRequested
        ? 'Paused by user'
        : autoSyncState.scannedIds.size >= maxItems
          ? `Reached target limit (${maxItems})`
          : 'Reached end of loaded bookmarks';

      updateFloatingHud({
        title: `X-Vault Sync Complete (${reason})`,
        detail: `Scanned ${autoSyncState.scannedIds.size} tweets · +${autoSyncState.addedCount} new saved locally.`,
        showStopButton: false,
        autoHideMs: 4200,
      });

      broadcastProgress({
        running: false,
        mode: 'chrome-extension',
        scannedCount: autoSyncState.scannedIds.size,
        addedCount: autoSyncState.addedCount,
        totalCount: finalTotal,
        scrollCycles: autoSyncState.scrollCycles,
        maxItems,
        statusText: reason,
      });

      return {
        ok: true,
        scrapedCount: autoSyncState.scannedIds.size,
        addedCount: autoSyncState.addedCount,
        totalCount: finalTotal,
        bookmarks: latestResult?.bookmarks ?? [],
        syncMeta: latestResult?.syncMeta,
        reason,
      };
    } finally {
      autoSyncState.running = false;
      autoSyncState.stopRequested = false;
    }
  }

  // Listen for messages from X-Vault popup / side panel / full-tab dashboard
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || typeof message !== 'object') return false;

    if (message.type === 'X_VAULT_PING') {
      sendResponse({
        ok: true,
        onBookmarksPage: true,
        autoSyncRunning: autoSyncState.running,
        url: window.location.href,
      });
      return false;
    }

    if (message.type === 'X_VAULT_SCRAPE_BOOKMARKS') {
      expandVisibleShowMoreButtons();
      setTimeout(() => {
        const scraped = scrapeVisibleBookmarks();
        syncToLocalStorage(scraped).then((res) => {
          updateFloatingHud({
            title: 'X-Vault Quick Sync Complete',
            detail: `Synced ${res.scrapedCount} visible bookmarks (+${res.addedCount} new)`,
            showStopButton: false,
            autoHideMs: 3200,
          });
          sendResponse(res);
        });
      }, 160);
      return true;
    }

    if (message.type === 'X_VAULT_START_AUTO_SYNC') {
      runAutoScrollCollector({ maxItems: message.maxItems || 500 }).then((res) => {
        sendResponse(res);
      });
      return true;
    }

    if (message.type === 'X_VAULT_STOP_AUTO_SYNC') {
      autoSyncState.stopRequested = true;
      sendResponse({ ok: true, stopping: true });
      return false;
    }

    return false;
  });
})();

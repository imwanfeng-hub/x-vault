// X-Vault Content Script — Runs on https://x.com/i/bookmarks* and https://twitter.com/i/bookmarks*
// Parses visible tweet cards directly in the browser (100% local, zero external servers)
// and syncs them into chrome.storage.local for the X-Vault workbench.

(() => {
  const STORAGE_BOOKMARKS_KEY = 'x_vault_bookmarks_v1';
  const STORAGE_SYNC_META_KEY = 'x_vault_sync_meta_v1';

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

  /**
   * Lightweight rule-based auto-categorizer mirroring src/lib/storage.ts
   */
  function autoCategorize(text) {
    const lower = (text || '').toLowerCase();
    if (
      /\b(ai|llm|agent|agents|gpt|claude|deepseek|openai|anthropic|rag|prompt|mcp|cursor|model|transformer|inference)\b/.test(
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

  /**
   * Extract hashtags + light topic tags from tweet text
   */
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

  /**
   * Parse a single X <article data-testid="tweet"> DOM node
   */
  function parseTweetArticle(article) {
    try {
      // Find status permalink + timestamp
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

      // Tweet text (preserve line breaks and emoji alt text)
      const textContainer = article.querySelector('[data-testid="tweetText"]');
      let text = '';
      if (textContainer) {
        const parts = [];
        textContainer.childNodes.forEach((node) => {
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
        text = parts.join('').trim();
      }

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

      // Media images
      const mediaImages = Array.from(
        article.querySelectorAll('[data-testid="tweetPhoto"] img')
      )
        .map((img) => img.getAttribute('src'))
        .filter((src) => typeof src === 'string' && src.startsWith('http'));

      const folder = autoCategorize(text);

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

  /**
   * Scrape all currently rendered tweets on x.com/i/bookmarks
   */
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
   * Subtle floating feedback toast injected on x.com/i/bookmarks when synced
   */
  function showPageToast(message) {
    const existing = document.getElementById('x-vault-sync-toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.id = 'x-vault-sync-toast';
    toast.textContent = message;
    Object.assign(toast.style, {
      position: 'fixed',
      bottom: '24px',
      right: '24px',
      zIndex: '2147483647',
      background: '#111116',
      color: '#f4f4f5',
      border: '1px solid rgba(99, 102, 241, 0.5)',
      boxShadow: '0 10px 30px rgba(0, 0, 0, 0.55)',
      padding: '10px 16px',
      borderRadius: '10px',
      fontSize: '13px',
      fontWeight: '600',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      transition: 'opacity 200ms ease',
    });

    document.body.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 220);
    }, 3200);
  }

  /**
   * Merge scraped bookmarks into chrome.storage.local without overwriting existing notes/tags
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
            // Preserve user's custom tags, note, and folder while refreshing metrics
            existingMap.set(item.id, {
              ...prev,
              metrics: item.metrics,
              mediaUrls: item.mediaUrls.length > 0 ? item.mediaUrls : prev.mediaUrls,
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

  // Listen for messages from the X-Vault popup / side panel / full-tab dashboard
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || typeof message !== 'object') return false;

    if (message.type === 'X_VAULT_PING') {
      sendResponse({ ok: true, onBookmarksPage: true, url: window.location.href });
      return false;
    }

    if (message.type === 'X_VAULT_SCRAPE_BOOKMARKS') {
      const scraped = scrapeVisibleBookmarks();
      syncToLocalStorage(scraped).then((res) => {
        showPageToast(
          `X-Vault: Synced ${res.scrapedCount} visible bookmarks (+${res.addedCount} new)`
        );
        sendResponse(res);
      });
      return true; // keep channel open for async response
    }

    return false;
  });
})();

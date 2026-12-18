# X-Vault Chrome Web Store & Microsoft Edge Add-ons 上架资料包

直接复制以下英文内容填写到 Chrome Web Store Developer Dashboard 与 Microsoft Edge Partner Center。

---

## 1. Store Listing 基础文案（SEO 优化版）

### Extension Name（标题，≤45 字符最利于搜索权重）
```text
X-Vault: X Bookmarks Exporter to Obsidian & Notion
```
*(若超字符限制，使用：`X-Vault — X Bookmarks Exporter & Vault`)*

### Short Description（短描述，≤132 字符）
```text
Export X (Twitter) bookmarks to Obsidian, Notion CSV, Markdown & JSON. Auto-scroll sync & instant local search. 100% private.
```

### Detailed Description（长描述，含高搜索量关键词）
```text
Turn your X (Twitter) bookmarks graveyard into a fast, searchable local knowledge base.

X-Vault is a 100% local-first Chrome & Edge extension built for researchers, indie hackers, writers, and Obsidian/Notion power users who save hundreds of great tweets — and never want to lose them again.

KEY FEATURES:
• Auto-Scroll Full Collector: Smoothly scrolls X's virtualized bookmarks timeline, automatically expands "Show more" long tweets, captures quoted tweets & images, and saves incrementally with deduplication.
• Instant Full-Text Search: Press `/` or `Ctrl+K` to search across tweet text, @handles, custom tags, folders, and personal notes in milliseconds.
• One-Click Multi-Format Export:
  - Obsidian Vault Pack (.md with YAML frontmatter, Dataview-ready tags & [[wikilinks]])
  - Notion-ready CSV (UTF-8 BOM, clean columns for direct database import)
  - Clean Markdown (.md) & Full JSON Backup (with 1-click JSON import/restore)
• Auto-Categorization & Personal Notes: Organize tweets into folders (AI & Agents, Indie Hacking, Design & UI, Growth & X), add custom tags, and attach private notes.
• BYOK AI Weekly Digest (Optional Pro): Plug in your own OpenAI, DeepSeek, or OpenRouter API key to generate structured weekly digests and auto-tag suggestions — zero AI subscription markup.

100% PRIVACY-FIRST:
• No external database. No tracking. No X login credentials requested.
• Everything lives locally inside your browser storage.

PRICING:
• Free forever for local indexing, full-text search, quick sync & starter exports.
• Optional one-time Pro upgrade ($15 lifetime — no monthly subscription) unlocks unlimited exports, 2,000+ auto-scroll batching, and BYOK AI Digest.
```

### Category（分类）
- **Chrome Web Store**：`Workflow & Planning`（或 `Productivity`）
- **Microsoft Edge Add-ons**：`Productivity`

### Target SEO Keywords（商店标签/落地页关键词）
`export twitter bookmarks`, `export x bookmarks`, `twitter bookmarks to notion`, `x bookmarks to obsidian`, `twitter bookmarks search`, `save x bookmarks markdown`, `x bookmark manager`

---

## 2. Chrome 审核必填：Privacy & Permission Justifications（权限理由模板）

提交审核时，Chrome 后台会逐项询问为什么申请每个权限，直接复制对应英文填入：

- **Single Purpose Description（单一用途说明）**：
  ```text
  X-Vault helps users locally index, search, organize, and export their own X (Twitter) bookmarks into Markdown, Obsidian, Notion CSV, and JSON formats.
  ```

- **`storage` permission justification**：
  ```text
  Required to persist the user's synced bookmarks, custom tags, folders, personal notes, and local preferences strictly inside chrome.storage.local without any external server.
  ```

- **`activeTab` permission justification**：
  ```text
  Required to detect when the user clicks Sync while viewing their own x.com/i/bookmarks page and send a message to the content script on that tab.
  ```

- **`sidePanel` permission justification**：
  ```text
  Required to let users open the X-Vault bookmark workbench in Chrome's native side panel alongside X for seamless reading and note-taking.
  ```

- **`host_permissions` (`https://x.com/*`, `https://twitter.com/*`) justification**：
  ```text
  Required solely so the content script can read visible bookmark DOM elements on x.com/i/bookmarks (and legacy twitter.com/i/bookmarks) when the user explicitly clicks Quick Sync or Auto-Scroll Sync. No data is transmitted to third-party servers.
  ```

- **Remote Code（远程代码声明）**：
  选择 **No, I am not using Remote code**（所有 JS/CSS 均已打包在扩展包内）。

- **Data Usage Certification（数据隐私勾选）**：
  - 勾选 **"I do not collect or transmit any user data"**（所有书签仅留存用户本地浏览器，绝不收集或出售）。
  - Privacy Policy URL：填写你开启 GitHub Pages 后的 `https://<你的GitHub用户名>.github.io/x-vault/privacy.html`。

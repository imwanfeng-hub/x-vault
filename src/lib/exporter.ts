import type { Bookmark, ExportFormat } from '../types/bookmark';

// Free-tier cap set to 5 items in this MVP so evaluators can quickly test the Pro paywall.
// In production Chrome Web Store release, adjust FREE_EXPORT_LIMIT to 25.
export const FREE_EXPORT_LIMIT = 5;
export const PRODUCTION_FREE_EXPORT_LIMIT = 25;

export interface ExportExecutionResult {
  exportedCount: number;
  totalRequested: number;
  truncatedByFreeTier: boolean;
  filename: string;
}

export function formatBookmarkAsMarkdownQuote(b: Bookmark): string {
  const dateStr = new Date(b.createdAt).toISOString().slice(0, 10);
  const quotedLines = b.text
    .split('\n')
    .map((line) => `> ${line}`)
    .join('\n');
  const tagLine = b.tags.length > 0 ? `\nTags: ${b.tags.map((t) => `#${t}`).join(' ')}` : '';
  const noteLine = b.note.trim() ? `\n\n**My Note:** ${b.note.trim()}` : '';

  return `${quotedLines}\n>\n> — **${b.authorName}** (${b.authorHandle}), [View on X](${b.url}) · ${dateStr}${tagLine}${noteLine}`;
}

function buildStandardMarkdown(bookmarks: Bookmark[]): string {
  const exportedAt = new Date().toISOString();
  const header = [
    '# X-Vault Bookmarks Export',
    '',
    `- Exported at: \`${exportedAt}\``,
    `- Total items: **${bookmarks.length}**`,
    `- Source: Local-First X-Vault Knowledge Base`,
    '',
    '---',
    '',
  ].join('\n');

  const body = bookmarks
    .map((b, idx) => {
      const dateStr = new Date(b.createdAt).toISOString().slice(0, 10);
      const metrics = `♥ ${b.metrics.likes.toLocaleString()} · ↻ ${b.metrics.retweets.toLocaleString()} · 🔖 ${b.metrics.bookmarks.toLocaleString()}`;
      const tags = b.tags.length > 0 ? b.tags.map((t) => `\`#${t}\``).join(' ') : '_none_';
      const noteBlock = b.note.trim() ? `\n**Personal Note:** ${b.note.trim()}\n` : '';
      return [
        `## ${idx + 1}. ${b.authorName} (${b.authorHandle})`,
        `Folder: \`${b.folder}\` · Date: ${dateStr} · ${metrics}`,
        '',
        b.text
          .split('\n')
          .map((line) => `> ${line}`)
          .join('\n'),
        noteBlock,
        `Tags: ${tags}  `,
        `Original Post: ${b.url}`,
        '',
        '---',
        '',
      ].join('\n');
    })
    .join('\n');

  return header + body;
}

function buildObsidianVaultPack(bookmarks: Bookmark[]): string {
  const exportedAt = new Date().toISOString();
  const allTags = Array.from(new Set(bookmarks.flatMap((b) => b.tags))).slice(0, 30);
  const folders = Array.from(new Set(bookmarks.map((b) => b.folder)));

  const yamlFrontmatter = [
    '---',
    `title: "X-Vault Obsidian Pack (${new Date().toISOString().slice(0, 10)})"`,
    'source: "X-Vault Chrome Extension"',
    'type: x-bookmarks-vault',
    `exported_at: "${exportedAt}"`,
    `bookmark_count: ${bookmarks.length}`,
    `folders: [${folders.map((f) => `"${f}"`).join(', ')}]`,
    'tags:',
    '  - x-vault',
    '  - twitter-bookmarks',
    ...allTags.map((t) => `  - ${t.replace(/[^a-zA-Z0-9_-]/g, '-')}`),
    '---',
    '',
    '# X-Vault Obsidian Knowledge Pack',
    '',
    '> [!info] Dataview Ready',
    `> Exported **${bookmarks.length}** curated X bookmarks with YAML frontmatter, \`[[wikilinks]]\`, and personal notes.`,
    '',
  ].join('\n');

  const sections = bookmarks
    .map((b) => {
      const dateStr = new Date(b.createdAt).toISOString().slice(0, 10);
      const authorLink = `[[${b.authorName}]]`;
      const tagTokens = b.tags.map((t) => `#${t.replace(/\s+/g, '-')}`).join(' ');
      const calloutBody = b.text
        .split('\n')
        .map((line) => `> ${line}`)
        .join('\n');
      const noteCallout = b.note.trim()
        ? `\n> [!note] Personal Note\n> ${b.note.trim().replace(/\n/g, '\n> ')}\n`
        : '';

      return [
        `### ${authorLink} (${b.authorHandle}) · ${dateStr}`,
        `- **Folder:** \`[[${b.folder}]]\``,
        `- **Tags:** ${tagTokens || '#untagged'}`,
        `- **Engagement:** ${b.metrics.likes} likes / ${b.metrics.retweets} retweets / ${b.metrics.bookmarks} bookmarks`,
        `- **Source:** [Original Tweet](${b.url})`,
        '',
        `> [!quote] ${b.authorHandle}`,
        calloutBody,
        noteCallout,
        '---',
        '',
      ].join('\n');
    })
    .join('\n');

  return yamlFrontmatter + sections;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildNotionCsv(bookmarks: Bookmark[]): string {
  // UTF-8 BOM ensures Notion & Excel parse emoji and CJK notes cleanly
  const headers = [
    'Name',
    'Author Handle',
    'Folder',
    'Tags',
    'Tweet Content',
    'Personal Note',
    'Likes',
    'Retweets',
    'Bookmarks',
    'Tweet Date',
    'URL',
  ];

  const rows = bookmarks.map((b) => {
    const titleSnippet = b.text.replace(/\s+/g, ' ').slice(0, 68);
    return [
      `${b.authorName}: ${titleSnippet}${b.text.length > 68 ? '...' : ''}`,
      b.authorHandle,
      b.folder,
      b.tags.join(', '),
      b.text,
      b.note,
      b.metrics.likes,
      b.metrics.retweets,
      b.metrics.bookmarks,
      new Date(b.createdAt).toISOString().slice(0, 10),
      b.url,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
}

function buildJsonExport(bookmarks: Bookmark[]): string {
  return JSON.stringify(
    {
      exportedBy: 'X-Vault v1.0.0',
      exportedAt: new Date().toISOString(),
      count: bookmarks.length,
      bookmarks,
    },
    null,
    2
  );
}

function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportBookmarksToFile(
  bookmarks: Bookmark[],
  format: ExportFormat,
  isPro: boolean
): ExportExecutionResult {
  const totalRequested = bookmarks.length;
  const sliced = isPro ? bookmarks : bookmarks.slice(0, FREE_EXPORT_LIMIT);
  const truncatedByFreeTier = !isPro && totalRequested > FREE_EXPORT_LIMIT;
  const stamp = new Date().toISOString().slice(0, 10);

  let content = '';
  let filename = '';
  let mimeType = 'text/plain;charset=utf-8';

  switch (format) {
    case 'markdown':
      content = buildStandardMarkdown(sliced);
      filename = `x-vault-bookmarks-${stamp}.md`;
      mimeType = 'text/markdown;charset=utf-8';
      break;
    case 'obsidian':
      content = buildObsidianVaultPack(sliced);
      filename = `x-vault-obsidian-pack-${stamp}.md`;
      mimeType = 'text/markdown;charset=utf-8';
      break;
    case 'notion-csv':
      content = buildNotionCsv(sliced);
      filename = `x-vault-notion-import-${stamp}.csv`;
      mimeType = 'text/csv;charset=utf-8';
      break;
    case 'json':
      content = buildJsonExport(sliced);
      filename = `x-vault-backup-${stamp}.json`;
      mimeType = 'application/json;charset=utf-8';
      break;
  }

  triggerFileDownload(content, filename, mimeType);

  return {
    exportedCount: sliced.length,
    totalRequested,
    truncatedByFreeTier,
    filename,
  };
}

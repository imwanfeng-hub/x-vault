import type {
  AiProviderPreset,
  AiSettings,
  Bookmark,
  BookmarkFolder,
} from '../types/bookmark';
import { autoCategorizeText } from './storage';

export const AI_PROVIDER_PRESETS: Record<
  AiProviderPreset,
  { label: string; baseUrl: string; defaultModel: string; hint: string }
> = {
  openai: {
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    hint: 'Fast, low-cost JSON & synthesis (~$0.002/digest)',
  },
  deepseek: {
    label: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    hint: 'Ultra-cheap OpenAI-compatible API',
  },
  openrouter: {
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'openai/gpt-4o-mini',
    hint: 'Access Claude, Gemini, GPT & Llama with 1 key',
  },
  custom: {
    label: 'Custom OpenAI-Compatible',
    baseUrl: 'http://localhost:11434/v1',
    defaultModel: 'llama3.1',
    hint: 'Works with Ollama, LM Studio, or any /chat/completions endpoint',
  },
};

export interface AutoTagSuggestion {
  id: string;
  folder: BookmarkFolder;
  tags: string[];
}

export interface DigestResult {
  markdown: string;
  suggestions: AutoTagSuggestion[];
  mode: 'live-byok' | 'mock-preview';
  modelUsed: string;
  analyzedCount: number;
}

/**
 * Generates a realistic, dynamically computed Mock AI Weekly Digest & Auto-Tag suggestions
 * from the actual bookmarks passed in — requires zero API key!
 */
export async function generateMockAiDigest(
  bookmarks: Bookmark[]
): Promise<DigestResult> {
  await new Promise((r) => setTimeout(r, 700));

  const sample = bookmarks.slice(0, 20);
  const byFolder: Record<BookmarkFolder, Bookmark[]> = {
    'ai-agents': [],
    'indie-hacking': [],
    'design-ui': [],
    'growth-x': [],
    uncategorized: [],
  };

  for (const b of sample) {
    const inferred = b.folder === 'uncategorized' ? autoCategorizeText(b.text) : b.folder;
    byFolder[inferred].push(b);
  }

  const topEngaged = [...sample]
    .sort(
      (a, b) =>
        b.metrics.likes +
        b.metrics.bookmarks * 2 -
        (a.metrics.likes + a.metrics.bookmarks * 2)
    )
    .slice(0, 4);

  const today = new Date().toISOString().slice(0, 10);

  const lines: string[] = [
    `# X-Vault Weekly Knowledge Digest (${today})`,
    '',
    `> **Mock AI Preview** · Analyzed **${sample.length}** bookmarks locally with zero server calls.`,
    '',
    '## 1. Executive Synthesis',
    `Your saved signals this cycle cluster strongly around **${
      byFolder['ai-agents'].length
    } AI & Agents** notes, **${
      byFolder['indie-hacking'].length
    } Indie Hacking** playbooks, **${
      byFolder['design-ui'].length
    } Design & UI** craft details, and **${
      byFolder['growth-x'].length
    } Growth & X** distribution tactics.`,
    '',
    'Three recurring thesis patterns stand out across authors:',
    '- **Local-First + BYOK Wins Margin:** Indie builders are replacing heavy backend RAG wrappers with zero-server browser extensions + Bring Your Own Key AI workflows.',
    '- **Fast Deterministic Search Before LLMs:** Lexical instant search + tags handle 90% of daily retrieval; LLMs shine at periodic synthesis and categorization.',
    '- **Craft & Zero-Friction Demos Convert:** Interactive demos without signup walls paired with $15 one-time pricing consistently beat generic monthly SaaS subscriptions.',
    '',
    '## 2. Highest-Signal Bookmarks',
    ...topEngaged.map((b, idx) => {
      const snippet = b.text.replace(/\s+/g, ' ').slice(0, 130);
      return `${idx + 1}. **${b.authorName}** (${b.authorHandle}) — "${snippet}${
        b.text.length > 130 ? '...' : ''
      }" *(♥ ${b.metrics.likes.toLocaleString()} · 🔖 ${b.metrics.bookmarks.toLocaleString()})*`;
    }),
    '',
    '## 3. Recommended Actions This Week',
    '- [ ] Export your top tagged bookmarks into your **Obsidian Vault** with YAML frontmatter for long-term retrieval.',
    '- [ ] Review your **Personal Notes** on high-engagement bookmarks and convert 1 insight into a shipped feature or thread.',
    '- [ ] Apply the suggested auto-tags below so future searches surface related ideas in `< 1ms`.',
  ];

  const suggestions: AutoTagSuggestion[] = sample.map((b) => {
    const inferredFolder = autoCategorizeText(b.text);
    const enrichedTags = new Set(b.tags);
    const lower = b.text.toLowerCase();

    if (lower.includes('obsidian') || lower.includes('markdown')) enrichedTags.add('pkm');
    if (lower.includes('byok') || lower.includes('api')) enrichedTags.add('byok');
    if (lower.includes('pricing') || lower.includes('one-time')) enrichedTags.add('monetization');
    if (lower.includes('chrome')) enrichedTags.add('chrome-ext');
    if (lower.includes('agent') || lower.includes('context')) enrichedTags.add('agents');
    if (lower.includes('linear') || lower.includes('raycast')) enrichedTags.add('craft-ui');
    if (enrichedTags.size === 0) enrichedTags.add('insight');

    return {
      id: b.id,
      folder: inferredFolder,
      tags: Array.from(enrichedTags).slice(0, 5),
    };
  });

  return {
    markdown: lines.join('\n'),
    suggestions,
    mode: 'mock-preview',
    modelUsed: 'mock-preview-local-engine',
    analyzedCount: sample.length,
  };
}

/**
 * Calls the user's own OpenAI-compatible endpoint directly from the browser (BYOK).
 * Zero proxy servers, zero backend AI cost, 100% private.
 */
export async function generateLiveByokDigest(
  bookmarks: Bookmark[],
  settings: AiSettings
): Promise<DigestResult> {
  if (!settings.apiKey.trim()) {
    throw new Error('Missing API Key. Enter your API key in BYOK settings or use Mock AI Preview.');
  }

  const sample = bookmarks.slice(0, 25);
  const compactItems = sample.map((b) => ({
    id: b.id,
    author: `${b.authorName} (${b.authorHandle})`,
    folder: b.folder,
    tags: b.tags,
    likes: b.metrics.likes,
    text: b.text.slice(0, 420),
    note: b.note.slice(0, 160),
  }));

  const endpoint = `${settings.baseUrl.replace(/\/+$/, '')}/chat/completions`;

  const systemPrompt = [
    'You are X-Vault, an elite personal knowledge synthesis assistant.',
    'Analyze the user\'s X bookmarks and return ONLY valid JSON matching this schema:',
    '{',
    '  "digestMarkdown": "Structured Markdown weekly digest with Executive Themes, Key Insights citing @handles, and 3 Actionable Takeaways",',
    '  "suggestions": [',
    '    { "id": "<bookmark id>", "folder": "ai-agents|indie-hacking|design-ui|growth-x|uncategorized", "tags": ["tag1", "tag2", "tag3"] }',
    '  ]',
    '}',
    'Keep tags lowercase kebab-case (max 4 tags per bookmark). Do not wrap JSON in markdown fences if avoidable.',
  ].join('\n');

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.apiKey.trim()}`,
    },
    body: JSON.stringify({
      model: settings.model.trim() || 'gpt-4o-mini',
      temperature: 0.3,
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: `Synthesize and categorize these ${compactItems.length} bookmarks:\n${JSON.stringify(
            compactItems
          )}`,
        },
      ],
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(
      `LLM API returned HTTP ${response.status}: ${errText.slice(0, 180) || response.statusText}`
    );
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  const rawContent = payload.choices?.[0]?.message?.content?.trim() || '';
  if (!rawContent) {
    throw new Error('Model returned an empty response.');
  }

  // Extract JSON safely even if the model wraps it in ```json ... ```
  const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
  let markdown = rawContent;
  let suggestions: AutoTagSuggestion[] = [];

  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0]) as {
        digestMarkdown?: string;
        suggestions?: Array<{ id?: string; folder?: string; tags?: string[] }>;
      };

      if (typeof parsed.digestMarkdown === 'string' && parsed.digestMarkdown.trim()) {
        markdown = parsed.digestMarkdown.trim();
      }

      const validFolders = new Set<BookmarkFolder>([
        'ai-agents',
        'indie-hacking',
        'design-ui',
        'growth-x',
        'uncategorized',
      ]);

      if (Array.isArray(parsed.suggestions)) {
        suggestions = parsed.suggestions
          .filter((s): s is { id: string; folder?: string; tags?: string[] } =>
            Boolean(s && typeof s.id === 'string')
          )
          .map((s) => ({
            id: s.id,
            folder: validFolders.has(s.folder as BookmarkFolder)
              ? (s.folder as BookmarkFolder)
              : 'uncategorized',
            tags: Array.isArray(s.tags)
              ? s.tags
                  .map((t) => String(t).trim().toLowerCase().replace(/^#/, ''))
                  .filter(Boolean)
                  .slice(0, 5)
              : [],
          }));
      }
    } catch {
      // Fallback: display raw markdown cleanly
      markdown = rawContent;
    }
  }

  return {
    markdown,
    suggestions,
    mode: 'live-byok',
    modelUsed: settings.model,
    analyzedCount: sample.length,
  };
}

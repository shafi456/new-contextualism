/**
 * Markdown rendering with scholarly citations.
 *
 * Editors cite a record by its file name: [@reza-2025-deltaic-bangladesh], or
 * several at once: [@key-one; @key-two]. Citations become author–date links
 * to the page's bibliography. Unknown keys fail the build.
 */
import { Marked } from 'marked';
import { escapeHtml, slugify } from './format';
import { url } from './url';

const marked = new Marked({ gfm: true, breaks: false });

marked.use({
  renderer: {
    heading({ tokens, depth }) {
      const html = this.parser.parseInline(tokens);
      const id = slugify(decodeEntities(html.replace(/<[^>]+>/g, '')));
      return `<h${depth} id="${id}">${html}</h${depth}>\n`;
    },
    /**
     * Callouts: a blockquote that opens with [!PENDING] marks material that
     * has not yet been documented; [!NOTE] marks an editorial note. Text after
     * the marker on the same line becomes the callout's label.
     */
    blockquote({ tokens }) {
      const body = this.parser.parse(tokens);
      const m = body.match(/^<p>\[!(PENDING|NOTE)\][ \t]*([^\n<]*)\n?/);
      if (!m) return `<blockquote>\n${body}</blockquote>\n`;
      const kind = m[1].toLowerCase();
      const title = m[2].trim() || (kind === 'pending' ? 'Awaiting documentation' : 'Editorial note');
      const rest = `<p>${body.slice(m[0].length)}`.replace(/^<p><\/p>\n?/, '');
      const cls = kind === 'pending' ? 'callout pending' : 'callout callout--note';
      return `<div class="${cls}"><span class="label">${title}</span>${rest}</div>\n`;
    },
    link({ href, title, tokens }) {
      const text = this.parser.parseInline(tokens);
      const external = /^https?:\/\//.test(href);
      const t = title ? ` title="${escapeHtml(title)}"` : '';
      // Internal links written as /path/ are given the site's base path.
      return `<a href="${escapeHtml(url(href))}"${t}${external ? ' class="ext"' : ''}>${text}</a>`;
    },
  },
});

const ENTITIES: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
const decodeEntities = (s: string) => s.replace(/&(?:amp|lt|gt|quot|#39);/g, (e) => ENTITIES[e]);

// The rich-text editor saves a citation as \[@key] and may escape _ in a key; both forms are read.
const CITATION = /\\?\[(@[\w.\\-]+(?:\s*;\s*@[\w.\\-]+)*)\\?\]/g;
const cleanKey = (k: string) => k.trim().replace(/\\/g, '').replace(/^@/, '');

export interface CiteContext {
  /** Returns the author–date label for a key; throws for unknown keys. */
  label: (key: string) => string;
  onCite?: (key: string) => void;
  href?: (key: string) => string;
  /** Remove citations from the text instead of rendering them. */
  hide?: boolean;
}

function citations(src: string, ctx: CiteContext): string {
  // Hidden citations are removed with the space before them; the keys are still checked.
  if (ctx.hide)
    return src.replace(new RegExp(`[ \t]*${CITATION.source}`, 'g'), (_m, group: string) => {
      group.split(';').map(cleanKey).forEach((k) => ctx.label(k));
      return '';
    });
  return src.replace(CITATION, (_match, group: string) => {
    const keys = group.split(';').map(cleanKey);
    const links = keys.map((key) => {
      const label = ctx.label(key);
      ctx.onCite?.(key);
      const href = ctx.href ? ctx.href(key) : `#ref-${key}`;
      return `<a class="cite" href="${href}">${escapeHtml(label)}</a>`;
    });
    return `<span class="citation">(${links.join('; ')})</span>`;
  });
}

export function renderMarkdown(src: string | undefined, ctx: CiteContext): string {
  if (!src?.trim()) return '';
  return marked.parse(citations(src, ctx), { async: false }) as string;
}

/** Markdown without citations, for profile and description texts written in the rich-text editor. */
export function renderPlain(src: string | undefined): string {
  if (!src?.trim()) return '';
  return marked.parse(src, { async: false }) as string;
}

/**
 * A text divided where an image may stand: before each sub-heading if it has
 * any, otherwise between paragraphs. A line that introduces what follows (all
 * in bold, or before a list) stays with it.
 */
export function textParts(src: string | undefined): string[] {
  if (!src?.trim()) return [];
  const blocks = marked.lexer(src).filter((t) => t.type !== 'space');
  const headed = blocks.slice(1).some((t) => t.type === 'heading');
  const parts: string[] = [];
  blocks.forEach((t, i) => {
    const before = blocks[i - 1];
    const leadsIn = before && (before.type === 'heading' || /^\*\*[^*]+\*\*$/.test(before.raw.trim()));
    const follows = ['list', 'blockquote', 'table', 'code'].includes(t.type);
    const starts = i === 0 || (headed ? t.type === 'heading' : !leadsIn && !follows);
    if (starts) parts.push(t.raw);
    else parts[parts.length - 1] += `\n\n${t.raw}`;
  });
  return parts;
}

export function renderInline(src: string | undefined, ctx: CiteContext): string {
  if (!src?.trim()) return '';
  return marked.parseInline(citations(src, ctx), { async: false }) as string;
}

/** Keys cited in a Markdown string, in order of first appearance. */
export function citedKeys(src: string | undefined): string[] {
  if (!src) return [];
  const out: string[] = [];
  for (const m of src.matchAll(CITATION)) {
    for (const k of m[1].split(';')) {
      const key = cleanKey(k);
      if (!out.includes(key)) out.push(key);
    }
  }
  return out;
}

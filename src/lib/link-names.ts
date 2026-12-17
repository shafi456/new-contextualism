/**
 * Links people's names to their profiles in the finished page. Editors only
 * write the name: wherever the running text (class "prose") has the full name
 * of someone with a published profile, the first mention on the page becomes
 * a link. Headings, titles in italics, quotations of code and text that is
 * already a link are left alone.
 *
 * A profile panel is read as a page of its own, and never links to itself.
 */
import { escapeHtml } from './format';

export interface Linked {
  name: string;
  href: string;
}

const TOKEN = /<!--[\s\S]*?-->|<(script|style|template)\b[\s\S]*?<\/\1>|<\/?[a-zA-Z](?:"[^"]*"|'[^']*'|[^>"'])*>/g;
const VOID = new Set(['area', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const SKIP = new Set(['a', 'button', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'em', 'i', 'cite', 'code', 'pre', 'svg', 'textarea', 'title']);
const HEADING = /^h[1-6]$/;

interface Open {
  tag: string;
  prose: boolean;
  skip: boolean;
  /** The people already linked, on the page or in the panel. */
  seen: Set<string>;
}

export function linkNames(html: string, people: Linked[], except: string[] = []): string {
  // Only full names: a single word could be anyone. Longer names first.
  const list = people.filter((p) => /\S\s+\S/.test(p.name.trim())).sort((a, b) => b.name.length - a.name.length);
  if (!list.length) return html;
  const key = (s: string) => s.replace(/\s+/g, ' ').trim();
  const byName = new Map(list.map((p) => [key(escapeHtml(p.name)), p]));
  const pattern = [...byName.keys()].map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+')).join('|');
  const NAMES = new RegExp(`(?<![\\p{L}\\p{N}])(?:${pattern})(?![\\p{L}\\p{N}])`, 'gu');

  const stack: Open[] = [{ tag: '', prose: false, skip: false, seen: new Set(except) }];
  const top = () => stack[stack.length - 1];

  const text = (s: string): string => {
    const at = top();
    // A name that is linked already, or that heads a panel, is not linked again.
    if (at.skip) {
      const p = byName.get(key(s));
      const inLink = stack.some((o) => o.tag === 'a');
      const heads = stack.some((o) => HEADING.test(o.tag)) && stack.some((o) => o.tag === 'dialog');
      if (p && (inLink || heads)) at.seen.add(p.name);
      return s;
    }
    if (!at.prose) return s;
    return s.replace(NAMES, (found) => {
      const p = byName.get(key(found))!;
      if (at.seen.has(p.name)) return found;
      at.seen.add(p.name);
      return `<a href="${escapeHtml(p.href)}">${found}</a>`;
    });
  };

  let out = '';
  let last = 0;
  for (const m of html.matchAll(TOKEN)) {
    out += text(html.slice(last, m.index)) + m[0];
    last = m.index + m[0].length;
    const t = m[0].match(/^<(\/?)([a-zA-Z][\w-]*)/);
    if (!t || m[1]) continue;
    const tag = t[2].toLowerCase();
    if (t[1]) {
      const i = stack.findLastIndex((o) => o.tag === tag);
      if (i > 0) stack.length = i;
    } else if (!VOID.has(tag) && !m[0].endsWith('/>')) {
      const at = top();
      stack.push({
        tag,
        prose: at.prose || /\sclass="(?:[^"]*\s)?prose(?:\s[^"]*)?"/.test(m[0]),
        skip: at.skip || SKIP.has(tag),
        seen: tag === 'dialog' ? new Set() : at.seen,
      });
    }
  }
  return out + text(html.slice(last));
}

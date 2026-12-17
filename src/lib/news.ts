/**
 * News: the items written in src/content/news, and the short list on the home
 * page, to which open calls and forthcoming events are added by themselves.
 */
import type { ImageMetadata } from 'astro';
import { CALL_TYPES, eventIsUpcoming, openCalls, type Registry } from './content';
import { formatDate, stripMarkdown } from './format';
import { isPublic } from './ia';
import { EVENT_TYPE_LABELS } from './provenance';
import { to } from './routes';
import { settings } from './site';
import { sitePath, url } from './url';

export interface NewsItem {
  id: string;
  title: string;
  date?: Date;
  image?: ImageMetadata;
  /** The item's text, as written (Markdown). */
  body: string;
  pinned: boolean;
  /** Where its link leads, if it has a usable one. */
  link?: { href: string; external: boolean };
}

const clip = (text: string, n: number) => (text.length <= n ? text : `${text.slice(0, n).replace(/\s+\S*$/, '')}…`);

/** An address as an editor may type it: a page of this site, a full address, or "www.…". */
function newsLink(value: string | undefined): NewsItem['link'] {
  let v = value?.trim() ?? '';
  if (!v) return undefined;
  if (/^(www\.)?newcontextualism\.org(\/|$)/i.test(v) || /^www\./i.test(v)) v = `https://${v}`;
  const own = v.match(/^https?:\/\/(?:www\.)?newcontextualism\.org(\/.*)?$/i);
  if (own) v = own[1] ?? '/';
  if (v.startsWith('/') && !v.startsWith('//')) return isPublic(v.replace(/[?#].*$/, '')) ? { href: url(v), external: false } : undefined;
  return URL.canParse(v) && /^(https?|mailto):/i.test(v) ? { href: v, external: true } : undefined;
}

/** All news, kept-at-top items first, then the newest. Items with neither title nor text are left out. */
export function newsItems(reg: Registry): NewsItem[] {
  if (!isPublic('/community/news/')) return [];
  return reg.news
    .map((n) => {
      const body = n.body?.trim() ?? '';
      const inName = n.id.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
      const fromName = inName ? new Date(inName) : undefined;
      return {
        id: n.id,
        title: n.data.title.trim() || clip(stripMarkdown(body), 80),
        date: n.data.date ?? (fromName && !Number.isNaN(fromName.getTime()) ? fromName : undefined),
        image: n.data.image as ImageMetadata | undefined,
        body,
        pinned: n.data.pinned,
        link: newsLink(n.data.link),
      };
    })
    .filter((n) => n.title)
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0) || a.title.localeCompare(b.title));
}

export interface Headline {
  title: string;
  label: string;
  text: string;
  image?: ImageMetadata;
  href: string;
  external: boolean;
}

const YEAR = 365 * 24 * 60 * 60 * 1000;

/**
 * The home page's list: news of the past year (kept-at-top items stay longer),
 * with up to two open calls or forthcoming events among them.
 */
export function headlines(reg: Registry, max = 4, now = new Date()): Headline[] {
  if (!isPublic('/community/news/')) return [];
  const news = newsItems(reg)
    .filter((n) => n.pinned || (n.date && now.getTime() - n.date.getTime() < YEAR))
    .map((n) => ({
      title: n.title,
      label: n.date ? formatDate(n.date) : 'News',
      text: clip(stripMarkdown(n.body), 320),
      image: n.image,
      href: n.link?.href ?? url(`/community/news/#${n.id}`),
      external: n.link?.external ?? false,
      pinned: n.pinned,
      at: n.date?.getTime() ?? 0,
    }));
  const calls = isPublic('/community/calls/') ? openCalls(reg) : [];
  const events = isPublic('/community/events/')
    ? reg.events.filter((e) => !e.data.archived && !CALL_TYPES.includes(e.data.type) && eventIsUpcoming(e, now))
    : [];
  const auto = [...calls, ...events]
    .map((e) => {
      const call = CALL_TYPES.includes(e.data.type);
      const date = call ? e.data.deadline && `apply by ${formatDate(e.data.deadline)}` : formatDate(e.data.start);
      return {
        title: e.data.title,
        label: [EVENT_TYPE_LABELS[e.data.type], date].filter(Boolean).join(' · '),
        text: clip(e.data.summary, 180),
        image: e.data.poster?.src as ImageMetadata | undefined,
        href: call ? url(`/community/calls/#${e.id}`) : to.event(e.id),
        external: false,
        pinned: false,
        at: Math.min(e.data.start.getTime(), now.getTime()),
      };
    })
    .filter((e) => !news.some((n) => n.href === e.href))
    .sort((a, b) => b.at - a.at)
    .slice(0, 2);
  const all = [...news, ...auto].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.at - a.at);
  const shown = all.slice(0, max);
  // Newer news does not push the latest call or event off the list: it keeps the last place.
  if (auto.length && !shown.some((n) => auto.includes(n as (typeof auto)[number])) && !shown.at(-1)?.pinned) shown[shown.length - 1] = auto[0];
  return shown;
}

/** Runs on every page as it is built: links people's names to their profiles. */
import { defineMiddleware } from 'astro:middleware';
import { founder, personHref, registry } from './lib/content';
import { linkNames } from './lib/link-names';
import { peopleNames } from './lib/site';
import { to } from './lib/routes';

/** Pages whose names stand in citations to be copied. */
const PLAIN = ['/research/citation/'];

export const onRequest = defineMiddleware(async ({ url }, next) => {
  const response = await next();
  if (!response.headers.get('content-type')?.includes('text/html')) return response;
  const path = url.pathname.endsWith('/') ? url.pathname : `${url.pathname}/`;
  if (PLAIN.some((p) => path.endsWith(p))) return response;

  const reg = await registry();
  const f = founder(reg)?.data.name;
  const people = [...(f ? [f] : []), ...peopleNames].flatMap((name) => {
    const href = personHref(reg, name);
    return href ? [{ name, href }] : [];
  });
  // The founder's own page does not link to itself.
  const own = f && to.founder().split('#')[0] === path ? [f] : [];
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  return new Response(linkNames(await response.text(), people, own), { status: response.status, statusText: response.statusText, headers });
});

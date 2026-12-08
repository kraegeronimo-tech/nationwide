import { useEffect, useState } from 'react';

export const PAGES = ['overview', 'bills', 'income', 'suppliers', 'report'];

function parse() {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [path, qs = ''] = raw.split('?');
  const page = PAGES.includes(path) ? path : 'overview';
  return { page, query: Object.fromEntries(new URLSearchParams(qs)) };
}

export function useRoute() {
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const on = () => setRoute(parse());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export function hrefFor(page, query) {
  const qs = query ? new URLSearchParams(query).toString() : '';
  return `#/${page}${qs ? `?${qs}` : ''}`;
}

export function go(page, query) {
  window.location.hash = hrefFor(page, query);
  window.scrollTo({ top: 0 });
}

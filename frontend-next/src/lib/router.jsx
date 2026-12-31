'use client';

// The router functions the pages use, on top of the Next.js router.
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import NextLink from 'next/link';
import { useParams, usePathname, useRouter, useSearchParams as useNextSearchParams } from 'next/navigation';

// Data handed to the next page (such as the order just placed). It survives a refresh, not a new visit.
const PREFIX = 'mb_state:';
if (typeof window !== 'undefined') {
  try {
    if (performance.getEntriesByType('navigation')[0]?.type === 'navigate') {
      Object.keys(sessionStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => sessionStorage.removeItem(k));
    }
  } catch {
    // storage is blocked: pages simply get no state
  }
}
const saveState = (to, state) => {
  const key = PREFIX + to.split(/[?#]/)[0];
  try {
    if (state) sessionStorage.setItem(key, JSON.stringify(state));
    else sessionStorage.removeItem(key);
  } catch {
    // storage is blocked
  }
};
const readState = (pathname) => {
  try {
    return sessionStorage.getItem(PREFIX + pathname);
  } catch {
    return null;
  }
};
const noSubscribe = () => () => {};

export const useLocation = () => {
  const pathname = usePathname();
  const raw = useSyncExternalStore(noSubscribe, () => readState(pathname), () => null);
  return { pathname, state: raw ? JSON.parse(raw) : null };
};

export const useNavigate = () => {
  const router = useRouter();
  return useCallback(
    (to, { replace = false, state } = {}) => {
      saveState(to, state);
      if (replace) router.replace(to);
      else router.push(to);
    },
    [router]
  );
};

export const Navigate = ({ to, state, replace }) => {
  const navigate = useNavigate();
  useEffect(() => {
    navigate(to, { state, replace });
    // Only when the target changes: `state` is a new object on every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to, navigate]);
  return null;
};

export const Link = ({ to, state, onClick, ...props }) => (
  <NextLink
    href={to}
    onClick={(e) => {
      saveState(to, state);
      onClick?.(e);
    }}
    {...props}
  />
);

/** Link that gets the class "active" on its own page, and on pages below it unless `end` is set. */
export const NavLink = ({ to, end = false, className = '', ...props }) => {
  const pathname = usePathname();
  const active = pathname === to || (!end && pathname.startsWith(`${to}/`));
  return <Link to={to} className={`${className} ${active ? 'active' : ''}`.trim() || undefined} aria-current={active ? 'page' : undefined} {...props} />;
};

/** Filters live in the address. Changing them does not reload the page from the server. */
export const useSearchParams = () => {
  const params = useNextSearchParams();
  const setParams = useCallback((next) => {
    const query = new URLSearchParams(next).toString();
    window.history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
  }, []);
  return [params, setParams];
};

export { useParams };

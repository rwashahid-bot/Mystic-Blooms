import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { USE_MOCK } from '../../services/http';
import { seoService } from '../../services/growthService';
import { applySeo } from '../../utils/seoTags';
import { pauseTracking, startTracking } from '../../utils/tracking';

/** Keeps the <head> tags, redirects and Google tags in step with the current page. */
const SeoManager = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { isAdmin, loading } = useAuth();
  // Password-reset links hold a secret in the address, which must not reach Google
  const untracked = pathname.startsWith('/admin') || pathname === '/reset-password' || isAdmin;

  useEffect(() => {
    if (USE_MOCK || pathname.startsWith('/admin')) return undefined;
    let active = true;
    seoService
      .page(pathname)
      .then((page) => {
        if (!active) return;
        if (!page.redirect) applySeo(page);
        else if (page.redirect.startsWith('/')) navigate(page.redirect, { replace: true });
        else window.location.replace(page.redirect);
      })
      .catch(() => {}); // the page keeps the title set by usePageTitle
    return () => {
      active = false;
    };
  }, [pathname, navigate]);

  useEffect(() => {
    if (USE_MOCK || loading) return;
    pauseTracking(untracked);
    if (!untracked) seoService.tracking().then(startTracking).catch(() => {});
  }, [untracked, loading]);

  return null;
};

export default SeoManager;

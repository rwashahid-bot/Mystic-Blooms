import { useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLocation } from '../../lib/router';
import { seoService } from '../../services/growthService';
import { pauseTracking, startTracking } from '../../utils/tracking';

/** Loads the Google tags set in Admin > Google. The team and private pages are not counted. */
const TrackingManager = () => {
  const { pathname } = useLocation();
  const { isAdmin, loading } = useAuth();
  // Password-reset links hold a secret in the address, which must not reach Google
  const untracked = pathname.startsWith('/admin') || pathname === '/reset-password' || isAdmin;

  useEffect(() => {
    if (loading) return;
    pauseTracking(untracked);
    if (!untracked) seoService.tracking().then(startTracking).catch(() => {});
  }, [untracked, loading]);

  return null;
};

export default TrackingManager;

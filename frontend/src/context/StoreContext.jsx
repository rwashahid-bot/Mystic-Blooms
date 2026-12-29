import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { contentService } from '../services/contentService';
import { categoryService } from '../services/categoryService';
import { USE_MOCK } from '../services/http';
import { seedSettings, seedCms } from '../data/seedData';
import Loader from '../components/Loader/Loader';
import EmptyState from '../components/EmptyState/EmptyState';

const StoreContext = createContext(null);

/** Public store data shared by every page: settings, published CMS content and categories. */
export const StoreProvider = ({ children }) => {
  const [settings, setSettings] = useState(seedSettings);
  const [cms, setCms] = useState(seedCms);
  const [categories, setCategories] = useState([]);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [s, c, cats] = await Promise.all([contentService.getSettings(), contentService.getCms(), categoryService.list()]);
      setSettings(s);
      setCms(c);
      setCategories(cats);
      setFailed(false);
      setReady(true);
    } catch (e) {
      console.error('Failed to load store data', e);
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Never show sample prices or bank details as if they were real
  if (!USE_MOCK && !ready) {
    if (!failed) return <Loader fullPage />;
    return <EmptyState icon="🥀" title="We could not load the shop" message="Please check your connection and try again." actionText="Try again" onAction={refresh} />;
  }

  return <StoreContext.Provider value={{ settings, cms, categories, ready, refresh }}>{children}</StoreContext.Provider>;
};

export const useStore = () => useContext(StoreContext);

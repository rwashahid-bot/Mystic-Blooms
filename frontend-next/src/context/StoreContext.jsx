'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { contentService } from '../services/contentService';
import { categoryService } from '../services/categoryService';

const StoreContext = createContext(null);

/**
 * Public store data shared by every page: settings, published CMS content and categories.
 * `initial` comes from the server, so the first HTML already has it. It can be a minute old,
 * so the newest version is loaded in the background.
 */
export const StoreProvider = ({ initial, children }) => {
  const [store, setStore] = useState(initial);

  const refresh = useCallback(async () => {
    try {
      const [settings, cms, categories] = await Promise.all([contentService.getSettings(), contentService.getCms(), categoryService.list()]);
      setStore({ settings, cms, categories });
    } catch (e) {
      console.error('Failed to refresh store data', e);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return <StoreContext.Provider value={{ ...store, refresh }}>{children}</StoreContext.Provider>;
};

export const useStore = () => useContext(StoreContext);

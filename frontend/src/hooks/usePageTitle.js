import { useEffect } from 'react';
import { isSeoManaged } from '../utils/seoTags';

/** Sets a basic title and description until SeoManager applies the ones from the SEO settings. */
export const usePageTitle = (title, description) => {
  useEffect(() => {
    if (isSeoManaged()) return;
    document.title = title ? `${title} | Mystic Blooms` : 'Mystic Blooms | Handmade Flowers in Islamabad, Pakistan';
    if (description) {
      const meta = document.querySelector('meta[name="description"]');
      if (meta) meta.setAttribute('content', description);
    }
  }, [title, description]);
};

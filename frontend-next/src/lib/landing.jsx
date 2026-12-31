import Landing from '../views/Landing/Landing';
import { landingPages } from '../data/landingPages';
import { loadProducts } from './api';
import { JsonLd, pageMetadata } from './seo';

/** Builds the route of one entry in data/landingPages.js. */
export const landingPage = (path) => ({
  generateMetadata: () => pageMetadata(path),
  Page: async () => (
    <>
      <JsonLd path={path} />
      <Landing path={path} products={await loadProducts(landingPages.find((p) => p.path === path).products)} />
    </>
  ),
});

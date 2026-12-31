import Home from '../../views/Home/Home';
import { loadProducts } from '../../lib/api';
import { JsonLd, pageMetadata } from '../../lib/seo';

export const generateMetadata = () => pageMetadata('/');

const Page = async () => {
  const [featured, bestsellers, newArrivals] = await Promise.all([
    loadProducts({ featured: true, limit: 4 }),
    loadProducts({ bestseller: true, sort: 'popular', limit: 4 }),
    loadProducts({ isNew: true, sort: 'newest', limit: 4 }),
  ]);
  return (
    <>
      <JsonLd path="/" />
      <Home data={{ featured, bestsellers, newArrivals }} />
    </>
  );
};

export default Page;

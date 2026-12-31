import { notFound } from 'next/navigation';
import ProductDetails from '../../../../views/ProductDetails/ProductDetails';
import { load, loadProducts } from '../../../../lib/api';
import { JsonLd, pageMetadata } from '../../../../lib/seo';

export const generateStaticParams = async () => (await loadProducts()).map((p) => ({ slug: p.slug }));
export const generateMetadata = async ({ params }) => pageMetadata(`/product/${(await params).slug}`);

const Page = async ({ params }) => {
  const { slug } = await params;
  const product = await load(`/products/slug/${slug}`);
  if (!product) notFound();
  const [sameCategory, reviews] = await Promise.all([loadProducts({ category: product.category, limit: 5 }), load(`/products/${product._id}/reviews`)]);
  const related = sameCategory.filter((p) => p._id !== product._id).slice(0, 4);
  return (
    <>
      <JsonLd path={`/product/${slug}`} />
      <ProductDetails key={product._id} initial={{ product, related, reviews: reviews || [] }} />
    </>
  );
};

export default Page;

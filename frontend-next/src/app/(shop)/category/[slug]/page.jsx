import { notFound } from 'next/navigation';
import Category from '../../../../views/Category/Category';
import { load, loadListing } from '../../../../lib/api';
import { JsonLd, pageMetadata } from '../../../../lib/seo';

export const generateMetadata = async ({ params }) => pageMetadata(`/category/${(await params).slug}`);

const Page = async ({ params, searchParams }) => {
  const { slug } = await params;
  const category = await load(`/categories/${slug}`);
  if (!category) notFound();
  return (
    <>
      <JsonLd path={`/category/${slug}`} />
      <Category category={category} {...(await loadListing(await searchParams, slug))} />
    </>
  );
};

export default Page;

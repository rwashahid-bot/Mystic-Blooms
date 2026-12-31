import { notFound } from 'next/navigation';
import { loadPage } from '../../../lib/seo';

/** Any address without a page: an old address that was redirected in Admin > SEO, or a 404. */
const Page = async ({ params }) => {
  await loadPage(`/${(await params).path.join('/')}`);
  notFound();
};

export default Page;

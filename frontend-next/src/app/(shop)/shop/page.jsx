import Shop from '../../../views/Shop/Shop';
import { loadListing } from '../../../lib/api';
import { JsonLd, pageMetadata } from '../../../lib/seo';

export const generateMetadata = () => pageMetadata('/shop');

const Page = async ({ searchParams }) => (
  <>
    <JsonLd path="/shop" />
    <Shop {...(await loadListing(await searchParams))} />
  </>
);

export default Page;

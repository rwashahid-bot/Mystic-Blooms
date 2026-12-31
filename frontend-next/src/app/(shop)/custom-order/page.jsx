import CustomOrder from '../../../views/CustomOrder/CustomOrder';
import { JsonLd, pageMetadata } from '../../../lib/seo';

export const generateMetadata = () => pageMetadata('/custom-order');

const Page = async ({ searchParams }) => {
  await searchParams; // the form reads ?product=, so this page is built per visit
  return (
    <>
      <JsonLd path="/custom-order" />
      <CustomOrder />
    </>
  );
};

export default Page;

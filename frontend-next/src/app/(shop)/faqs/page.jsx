import FAQ from '../../../views/FAQ/FAQ';
import { JsonLd, pageMetadata } from '../../../lib/seo';

export const generateMetadata = () => pageMetadata('/faqs');

const Page = () => (
  <>
    <JsonLd path="/faqs" />
    <FAQ />
  </>
);

export default Page;

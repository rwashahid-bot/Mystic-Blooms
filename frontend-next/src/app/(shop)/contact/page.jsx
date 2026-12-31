import Contact from '../../../views/Contact/Contact';
import { JsonLd, pageMetadata } from '../../../lib/seo';

export const generateMetadata = () => pageMetadata('/contact');

const Page = () => (
  <>
    <JsonLd path="/contact" />
    <Contact />
  </>
);

export default Page;

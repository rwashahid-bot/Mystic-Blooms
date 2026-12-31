import About from '../../../views/About/About';
import { JsonLd, pageMetadata } from '../../../lib/seo';

export const generateMetadata = () => pageMetadata('/about');

const Page = () => (
  <>
    <JsonLd path="/about" />
    <About />
  </>
);

export default Page;

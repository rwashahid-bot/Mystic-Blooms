import TrackOrder from '../../../views/TrackOrder/TrackOrder';
import { JsonLd, pageMetadata } from '../../../lib/seo';

export const generateMetadata = () => pageMetadata('/track-order');

const Page = () => (
  <>
    <JsonLd path="/track-order" />
    <TrackOrder />
  </>
);

export default Page;

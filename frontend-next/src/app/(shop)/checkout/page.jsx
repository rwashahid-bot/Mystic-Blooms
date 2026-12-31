import Checkout from '../../../views/Checkout/Checkout';
import { CartReady } from '../../../routes/guards';
import { pageMetadata } from '../../../lib/seo';

export const generateMetadata = () => pageMetadata('/checkout');

const Page = () => (
  <CartReady>
    <Checkout />
  </CartReady>
);

export default Page;

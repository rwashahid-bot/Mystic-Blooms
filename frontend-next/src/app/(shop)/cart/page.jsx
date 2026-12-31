import Cart from '../../../views/Cart/Cart';
import { CartReady } from '../../../routes/guards';
import { pageMetadata } from '../../../lib/seo';

export const generateMetadata = () => pageMetadata('/cart');

const Page = () => (
  <CartReady>
    <Cart />
  </CartReady>
);

export default Page;

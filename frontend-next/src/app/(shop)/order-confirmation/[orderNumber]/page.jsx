import OrderConfirmation from '../../../../views/OrderConfirmation/OrderConfirmation';
import { pageMetadata } from '../../../../lib/seo';

export const generateMetadata = () => pageMetadata('/order-confirmation');

const Page = () => <OrderConfirmation />;

export default Page;

import MyOrders from '../../../../views/Account/MyOrders/MyOrders';
import { pageMetadata } from '../../../../lib/seo';

export const generateMetadata = () => pageMetadata('/account/orders');

const Page = () => <MyOrders />;

export default Page;

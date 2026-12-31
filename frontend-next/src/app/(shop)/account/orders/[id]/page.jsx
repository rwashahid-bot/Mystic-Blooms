import MyOrderDetails from '../../../../../views/Account/MyOrderDetails/MyOrderDetails';
import { pageMetadata } from '../../../../../lib/seo';

export const generateMetadata = () => pageMetadata('/account/orders');

const Page = () => <MyOrderDetails />;

export default Page;

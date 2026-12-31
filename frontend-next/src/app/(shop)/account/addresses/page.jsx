import Addresses from '../../../../views/Account/Addresses/Addresses';
import { pageMetadata } from '../../../../lib/seo';

export const generateMetadata = () => pageMetadata('/account/addresses');

const Page = () => <Addresses />;

export default Page;

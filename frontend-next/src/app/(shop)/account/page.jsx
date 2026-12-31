import Profile from '../../../views/Account/Profile/Profile';
import { pageMetadata } from '../../../lib/seo';

export const generateMetadata = () => pageMetadata('/account');

const Page = () => <Profile />;

export default Page;

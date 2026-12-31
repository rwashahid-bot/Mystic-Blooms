import ResetPassword from '../../../views/ResetPassword/ResetPassword';
import { pageMetadata } from '../../../lib/seo';

export const generateMetadata = () => pageMetadata('/reset-password');

const Page = () => <ResetPassword />;

export default Page;

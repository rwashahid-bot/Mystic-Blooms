import ForgotPassword from '../../../views/ForgotPassword/ForgotPassword';
import { pageMetadata } from '../../../lib/seo';

export const generateMetadata = () => pageMetadata('/forgot-password');

const Page = () => <ForgotPassword />;

export default Page;

import Login from '../../../views/Login/Login';
import { pageMetadata } from '../../../lib/seo';

export const generateMetadata = () => pageMetadata('/login');

const Page = () => <Login />;

export default Page;

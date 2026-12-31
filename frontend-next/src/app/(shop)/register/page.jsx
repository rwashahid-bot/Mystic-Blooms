import Register from '../../../views/Register/Register';
import { pageMetadata } from '../../../lib/seo';

export const generateMetadata = () => pageMetadata('/register');

const Page = () => <Register />;

export default Page;

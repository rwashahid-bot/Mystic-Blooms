import Seo from '../../../../views/admin/Seo/Seo';
import { AdminRoute } from '../../../../routes/guards';

const Page = () => (
  <AdminRoute permission="seo">
    <Seo />
  </AdminRoute>
);

export default Page;

import Google from '../../../../views/admin/Google/Google';
import { AdminRoute } from '../../../../routes/guards';

const Page = () => (
  <AdminRoute permission="google">
    <Google />
  </AdminRoute>
);

export default Page;

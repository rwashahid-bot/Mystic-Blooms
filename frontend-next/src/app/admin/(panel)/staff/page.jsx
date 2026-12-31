import Staff from '../../../../views/admin/Staff/Staff';
import { AdminRoute } from '../../../../routes/guards';

const Page = () => (
  <AdminRoute permission="staff">
    <Staff />
  </AdminRoute>
);

export default Page;

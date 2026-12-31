import Reports from '../../../../views/admin/Reports/Reports';
import { AdminRoute } from '../../../../routes/guards';

const Page = () => (
  <AdminRoute permission="reports">
    <Reports />
  </AdminRoute>
);

export default Page;

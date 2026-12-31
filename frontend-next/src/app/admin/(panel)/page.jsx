import Dashboard from '../../../views/admin/Dashboard/Dashboard';
import { AdminRoute } from '../../../routes/guards';

const Page = () => (
  <AdminRoute permission="dashboard">
    <Dashboard />
  </AdminRoute>
);

export default Page;

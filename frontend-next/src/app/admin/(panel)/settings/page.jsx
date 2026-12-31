import Settings from '../../../../views/admin/Settings/Settings';
import { AdminRoute } from '../../../../routes/guards';

const Page = () => (
  <AdminRoute permission="settings">
    <Settings />
  </AdminRoute>
);

export default Page;

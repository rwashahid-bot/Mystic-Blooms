import Notifications from '../../../../views/admin/Notifications/Notifications';
import { AdminRoute } from '../../../../routes/guards';

const Page = () => (
  <AdminRoute permission="notifications">
    <Notifications />
  </AdminRoute>
);

export default Page;

import Orders from '../../../../views/admin/Orders/Orders';
import { AdminRoute } from '../../../../routes/guards';

const Page = () => (
  <AdminRoute permission="orders">
    <Orders />
  </AdminRoute>
);

export default Page;

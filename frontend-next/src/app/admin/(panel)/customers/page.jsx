import Customers from '../../../../views/admin/Customers/Customers';
import { AdminRoute } from '../../../../routes/guards';

const Page = () => (
  <AdminRoute permission="customers">
    <Customers />
  </AdminRoute>
);

export default Page;

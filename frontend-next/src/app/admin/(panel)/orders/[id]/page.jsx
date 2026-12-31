import OrderDetail from '../../../../../views/admin/OrderDetail/OrderDetail';
import { AdminRoute } from '../../../../../routes/guards';

const Page = () => (
  <AdminRoute permission="orders">
    <OrderDetail />
  </AdminRoute>
);

export default Page;

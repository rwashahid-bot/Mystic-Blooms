import Products from '../../../../views/admin/Products/Products';
import { AdminRoute } from '../../../../routes/guards';

const Page = () => (
  <AdminRoute permission="products">
    <Products />
  </AdminRoute>
);

export default Page;

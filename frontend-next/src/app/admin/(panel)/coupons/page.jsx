import Coupons from '../../../../views/admin/Coupons/Coupons';
import { AdminRoute } from '../../../../routes/guards';

const Page = () => (
  <AdminRoute permission="coupons">
    <Coupons />
  </AdminRoute>
);

export default Page;

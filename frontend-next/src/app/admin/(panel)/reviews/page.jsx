import Reviews from '../../../../views/admin/Reviews/Reviews';
import { AdminRoute } from '../../../../routes/guards';

const Page = () => (
  <AdminRoute permission="reviews">
    <Reviews />
  </AdminRoute>
);

export default Page;

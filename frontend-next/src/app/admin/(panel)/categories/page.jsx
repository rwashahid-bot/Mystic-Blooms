import Categories from '../../../../views/admin/Categories/Categories';
import { AdminRoute } from '../../../../routes/guards';

const Page = () => (
  <AdminRoute permission="categories">
    <Categories />
  </AdminRoute>
);

export default Page;

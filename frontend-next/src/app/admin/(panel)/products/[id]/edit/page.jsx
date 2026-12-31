import ProductForm from '../../../../../../views/admin/ProductForm/ProductForm';
import { AdminRoute } from '../../../../../../routes/guards';

const Page = () => (
  <AdminRoute permission="products">
    <ProductForm />
  </AdminRoute>
);

export default Page;

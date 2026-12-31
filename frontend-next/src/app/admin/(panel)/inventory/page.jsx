import Inventory from '../../../../views/admin/Inventory/Inventory';
import { AdminRoute } from '../../../../routes/guards';

const Page = () => (
  <AdminRoute permission="inventory">
    <Inventory />
  </AdminRoute>
);

export default Page;

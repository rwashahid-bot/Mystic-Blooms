import AdminLayout from '../../../layouts/AdminLayout/AdminLayout';
import { AdminRoute } from '../../../routes/guards';

const Layout = ({ children }) => (
  <AdminRoute>
    <AdminLayout>{children}</AdminLayout>
  </AdminRoute>
);

export default Layout;

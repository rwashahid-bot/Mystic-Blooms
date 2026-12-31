import AccountLayout from '../../../layouts/AccountLayout/AccountLayout';
import { ProtectedRoute } from '../../../routes/guards';

const Layout = ({ children }) => (
  <ProtectedRoute>
    <AccountLayout>{children}</AccountLayout>
  </ProtectedRoute>
);

export default Layout;

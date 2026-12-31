import AuditLog from '../../../../views/admin/AuditLog/AuditLog';
import { AdminRoute } from '../../../../routes/guards';

const Page = () => (
  <AdminRoute permission="audit">
    <AuditLog />
  </AdminRoute>
);

export default Page;

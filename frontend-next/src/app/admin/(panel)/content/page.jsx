import ContentManager from '../../../../views/admin/ContentManager/ContentManager';
import { AdminRoute } from '../../../../routes/guards';

const Page = () => (
  <AdminRoute permission="content">
    <ContentManager />
  </AdminRoute>
);

export default Page;

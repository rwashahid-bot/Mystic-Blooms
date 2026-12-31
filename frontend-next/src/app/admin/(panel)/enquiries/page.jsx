import Enquiries from '../../../../views/admin/Enquiries/Enquiries';
import { AdminRoute } from '../../../../routes/guards';

const Page = () => (
  <AdminRoute permission="enquiries">
    <Enquiries />
  </AdminRoute>
);

export default Page;

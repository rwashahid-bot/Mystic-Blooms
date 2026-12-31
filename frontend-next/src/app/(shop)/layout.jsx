import MainLayout from '../../layouts/MainLayout/MainLayout';
import { StoreProvider } from '../../context/StoreContext';
import { loadStore } from '../../lib/api';

const ShopLayout = async ({ children }) => (
  <StoreProvider initial={await loadStore()}>
    <MainLayout>{children}</MainLayout>
  </StoreProvider>
);

export default ShopLayout;

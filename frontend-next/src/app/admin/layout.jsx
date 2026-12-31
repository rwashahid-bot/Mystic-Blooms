import { StoreProvider } from '../../context/StoreContext';
import { loadStore } from '../../lib/api';

export const metadata = { title: 'Admin | Mystic Blooms', robots: 'noindex, nofollow' };

const Layout = async ({ children }) => <StoreProvider initial={await loadStore()}>{children}</StoreProvider>;

export default Layout;

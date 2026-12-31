'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { useLocation } from '../../lib/router';
import AdminSidebar from '../../components/admin/AdminSidebar/AdminSidebar';
import AdminTopbar from '../../components/admin/AdminTopbar/AdminTopbar';
import ErrorBoundary from '../../components/ErrorBoundary/ErrorBoundary';
import { useAdminAlerts } from '../../hooks/useAdminAlerts';
import './AdminLayout.css';

const AlertsContext = createContext({ alerts: [], reloadAlerts: () => {} });
export const useAlerts = () => useContext(AlertsContext);

const AdminLayout = ({ children }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const { alerts, reload } = useAdminAlerts();
  const location = useLocation();

  // Refresh alerts when navigating between admin pages
  useEffect(() => {
    reload();
  }, [location.pathname, reload]);

  const badges = {
    orders: alerts.filter((a) => a.type === 'order' || a.type === 'payment').length,
    enquiries: alerts.filter((a) => a.type === 'enquiry').length,
    reviews: alerts.filter((a) => a.type === 'review').length,
    inventory: alerts.filter((a) => a.type === 'stock').length,
  };

  return (
    <div className="admin-layout">
      <AdminSidebar open={menuOpen} onClose={() => setMenuOpen(false)} badges={badges} />
      <div className="admin-layout__main">
        <AdminTopbar onMenu={() => setMenuOpen(true)} alerts={alerts} />
        <main className="admin-layout__content">
          <ErrorBoundary key={location.pathname}>
            <AlertsContext.Provider value={{ alerts, reloadAlerts: reload }}>{children}</AlertsContext.Provider>
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;

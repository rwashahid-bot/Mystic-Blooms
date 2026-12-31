'use client';

import { useEffect } from 'react';
import toast, { Toaster } from 'react-hot-toast';
import TrackingManager from '../components/TrackingManager/TrackingManager';
import { AuthProvider } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';

const Providers = ({ children }) => {
  // Safety net: a failed request that no page handled still tells the user
  useEffect(() => {
    const onError = (e) => {
      if (e.reason?.isApiError) toast.error(e.reason.message, { id: 'api-error' });
    };
    window.addEventListener('unhandledrejection', onError);
    return () => window.removeEventListener('unhandledrejection', onError);
  }, []);

  return (
    <AuthProvider>
      <CartProvider>
        <TrackingManager />
        {children}
        <Toaster
          position="top-center"
          toastOptions={{
            style: { fontFamily: 'var(--font-body)', fontSize: '0.9rem' },
            success: { iconTheme: { primary: '#a64d6a', secondary: '#fff' } },
          }}
        />
      </CartProvider>
    </AuthProvider>
  );
};

export default Providers;

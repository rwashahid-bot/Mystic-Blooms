import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import toast, { Toaster } from 'react-hot-toast';
import App from './App';
import { StoreProvider } from './context/StoreContext';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import './styles/global.css';

// Safety net: a failed request that no page handled still tells the user
window.addEventListener('unhandledrejection', (e) => {
  if (e.reason?.isApiError) toast.error(e.reason.message, { id: 'api-error' });
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <StoreProvider>
        <AuthProvider>
          <CartProvider>
            <App />
            <Toaster
              position="top-center"
              toastOptions={{
                style: { fontFamily: 'Poppins, sans-serif', fontSize: '0.9rem' },
                success: { iconTheme: { primary: '#a64d6a', secondary: '#fff' } },
              }}
            />
          </CartProvider>
        </AuthProvider>
      </StoreProvider>
    </BrowserRouter>
  </React.StrictMode>
);

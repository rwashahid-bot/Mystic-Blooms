'use client';

import AnnouncementBar from '../../components/AnnouncementBar/AnnouncementBar';
import Navbar from '../../components/Navbar/Navbar';
import Footer from '../../components/Footer/Footer';
import WhatsAppButton from '../../components/WhatsAppButton/WhatsAppButton';
import './MainLayout.css';

const MainLayout = ({ children }) => (
  <div className="main-layout">
    <a href="#main" className="skip-link">Skip to content</a>
    <AnnouncementBar />
    <Navbar />
    <main id="main" className="main-layout__content">
      {children}
    </main>
    <Footer />
    <WhatsAppButton />
  </div>
);

export default MainLayout;

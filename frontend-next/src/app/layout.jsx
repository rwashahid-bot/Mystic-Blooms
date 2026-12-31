import { Dancing_Script, Playfair_Display, Poppins } from 'next/font/google';
import Providers from './providers';
import '../styles/global.css';

const heading = Playfair_Display({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-playfair' });
const body = Poppins({ subsets: ['latin'], weight: ['300', '400', '500', '600'], variable: '--font-poppins' });
const script = Dancing_Script({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-dancing' });

// Used only when a page has no metadata of its own
export const metadata = {
  metadataBase: new URL('https://www.mysticblooms.store'),
  title: 'Mystic Blooms | Handmade Flowers in Islamabad, Pakistan',
  applicationName: 'Mystic Blooms',
  manifest: '/site.webmanifest',
  icons: { icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }, { url: '/logo.png', type: 'image/png', sizes: '512x512' }], apple: '/logo.png' },
};
export const viewport = { themeColor: '#a64d6a' };

const RootLayout = ({ children }) => (
  <html lang="en-PK" data-scroll-behavior="smooth" className={`${heading.variable} ${body.variable} ${script.variable}`}>
    <body>
      <Providers>{children}</Providers>
    </body>
  </html>
);

export default RootLayout;

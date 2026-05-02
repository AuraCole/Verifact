import { Outfit } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';

const outfit = Outfit({ subsets: ['latin'], weight: ['300','400','500','600','700'] });

export const metadata = {
  title: 'VeriFakt — Campaign Intelligence',
  description: 'Real-time field marketing verification and fraud prevention dashboard.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className={outfit.className}>
        <AuthProvider>
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}

import type { Metadata } from 'next';
import './globals.css';
import AppNavbar from '@/components/AppNavbar';

export const metadata: Metadata = {
  title: 'Accounting system',
  description: 'نظام حسابات الأسرة والبيت والصنايعية والأقساط',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang='ar' dir='rtl' suppressHydrationWarning>
      <body>
        <AppNavbar />
        {children}
      </body>
    </html>
  );
}

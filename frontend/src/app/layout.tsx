import type { Metadata } from 'next';
import { Toaster } from 'react-hot-toast';
import { QueryProvider } from '@/providers/QueryProvider';
import './globals.css';

export const metadata: Metadata = {
  title: 'Reach — LinkedIn Prospecting for DevSecOps',
  description: 'Automated LinkedIn prospecting platform for DevSecOps freelancers and consultants',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">
        <QueryProvider>
          {children}
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 4000,
              style: {
                background: '#1e293b',
                color: '#f1f5f9',
                borderRadius: '0.375rem',
                border: '1px solid #334155',
              },
            }}
          />
        </QueryProvider>
      </body>
    </html>
  );
}

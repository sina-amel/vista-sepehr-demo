import type { Metadata, Viewport } from 'next';
import '@fontsource/vazirmatn/400.css';
import '@fontsource/vazirmatn/600.css';
import '@fontsource/vazirmatn/800.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'Vista Sepehr — Diagnosis-first Technician Workspace (Demo)',
  description:
    'Public demo of a production field-service platform for Xerox printers: remote diagnostics, a rule-based fault engine that re-ranks causes from technician observations, and an "Ask the manual" assistant.',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'AskAnas',
  description: 'An AI agent built on Anas Khan\'s own projects.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-theme="light">
      <body>{children}</body>
    </html>
  );
}

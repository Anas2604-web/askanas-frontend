import type { Metadata } from 'next';
import './globals.css';
import { PostHogProvider } from '@/components/PostHogProvider';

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
      <body>
      <PostHogProvider>{children}</PostHogProvider>
      </body>
      </html>
  );
}
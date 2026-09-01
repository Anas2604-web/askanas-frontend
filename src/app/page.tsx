'use client';

import { useState } from 'react';
import { Hero } from '@/components/Hero';
import { ChatShell } from '@/components/ChatShell';

export default function Home() {
  const [screen, setScreen] = useState<'hero' | 'chat'>('hero');

  return (
    <main>
      {screen === 'hero' ? (
        <Hero onEnter={() => setScreen('chat')} />
      ) : (
        <ChatShell onBack={() => setScreen('hero')} />
      )}
    </main>
  );
}

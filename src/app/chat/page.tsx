import type { Metadata } from 'next';
import { ChatShell } from '@/components/ChatShell';

export const metadata: Metadata = {
    title: 'AskAnas — Chat',
    description: "Ask an AI agent about Anas Khan's projects, decisions and how things work.",
};

export default function ChatPage() {
    return <ChatShell />;
}

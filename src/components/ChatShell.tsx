'use client';

import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import { useState } from 'react';
import { ConstellationAvatar } from './ConstellationAvatar';

export type Trace = {
    retrievedFrom?: string;
    groundedness?: number;
};

export type ChatMessage = {
    id: string;
    role: 'user' | 'agent';
    content: string;
    trace?: Trace;
};

const SEED_MESSAGES: ChatMessage[] = [
    {
        id: '1',
        role: 'agent',
        content:
            "Hi, I'm an agent built on Anas's own projects. Ask me what he's built, how something works under the hood, or why he made a specific technical call.",
    },
];

// Hardcoded suggested prompts — shown as clickable chips when chat is empty.
// Matches the deterministic list_projects path on the backend for instant, reliable answers.
const SUGGESTED_PROMPTS = [
    "Who's Anas and why should we hire him?",
    'What projects has Anas built?',
    "What's Anas's best project?",
    "What are Anas's teamwork achievements?",
];

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000';

export function ChatShell({ onBack }: { onBack: () => void }) {
    const [messages, setMessages] = useState<ChatMessage[]>(SEED_MESSAGES);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);

    async function sendMessage(question: string) {
        if (!question.trim() || loading) return;

        const userMsg: ChatMessage = { id: crypto.randomUUID(), role: 'user', content: question };
        setMessages((prev) => [...prev, userMsg]);
        setInput('');
        setLoading(true);

        try {
            const res = await fetch(`${API_URL}/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    question,
                    history: messages
                        .filter((m) => m.role === 'user' || m.role === 'agent')
                        .map((m) => ({ role: m.role === 'agent' ? 'assistant' : 'user', content: m.content })),
                }),
            });

            if (!res.ok) throw new Error(`Request failed: ${res.status}`);

            const data = await res.json();

            const agentMsg: ChatMessage = {
                id: crypto.randomUUID(),
                role: 'agent',
                content: data.answer,
            };
            setMessages((prev) => [...prev, agentMsg]);
        } catch (err) {
            const errorMsg: ChatMessage = {
                id: crypto.randomUUID(),
                role: 'agent',
                content:
                    "Sorry — I couldn't reach the backend just now. Make sure the server's running and try again.",
            };
            setMessages((prev) => [...prev, errorMsg]);
            console.error('Chat request failed:', err);
        } finally {
            setLoading(false);
        }
    }

    function handleSend() {
        sendMessage(input);
    }

    const showSuggestions = messages.length === 1;

    return (
        <section
            style={{
                display: 'flex',
                justifyContent: 'flex-start',
                maxWidth: 760,
                margin: '0 auto',
                width: '100%',
                minHeight: '100vh',
            }}
        >
            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', height: '100vh' }}>
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '22px 4px',
                        borderBottom: '1px solid var(--hairline)',
                    }}
                >
                    <button
                        onClick={onBack}
                        style={{
                            fontFamily: 'var(--font-mono)',
                            fontSize: 13,
                            color: 'var(--grey)',
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                        }}
                    >
                        ← back
                    </button>
                    <a
                        href="/Resume.pdf"
                        download
                        style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 13,
                        color: 'var(--indigo)',
                        textDecoration: 'none',
                    }}
                        >
                        ↓ resume
                    </a>

                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--grey)' }}>
            {loading ? 'askanas — thinking…' : 'askanas — ready'}
          </span>
                </div>

                <div
                    style={{
                        flex: 1,
                        overflowY: 'auto',
                        padding: '32px 4px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 22,
                    }}
                >
                    <div style={{ marginBottom: 6 }}>
                        <ConstellationAvatar mini />
                    </div>

                    {messages.map((m) => (
                        <div
                            key={m.id}
                            style={{
                                maxWidth: '78%',
                                alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                            }}
                        >
                            <div
                                style={{
                                    fontFamily: 'var(--font-mono)',
                                    fontSize: 11,
                                    color: 'var(--grey)',
                                    marginBottom: 6,
                                    textAlign: m.role === 'user' ? 'right' : 'left',
                                }}
                            >
                                {m.role === 'user' ? 'you' : 'askanas'}
                            </div>
                            <div
                                style={{
                                    fontSize: 15,
                                    lineHeight: 1.65,
                                    padding: '14px 18px',
                                    borderRadius: 14,
                                    background: m.role === 'user' ? 'var(--indigo)' : 'var(--surface)',
                                    color: m.role === 'user' ? 'var(--ink)' : 'var(--bone)',
                                    fontWeight: m.role === 'user' ? 500 : 400,
                                    border: m.role === 'agent' ? '1px solid var(--hairline)' : 'none',
                                    whiteSpace: 'pre-wrap',
                                }}
                            >
                                <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeRaw]}>
                                    {m.content}
                                </ReactMarkdown>
                            </div>

                            {m.trace && (
                                <div
                                    style={{
                                        fontFamily: 'var(--font-mono)',
                                        fontSize: 11.5,
                                        color: 'var(--grey)',
                                        background: 'var(--surface-2)',
                                        border: '1px solid var(--hairline)',
                                        borderRadius: 10,
                                        padding: '10px 14px',
                                        marginTop: 8,
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: 4,
                                    }}
                                >
                                    {m.trace.retrievedFrom && (
                                        <span>
                      <span style={{ color: 'var(--indigo)' }}>retrieved</span> —{' '}
                                            {m.trace.retrievedFrom}
                    </span>
                                    )}
                                    {m.trace.groundedness !== undefined && (
                                        <span>
                      <span style={{ color: 'var(--indigo)' }}>groundedness</span> —{' '}
                                            {m.trace.groundedness}
                    </span>
                                    )}
                                </div>
                            )}
                        </div>
                    ))}

                    {loading && (
                        <div style={{ alignSelf: 'flex-start', maxWidth: '78%' }}>
                            <div
                                style={{
                                    fontFamily: 'var(--font-mono)',
                                    fontSize: 11,
                                    color: 'var(--grey)',
                                    marginBottom: 6,
                                }}
                            >
                                askanas
                            </div>
                            <div
                                style={{
                                    fontSize: 15,
                                    padding: '14px 18px',
                                    borderRadius: 14,
                                    background: 'var(--surface)',
                                    border: '1px solid var(--hairline)',
                                    color: 'var(--grey)',
                                }}
                            >
                                thinking…
                            </div>
                        </div>
                    )}

                    {showSuggestions && !loading && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                            {SUGGESTED_PROMPTS.map((prompt) => (
                                <button
                                    key={prompt}
                                    onClick={() => sendMessage(prompt)}
                                    style={{
                                        fontFamily: 'var(--font-mono)',
                                        fontSize: 12.5,
                                        color: 'var(--indigo)',
                                        background: 'var(--surface)',
                                        border: '1px solid var(--hairline)',
                                        borderRadius: 20,
                                        padding: '8px 14px',
                                        cursor: 'pointer',
                                    }}
                                >
                                    {prompt}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                <div style={{ padding: '20px 4px 28px', borderTop: '1px solid var(--hairline)' }}>
                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 12,
                            background: 'var(--surface)',
                            border: '1px solid var(--hairline)',
                            borderRadius: 12,
                            padding: '12px 16px',
                        }}
                    >
                        <input
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                            placeholder="Ask about a project, a decision, or how something works…"
                            disabled={loading}
                            style={{
                                flex: 1,
                                background: 'none',
                                border: 'none',
                                outline: 'none',
                                color: 'var(--bone)',
                                fontFamily: 'var(--font-body)',
                                fontSize: 15,
                            }}
                        />
                        <button
                            onClick={handleSend}
                            disabled={loading}
                            style={{
                                fontFamily: 'var(--font-mono)',
                                fontSize: 12,
                                color: 'var(--indigo)',
                                background: 'none',
                                border: 'none',
                                cursor: loading ? 'default' : 'pointer',
                                opacity: loading ? 0.5 : 1,
                            }}
                        >
                            send →
                        </button>
                    </div>
                </div>
            </div>
        </section>
    );
}
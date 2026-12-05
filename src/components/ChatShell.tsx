'use client';

import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import { useState, useEffect, useRef } from 'react';
import { posthog } from '@/lib/posthog';
import { ConstellationAvatar } from './ConstellationAvatar';

export type TraceSource = {
    title: string;
    snippet?: string;
    score?: number;
};

export type Trace = {
    sources?: TraceSource[];
    elapsed?: number;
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
    const [openChip, setOpenChip] = useState<string | null>(null);
    const scrollRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    }, [messages]);

    async function sendMessage(question: string) {
        if (!question.trim() || loading) return;

        const userMsg: ChatMessage = { id: crypto.randomUUID(), role: 'user', content: question };
        const agentMsgId = crypto.randomUUID();
        setMessages((prev) => [...prev, userMsg, { id: agentMsgId, role: 'agent', content: '' }]);
        setInput('');
        setLoading(true);

        posthog.capture('chat_question_asked', {
            question,
            is_suggested_prompt: SUGGESTED_PROMPTS.includes(question),
        });

        try {
            const res = await fetch(`${API_URL}/chat/stream`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    question,
                    history: messages
                        .filter((m) => m.role === 'user' || m.role === 'agent')
                        .map((m) => ({ role: m.role === 'agent' ? 'assistant' : 'user', content: m.content })),
                }),
            });

            if (!res.ok || !res.body) throw new Error(`Request failed: ${res.status}`);

            const reader = res.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split('\n\n');
                buffer = lines.pop() || '';

                for (const line of lines) {
                    if (!line.startsWith('data: ')) continue;
                    const payload = line.slice(6);
                    if (payload === '[DONE]') continue;

                    const event = JSON.parse(payload);

                    if (event.type === 'chunk') {
                        setMessages((prev) =>
                            prev.map((m) =>
                                m.id === agentMsgId ? { ...m, content: m.content + event.content } : m
                            )
                        );
                    } else if (event.type === 'trace') {
                        if (!event.retrieved_from) continue;
                        setMessages((prev) =>
                            prev.map((m) =>
                                m.id === agentMsgId
                                    ? { ...m, trace: { sources: event.retrieved_from, elapsed: event.elapsed } }
                                    : m
                            )
                        );
                    }
                }
            }
        } catch (err) {
            setMessages((prev) =>
                prev.map((m) =>
                    m.id === agentMsgId
                        ? {
                            ...m,
                            content:
                                "Sorry — I couldn't reach the backend just now. Make sure the server's running and try again.",
                        }
                        : m
                )
            );
            console.error('Chat stream failed:', err);
        } finally {
            setLoading(false);
        }
    }

    function handleSend() {
        sendMessage(input);
    }

    const showSuggestions = messages.length === 1;
    const lastMessageId = messages[messages.length - 1]?.id;

    return (
        <section
            style={{
                display: 'flex',
                justifyContent: 'flex-start',
                maxWidth: 760,
                margin: '0 auto',
                width: '100%',
                minHeight: '100vh',
                padding: '0 12px',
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
                    onClick={() => posthog.capture('resume_downloaded')}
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
                ref={scrollRef}
                className="chat-scroll-area"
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
                        className="message-bubble"
                        style={{
                            maxWidth: '85%',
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
                            className="bubble-content"
                            style={{
                                fontSize: 16,
                                lineHeight: 1.65,
                                padding: '14px 18px',
                                borderRadius: 14,
                                background: m.role === 'user' ? 'var(--indigo)' : 'var(--surface)',
                                color: m.role === 'user' ? 'var(--ink)' : 'var(--bone)',
                                fontWeight: m.role === 'user' ? 500 : 400,
                                border: m.role === 'agent' ? '1px solid var(--hairline)' : 'none',
                            }}
                        >
                            {m.role === 'agent' && m.content === '' && loading ? (
                                <span>
                                        <span className="typing-dot" />
                                        <span className="typing-dot" />
                                        <span className="typing-dot" />
                                    </span>
                            ) : (
                                <div className="markdown-content">
                                    <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeRaw]}>
                                        {m.content}
                                    </ReactMarkdown>
                                    {m.id === lastMessageId && m.role === 'agent' && loading && (
                                        <span className="streaming-cursor" />
                                    )}
                                </div>
                            )}
                        </div>

                        {m.trace && m.trace.sources && (
                            <div className="trace-panel">
                                <div className="trace-header">
                                    <span className="trace-dot" />
                                    <span className="trace-label">
                                            retrieved from {m.trace.sources.length} source{m.trace.sources.length > 1 ? 's' : ''}
                                        </span>
                                    {m.trace.elapsed !== undefined && (
                                        <span className="trace-time">~{m.trace.elapsed}s</span>
                                    )}
                                </div>
                                <div className="trace-chips">
                                    {m.trace.sources.map((src) => {
                                        const chipKey = `${m.id}-${src.title}`;
                                        const isOpen = openChip === chipKey;
                                        const confidence = src.score ?? 0.5;
                                        return (
                                            <div key={chipKey} className="trace-chip-wrap">
                                                <button
                                                    className="trace-chip"
                                                    onClick={() => setOpenChip(isOpen ? null : chipKey)}
                                                >
                                                        <span
                                                            className="confidence-dot"
                                                            style={{ opacity: 0.35 + Math.min(confidence, 1) * 0.65 }}
                                                        />
                                                    {src.title}
                                                </button>
                                                {isOpen && src.snippet && (
                                                    <div className="trace-snippet">{src.snippet}…</div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>
                ))}

                {showSuggestions && !loading && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                        {SUGGESTED_PROMPTS.map((prompt) => (
                            <button
                                key={prompt}
                                className="suggestion-chip"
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
                    className="chat-input-row"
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
                            fontSize: 16,
                        }}
                    />
                    <button
                        className="send-btn"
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
'use client';

import Link from 'next/link';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';
import { useState, useEffect, useRef } from 'react';
import type { FormEvent } from 'react';
import { posthog } from '@/lib/posthog';
import { useLenis } from '@/components/SmoothScroll';
import { AgentTrace, traceSummary } from '@/components/chat/AgentTrace';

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
    /** Suggested next questions sent by the backend after this answer. */
    followups?: string[];
    /** UI-only: how an agent reply ended when it didn't finish normally. */
    status?: 'stopped' | 'error';
};

const SEED_ID = '1';
const TRACE_KEY = 'askanas:trace-open';

const SEED_MESSAGES: ChatMessage[] = [
    {
        id: SEED_ID,
        role: 'agent',
        content:
            "Hi, I'm an agent built on Anas's own projects. Ask what he's built, how something works under the hood, or why he made a technical call.",
    },
];

/** Starter chips, shown only before the first question. */
const SUGGESTED_PROMPTS = [
    "Who's Anas and why should we hire him?",
    "What's his best project?",
    'What did he build at Sanntra?',
    'How does this agent work?',
];

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000';

export function ChatShell() {
    const [messages, setMessages] = useState<ChatMessage[]>(SEED_MESSAGES);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [openChip, setOpenChip] = useState<string | null>(null);
    // Technical trace is hidden by default; once opened it stays open for the session.
    const [traceOpen, setTraceOpen] = useState(false);
    useEffect(() => {
        try {
            setTraceOpen(sessionStorage.getItem(TRACE_KEY) === '1');
        } catch {
            /* storage blocked: stay collapsed */
        }
    }, []);
    function toggleTrace() {
        setTraceOpen((open) => {
            try {
                sessionStorage.setItem(TRACE_KEY, open ? '0' : '1');
            } catch {
                /* storage blocked: still toggle for this page */
            }
            return !open;
        });
    }
    const abortRef = useRef<AbortController | null>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const lenis = useLenis();

    // Follow the conversation down the page (only if the reader hasn't scrolled far up).
    useEffect(() => {
        const doc = document.documentElement;
        const fromBottom = doc.scrollHeight - (window.scrollY + window.innerHeight);
        if (fromBottom > 600) return;
        if (lenis) {
            lenis.resize();
            lenis.scrollTo(doc.scrollHeight, { duration: 0.6 });
        } else {
            window.scrollTo({ top: doc.scrollHeight });
        }
    }, [messages, lenis]);

    // Abort an in-flight answer if the user leaves the page.
    useEffect(() => () => abortRef.current?.abort(), []);

    async function sendMessage(question: string) {
        if (!question.trim() || loading) return;

        const userMsg: ChatMessage = { id: crypto.randomUUID(), role: 'user', content: question };
        const agentMsgId = crypto.randomUUID();
        setMessages((prev) => [...prev, userMsg, { id: agentMsgId, role: 'agent', content: '' }]);
        setInput('');
        setLoading(true);

        const controller = new AbortController();
        abortRef.current = controller;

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
                signal: controller.signal,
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
                    } else if (event.type === 'followups') {
                        const items = Array.isArray(event.items)
                            ? event.items.filter((q: unknown): q is string => typeof q === 'string' && q.trim() !== '')
                            : [];
                        setMessages((prev) =>
                            prev.map((m) => (m.id === agentMsgId ? { ...m, followups: items } : m))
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
            if (controller.signal.aborted) {
                // Stopped by the user: keep whatever streamed so far.
                setMessages((prev) => prev.map((m) => (m.id === agentMsgId ? { ...m, status: 'stopped' } : m)));
            } else {
                setMessages((prev) =>
                    prev.map((m) =>
                        m.id === agentMsgId
                            ? {
                                ...m,
                                status: 'error',
                                content:
                                    "Sorry — I couldn't reach the backend just now. Make sure the server's running and try again.",
                            }
                            : m
                    )
                );
                console.error('Chat stream failed:', err);
            }
        } finally {
            if (abortRef.current === controller) abortRef.current = null;
            setLoading(false);
        }
    }

    function stop() {
        abortRef.current?.abort();
        inputRef.current?.focus();
    }

    function handleSubmit(e: FormEvent) {
        e.preventDefault();
        sendMessage(input);
    }

    const last = messages[messages.length - 1];
    const hasAsked = messages.some((m) => m.role === 'user');
    const chips =
        loading || last?.role !== 'agent' || last.status === 'error'
            ? []
            : hasAsked
                ? last.followups ?? []
                : SUGGESTED_PROMPTS;

    return (
        <div
            style={{
                minHeight: '100vh',
                display: 'flex',
                flexDirection: 'column',
                fontFamily: 'var(--font-body)',
                color: 'var(--forest)',
                background: 'var(--cream)',
                backgroundImage:
                    'radial-gradient(circle at 15% 10%, rgba(63,110,87,.08), transparent 40%), radial-gradient(circle at 85% 90%, rgba(255,93,115,.10), transparent 40%)',
                backgroundAttachment: 'fixed',
            }}
        >
            <header
                className="glass"
                style={{
                    position: 'sticky',
                    top: 14,
                    zIndex: 10,
                    margin: '14px auto 0',
                    width: 'calc(100% - 28px)',
                    maxWidth: 860,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    padding: '10px 14px 10px 18px',
                    borderRadius: 22,
                    background: 'rgba(255,255,255,.5)',
                    border: '1px solid rgba(255,255,255,.75)',
                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,.6), 0 8px 30px rgba(0,0,0,.06)',
                    font: '13px var(--font-mono)',
                }}
            >
                <Link href="/" style={{ color: 'var(--forest)', textDecoration: 'none' }}>
                    ← home
                </Link>
                <span role="status" style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--muted)' }}>
                    <span className="status-dot" aria-hidden="true" />
                    {loading ? 'askanas · thinking…' : 'askanas · ready'}
                </span>
                <a
                    href="/Resume.pdf"
                    download
                    onClick={() => posthog.capture('resume_downloaded')}
                    style={{ textDecoration: 'none' }}
                >
                    ↓ resume
                </a>
            </header>

            <main
                role="log"
                aria-live="polite"
                aria-label="Conversation"
                style={{
                    flex: 1,
                    width: '100%',
                    maxWidth: 860,
                    margin: '0 auto',
                    padding: '40px 20px 20px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 26,
                }}
            >
                {messages.map((m) => {
                    const isUser = m.role === 'user';
                    const streaming = loading && m.id === last?.id && !isUser;
                    const showTrace = !isUser && m.id !== SEED_ID;
                    const sources = m.trace?.sources ?? [];

                    return (
                        <div
                            key={m.id}
                            className="message"
                            style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: showTrace ? 10 : 8,
                                maxWidth: isUser ? '85%' : showTrace ? '92%' : '85%',
                                alignSelf: isUser ? 'flex-end' : 'flex-start',
                                alignItems: isUser ? 'flex-end' : 'stretch',
                                width: showTrace ? '100%' : undefined,
                            }}
                        >
                            <span style={{ font: '12px var(--font-mono)', color: 'var(--muted)' }}>
                                {isUser ? 'you' : 'askanas'}
                            </span>

                            {showTrace && (() => {
                                const summary = traceSummary(m, streaming);
                                return (
                                    <div
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            gap: 12,
                                            flexWrap: 'wrap',
                                            font: '13px var(--font-mono)',
                                            color: 'var(--muted)',
                                        }}
                                    >
                                        <span>
                                            {summary.mark && (
                                                <span
                                                    aria-hidden="true"
                                                    style={{
                                                        color: 'var(--sage)',
                                                        animation: summary.pending ? 'pulse 1.4s infinite' : undefined,
                                                        display: 'inline-block',
                                                    }}
                                                >
                                                    {summary.mark}
                                                </span>
                                            )}
                                            {summary.mark && ' '}
                                            {summary.text}
                                        </span>
                                        <button
                                            type="button"
                                            aria-expanded={traceOpen}
                                            onClick={toggleTrace}
                                            style={{
                                                background: 'none',
                                                border: 'none',
                                                padding: '4px 0',
                                                font: '12px var(--font-mono)',
                                                color: 'var(--sage)',
                                                cursor: 'pointer',
                                                textDecoration: 'underline',
                                                textUnderlineOffset: 3,
                                            }}
                                        >
                                            {traceOpen ? 'hide ↑' : 'see how ↓'}
                                        </button>
                                    </div>
                                );
                            })()}

                            {showTrace && traceOpen && <AgentTrace message={m} streaming={streaming} />}

                            {isUser ? (
                                <div
                                    style={{
                                        padding: '14px 20px',
                                        borderRadius: 16,
                                        background: 'var(--sage)',
                                        color: '#FFFFFF',
                                        fontSize: 16,
                                        fontWeight: 500,
                                        overflowWrap: 'anywhere',
                                    }}
                                >
                                    {m.content}
                                </div>
                            ) : (m.content || m.status === 'stopped') && (
                                <div
                                    aria-busy={streaming}
                                    style={{
                                        padding: '16px 20px',
                                        borderRadius: 16,
                                        background: 'var(--white)',
                                        border: '1px solid var(--hairline)',
                                        fontSize: 16,
                                        lineHeight: showTrace ? 1.7 : 1.65,
                                    }}
                                >
                                    {m.content ? (
                                        <div className="markdown-content">
                                            <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeRaw, rehypeSanitize]}>
                                                {m.content}
                                            </ReactMarkdown>
                                        </div>
                                    ) : (
                                        <span style={{ color: 'var(--muted)', font: '13px var(--font-mono)' }}>
                                            stopped before an answer.
                                        </span>
                                    )}
                                    {streaming && <span className="caret" aria-hidden="true" />}
                                </div>
                            )}

                            {traceOpen && sources.length > 0 && (
                                <div style={{ padding: '12px 14px', borderRadius: 12, background: 'var(--sand)' }}>
                                    <p
                                        style={{
                                            margin: '0 0 10px',
                                            font: '11px var(--font-mono)',
                                            letterSpacing: '.06em',
                                            color: 'var(--muted)',
                                        }}
                                    >
                                        RETRIEVED FROM {sources.length} SOURCE{sources.length === 1 ? '' : 'S'}
                                    </p>
                                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                        {sources.map((src, i) => {
                                            const chipKey = `${m.id}-${i}`;
                                            const isOpen = openChip === chipKey;
                                            const confidence = Math.min(Math.max(src.score ?? 0.5, 0), 1);
                                            return (
                                                <button
                                                    key={chipKey}
                                                    type="button"
                                                    className="source-chip"
                                                    aria-expanded={src.snippet ? isOpen : undefined}
                                                    disabled={!src.snippet}
                                                    onClick={() => setOpenChip(isOpen ? null : chipKey)}
                                                    style={{ cursor: src.snippet ? 'pointer' : 'default' }}
                                                >
                                                    <span
                                                        aria-hidden="true"
                                                        style={{
                                                            width: 7,
                                                            height: 7,
                                                            borderRadius: '50%',
                                                            background: 'var(--sage)',
                                                            opacity: 0.35 + confidence * 0.65,
                                                        }}
                                                    />
                                                    {src.title}
                                                    {typeof src.score === 'number' && ` · ${src.score.toFixed(2)}`}
                                                </button>
                                            );
                                        })}
                                    </div>
                                    {sources.map((src, i) =>
                                        openChip === `${m.id}-${i}` && src.snippet ? (
                                            <div key={i} className="source-snippet">
                                                {src.snippet}…
                                            </div>
                                        ) : null
                                    )}
                                </div>
                            )}

                            {m.id === last?.id && chips.length > 0 && (
                                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: showTrace ? 0 : 10 }}>
                                    {chips.map((q) => (
                                        <button
                                            key={q}
                                            type="button"
                                            className="chip"
                                            onClick={() => sendMessage(q)}
                                            style={{
                                                minHeight: 44,
                                                padding: '8px 14px',
                                                borderRadius: 22,
                                                border: '1px solid rgba(18,53,42,.15)',
                                                background: 'transparent',
                                                color: 'var(--sage)',
                                                font: '13px var(--font-mono)',
                                                cursor: 'pointer',
                                                textAlign: 'left',
                                            }}
                                        >
                                            {q}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    );
                })}
            </main>

            <div
                style={{
                    position: 'sticky',
                    bottom: 0,
                    padding: '14px 20px 22px',
                    background: 'linear-gradient(180deg, rgba(243,238,227,0), #F3EEE3 40%)',
                }}
            >
                <form
                    onSubmit={handleSubmit}
                    className="chat-form glass"
                    style={{
                        position: 'relative',
                        maxWidth: 820,
                        margin: '0 auto',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '8px 8px 8px 20px',
                        borderRadius: 24,
                        background: 'rgba(255,255,255,.6)',
                        border: '1px solid rgba(255,255,255,.8)',
                        boxShadow: 'inset 0 1px 0 rgba(255,255,255,.7), 0 10px 30px rgba(0,0,0,.07)',
                    }}
                >
                    <label htmlFor="q" className="sr-only">
                        Ask a question
                    </label>
                    <input
                        id="q"
                        ref={inputRef}
                        type="text"
                        autoComplete="off"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder="Ask about a project, a decision, or how something works…"
                        style={{
                            flex: 1,
                            minWidth: 0,
                            minHeight: 44,
                            border: 0,
                            outline: 0,
                            background: 'transparent',
                            font: '16px var(--font-body)',
                            color: 'var(--forest)',
                        }}
                    />
                    {loading && (
                        <button
                            type="button"
                            aria-label="Stop answer"
                            onClick={stop}
                            style={{
                                flex: 'none',
                                width: 44,
                                height: 44,
                                borderRadius: '50%',
                                border: '1px solid rgba(18,53,42,.15)',
                                background: 'var(--white)',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12">
                                <rect x="1" y="1" width="10" height="10" rx="2" fill="#12352A" />
                            </svg>
                        </button>
                    )}
                    <button
                        type="submit"
                        className="cta"
                        disabled={loading || !input.trim()}
                        style={{
                            flex: 'none',
                            minHeight: 44,
                            padding: '0 20px',
                            borderRadius: 22,
                            border: 0,
                            font: '600 13px var(--font-mono)',
                            cursor: loading || !input.trim() ? 'default' : 'pointer',
                            opacity: loading || !input.trim() ? 0.55 : 1,
                        }}
                    >
                        send →
                    </button>
                </form>
                <p style={{ margin: '10px 0 0', textAlign: 'center', font: '11px var(--font-mono)', color: 'var(--muted)' }}>
                    answers come only from Anas&apos;s documents · guarded in and out
                </p>
            </div>
        </div>
    );
}

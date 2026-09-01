'use client';

import { useState } from 'react';
import { ConstellationAvatar } from './ConstellationAvatar';

// TODO(anas): replace with your real message + trace types once the
// LangGraph agent response shape is finalized (retrieval hits, tool
// calls, eval scores, etc.)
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

// Placeholder seed data — delete once wired to your API route.
const SEED_MESSAGES: ChatMessage[] = [
  {
    id: '1',
    role: 'agent',
    content:
      "Hi — I'm an agent built on Anas's own projects. Ask me what he's built, how something works under the hood, or why he made a specific technical call.",
  },
];

export function ChatShell({ onBack }: { onBack: () => void }) {
  const [messages, setMessages] = useState<ChatMessage[]>(SEED_MESSAGES);
  const [input, setInput] = useState('');

  // TODO(anas): wire this to your FastAPI endpoint / SSE stream.
  // This handler currently does nothing but echo — replace the body
  // with your actual fetch/stream call into the LangGraph agent.
  function handleSend() {
    if (!input.trim()) return;
    const userMsg: ChatMessage = { id: crypto.randomUUID(), role: 'user', content: input };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');

    // --- replace below with real agent call ---
    // const res = await fetch('/api/chat', { method: 'POST', body: JSON.stringify({ message: input }) })
    // stream tokens in, then append trace data once resolved
  }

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
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--grey)' }}>
            askanas — ready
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
                }}
              >
                {m.content}
              </div>

              {/* TODO(anas): populate from your real eval/retrieval output */}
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
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 12,
                color: 'var(--indigo)',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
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

'use client';

import { useRef, useState } from 'react';
import type { PointerEvent } from 'react';

const NODES = [
    { n: '01', title: 'Input guardrail', body: 'LLM judge screens for prompt injection, off-topic asks and requests for personal data.' },
    { n: '02', title: 'ReAct agent', body: 'LangGraph loop on gpt-oss-20b via Groq decides which tool to call, and when it knows enough.' },
    { n: '03', title: 'Two tools', body: 'project_retrieval for depth, list_projects for full coverage. Relevance vs. completeness, by design.' },
    { n: '04', title: 'Vector search', body: 'Qdrant, 384-dim MiniLM embeddings run locally, top-6 by cosine similarity.' },
    { n: '05', title: 'Output check', body: 'A second judge reviews the answer for made-up claims, leaks and drift off topic.' },
    { n: '06', title: 'Evals', body: 'Groundedness, answer and context relevance, scored by an LLM judge on a test set.' },
];

/** "How the agent thinks" — dark section with a pointer-following flashlight overlay. */
export function AgentSection() {
    const [lightOn, setLightOn] = useState(true);
    const sectionRef = useRef<HTMLElement>(null);

    // Write the light position straight to CSS variables: no React re-render per pointer move.
    function moveLight(e: PointerEvent<HTMLElement>) {
        const el = sectionRef.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        el.style.setProperty('--fx', `${((e.clientX - r.left) / r.width) * 100}%`);
        el.style.setProperty('--fy', `${((e.clientY - r.top) / r.height) * 100}%`);
    }

    return (
        <section
            id="agent"
            ref={sectionRef}
            onPointerMove={moveLight}
            style={{ position: 'relative', overflow: 'hidden', padding: '120px 6vw 140px' }}
        >
            <div style={{ maxWidth: 1180, margin: '0 auto', position: 'relative' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 20 }}>
                    <div>
                        <p className="eyebrow" style={{ color: 'var(--sage-light)' }}>03 — how the agent thinks</p>
                        <h2 className="h2 rev" style={{ margin: '12px 0 0' }}>Every answer walks this path.</h2>
                    </div>
                    <button
                        type="button"
                        onClick={() => setLightOn((on) => !on)}
                        aria-pressed={lightOn}
                        className="btn"
                        style={{
                            position: 'relative',
                            zIndex: 2,
                            minHeight: 44,
                            padding: '10px 18px',
                            borderRadius: 22,
                            border: '1px solid rgba(243,238,227,.25)',
                            background: 'transparent',
                            color: 'var(--cream)',
                            font: '13px var(--font-mono)',
                            cursor: 'pointer',
                        }}
                    >
                        {lightOn ? 'flashlight: on' : 'flashlight: off'}
                    </button>
                </div>

                <ol className="grid-nodes" style={{ listStyle: 'none', padding: 0, margin: '56px 0 0' }}>
                    {NODES.map((node) => (
                        <li
                            key={node.n}
                            className="node rev"
                            style={{ padding: 22, borderRadius: 16, background: 'var(--surface)', border: '1px solid rgba(243,238,227,.1)' }}
                        >
                            <p style={{ margin: 0, font: '11px var(--font-mono)', color: 'var(--sage-light)' }}>{node.n}</p>
                            <p style={{ margin: '10px 0 6px', fontSize: 16, fontWeight: 600 }}>{node.title}</p>
                            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.55, color: 'var(--mist)' }}>{node.body}</p>
                        </li>
                    ))}
                </ol>

                <p style={{ margin: '40px 0 0', maxWidth: 640, fontSize: 15, lineHeight: 1.7, color: 'var(--mist)' }}>
                    Streaming over SSE, traced in LangSmith, and the sources behind every answer are shown right under it.
                </p>
            </div>

            <div
                aria-hidden="true"
                style={{
                    position: 'absolute',
                    inset: 0,
                    pointerEvents: 'none',
                    transition: 'opacity .4s',
                    opacity: lightOn ? 1 : 0,
                    background:
                        'radial-gradient(circle 240px at var(--fx, 50%) var(--fy, 45%), rgba(13,36,28,0) 0%, rgba(13,36,28,.2) 45%, rgba(13,36,28,.93) 100%)',
                }}
            />
        </section>
    );
}

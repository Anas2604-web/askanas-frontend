'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { prefersReducedMotion } from '@/lib/motion';

type Ripple = { id: number; x: number; y: number; delay: number };

const TAGS = [
    { label: 'langgraph', style: { left: '12%', top: '18%' } },
    { label: 'qdrant', style: { right: '11%', top: '30%', animationDelay: '-2s' } },
    { label: 'fastapi', style: { left: '8%', bottom: '22%', animationDelay: '-4s' } },
    { label: 'node.js', style: { right: '14%', bottom: '18%', animationDelay: '-5s' } },
];

const POLY = [
    [75, 8], [120, 24], [140, 66], [128, 112], [86, 140], [40, 132], [12, 96], [14, 50], [42, 18],
];

/** Hero "pond": clicking anywhere that isn't a link sends out three ripple rings. */
export function Hero({ ready }: { ready: boolean }) {
    const [ripples, setRipples] = useState<Ripple[]>([]);
    const seq = useRef(0);

    function ripple(e: MouseEvent<HTMLElement>) {
        if ((e.target as HTMLElement).closest('a, button')) return;
        if (prefersReducedMotion()) return;
        const r = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - r.left;
        const y = e.clientY - r.top;
        const base = (seq.current += 3);
        const rings = [0, 0.25, 0.5].map((delay, i) => ({ id: base + i, x, y, delay }));
        setRipples((prev) => [...prev, ...rings].slice(-9));
        window.setTimeout(() => {
            setRipples((prev) => prev.filter((q) => q.id < base || q.id > base + 2));
        }, 2600);
    }

    return (
        <header id="top" className={`hero${ready ? ' hero-ready' : ''}`} onClick={ripple}>
            {ripples.map((r) => (
                <span
                    key={r.id}
                    aria-hidden="true"
                    className="ripple-ring"
                    style={{ left: r.x, top: r.y, animationDelay: `${r.delay}s` }}
                />
            ))}

            {TAGS.map((t) => (
                <span key={t.label} aria-hidden="true" className="tag hero-tag" style={t.style}>
                    {t.label}
                </span>
            ))}

            <svg aria-hidden="true" width="150" height="150" viewBox="0 0 150 150" style={{ marginBottom: 36 }}>
                <g style={{ transformOrigin: '75px 75px', animation: 'spin 40s linear infinite' }}>
                    <polygon
                        points={POLY.map((p) => p.join(',')).join(' ')}
                        fill="none"
                        stroke="#3F6E57"
                        strokeOpacity=".35"
                        strokeWidth="1"
                    />
                    {POLY.map(([cx, cy]) => (
                        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="3" fill="#3F6E57" />
                    ))}
                </g>
                <circle cx="75" cy="75" r="50" fill="#FFFFFF" stroke="rgba(18,53,42,.08)" />
                <text x="75" y="88" textAnchor="middle" fontSize="38" fill="#3F6E57" style={{ fontFamily: 'var(--font-display)' }}>
                    AK
                </text>
            </svg>

            <h1
                style={{
                    margin: 0,
                    fontFamily: 'var(--font-display)',
                    fontWeight: 300,
                    fontSize: 'clamp(44px, 7vw, 104px)',
                    lineHeight: 1.02,
                    letterSpacing: '-0.01em',
                    maxWidth: 1000,
                }}
            >
                <span className="w" style={{ animationDelay: '.05s' }}>Anas</span>{' '}
                <span className="w" style={{ animationDelay: '.15s' }}>Khan</span>{' '}
                <span className="w" style={{ animationDelay: '.25s' }}>builds</span>
                <br />
                <span className="w" style={{ animationDelay: '.4s' }}>systems</span>{' '}
                <span className="w" style={{ animationDelay: '.5s' }}>that</span>{' '}
                <span className="w" style={{ animationDelay: '.65s', fontStyle: 'italic', color: 'var(--sage)' }}>reason.</span>
            </h1>
            <p
                className="w"
                style={{ animationDelay: '1s', margin: '28px 0 0', maxWidth: 600, fontSize: 18, lineHeight: 1.6, color: 'var(--muted)' }}
            >
                Developer at Sanntra Technologies. I ship AI agents, full-stack web apps and the servers they run on. Scroll
                for the work, or ask the agent that knows all of it.
            </p>
            <div
                className="w"
                style={{ animationDelay: '1.2s', display: 'flex', gap: 14, flexWrap: 'wrap', justifyContent: 'center', marginTop: 36 }}
            >
                <Link href="/chat" className="btn cta pill-btn">
                    ask the agent →
                </Link>
                <a
                    href="#work"
                    className="btn pill-btn"
                    style={{ border: '1px solid rgba(18,53,42,.2)', color: 'var(--forest)' }}
                >
                    see the work ↓
                </a>
            </div>

            <p style={{ position: 'absolute', bottom: 28, margin: 0, font: '12px var(--font-mono)', color: 'var(--muted)' }}>
                tip: click anywhere on this pond
            </p>
        </header>
    );
}

'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { posthog } from '@/lib/posthog';
import { gsap, ScrollTrigger, prefersReducedMotion, useIsoLayoutEffect } from '@/lib/motion';
import { useLenis } from '@/components/SmoothScroll';
import { Intro } from './Intro';
import { Hero } from './Hero';
import { AgentSection } from './AgentSection';
import { ContactModal } from './ContactModal';
import { EMAIL, GITHUB_URL, LINKEDIN_URL, type Need } from '@/lib/contact';

const INTRO_KEY = 'askanas:intro-seen';
/** How long the exit takes: the full intro zooms, the calm (reduced-motion) one fades. */
const EXIT_MS = { full: 1250, calm: 600 } as const;

/** 'pending' = not decided yet (SSR / before hydration); 'exit' = zoom or fade out; 'site' = done. */
type Phase = 'pending' | 'intro' | 'exit' | 'site';
export type IntroMode = 'full' | 'calm';

export function Landing() {
    const [phase, setPhase] = useState<Phase>('pending');
    const [mode, setMode] = useState<IntroMode>('full');
    const [zoom, setZoom] = useState(1);
    const [navDark, setNavDark] = useState(false);
    const [contactNeed, setContactNeed] = useState<Need | null>(null);
    const closeContact = useCallback(() => setContactNeed(null), []);
    const rootRef = useRef<HTMLDivElement>(null);
    const darkRef = useRef<HTMLDivElement>(null);
    const lenis = useLenis();

    // Decide on the client only, before paint (no hydration mismatch, no flash of the site).
    // This must stay free of side effects: React Strict Mode runs it twice in dev, so the
    // "seen" flag is written when the intro finishes, not here.
    useIsoLayoutEffect(() => {
        const forced = new URLSearchParams(window.location.search).get('intro') === '1';
        let seen = false;
        try {
            seen = sessionStorage.getItem(INTRO_KEY) === '1';
        } catch {
            /* storage blocked: play it */
        }
        if (!forced && seen) {
            document.documentElement.removeAttribute('data-intro');
            setPhase('site');
            return;
        }
        // ?intro=1 always gets the full show; otherwise reduced-motion users get the calm one.
        setMode(!forced && prefersReducedMotion() ? 'calm' : 'full');
        window.scrollTo(0, 0);
        setPhase('intro');
    }, []);

    // Wake the Render backend (it sleeps when idle) while the intro plays. Fire-and-forget.
    useEffect(() => {
        const api = process.env.NEXT_PUBLIC_API_URL;
        if (!api) return;
        fetch(`${api}/health`, { mode: 'no-cors', cache: 'no-store' }).catch(() => {});
    }, []);

    // Lock scrolling while the intro is on screen.
    useEffect(() => {
        if (phase !== 'intro' && phase !== 'exit') return;
        const html = document.documentElement;
        html.style.overflow = 'hidden';
        lenis?.stop();
        return () => {
            html.style.overflow = '';
            lenis?.start();
        };
    }, [phase, lenis]);

    const phaseRef = useRef(phase);
    phaseRef.current = phase;

    // Full: fly into the mini screen until it covers the viewport. Calm: fade out.
    const enter = useCallback(() => {
        if (phaseRef.current !== 'intro') return;
        phaseRef.current = 'exit';
        setZoom(Math.max(window.innerWidth / 340, window.innerHeight / 220) * 1.15);
        setPhase('exit');
    }, []);

    useEffect(() => {
        if (phase !== 'exit') return;
        const t = window.setTimeout(() => {
            try {
                sessionStorage.setItem(INTRO_KEY, '1');
            } catch {
                /* ignore */
            }
            document.documentElement.removeAttribute('data-intro');
            setPhase('site');
        }, EXIT_MS[mode]);
        return () => window.clearTimeout(t);
    }, [phase, mode]);

    // Scroll-driven effects. Reveals and the sun only run when motion is allowed;
    // the nav colour switch always runs because it's about legibility, not motion.
    useIsoLayoutEffect(() => {
        const root = rootRef.current;
        if (!root) return;

        const ctx = gsap.context(() => {
            if (darkRef.current) {
                ScrollTrigger.create({
                    trigger: darkRef.current,
                    start: 'top 40px',
                    end: 'bottom top',
                    onToggle: (self) => setNavDark(self.isActive),
                });
            }

            const mm = gsap.matchMedia();
            mm.add('(prefers-reduced-motion: no-preference)', () => {
                // Section titles and cards fade up as they enter.
                const reveals = gsap.utils.toArray<HTMLElement>('.rev', root);
                gsap.set(reveals, { opacity: 0, y: 14, filter: 'blur(6px)' });
                ScrollTrigger.batch(reveals, {
                    start: 'top 92%',
                    once: true,
                    onEnter: (els) =>
                        gsap.to(els, {
                            opacity: 1,
                            y: 0,
                            filter: 'blur(0px)',
                            duration: 0.9,
                            ease: 'expo.out',
                            stagger: 0.08,
                            // hand transform back to CSS so .card:hover lift still works
                            clearProps: 'transform,filter',
                        }),
                });

                // The sun sinks (and dims) as the sunset section scrolls past.
                const sunset = root.querySelector<HTMLElement>('.sunset');
                const sun = root.querySelector<HTMLElement>('.sun');
                if (!sunset || !sun) return;
                gsap.fromTo(
                    sun,
                    { y: -80, opacity: 1 },
                    {
                        y: 380,
                        opacity: 0.15,
                        ease: 'none',
                        scrollTrigger: { trigger: sunset, start: 'top bottom', end: 'bottom top', scrub: true },
                    },
                );
            });
        }, root);

        return () => ctx.revert();
    }, []);

    // Layout shifts once fonts load / the intro is removed: recompute trigger positions.
    useEffect(() => {
        if (phase === 'site') ScrollTrigger.refresh();
    }, [phase]);

    const showIntro = phase === 'intro' || phase === 'exit';

    return (
        <div ref={rootRef} style={{ minHeight: '100vh', fontFamily: 'var(--font-body)', color: 'var(--forest)', background: 'var(--cream)' }}>
            <noscript>
                <style>{'.w{opacity:1!important}html[data-intro] .intro-cover{display:none!important}'}</style>
            </noscript>

            {/* Painted before hydration when the intro is due, so the site never flashes underneath. */}
            {phase === 'pending' && <div className="intro-cover" aria-hidden="true" />}
            {showIntro && <Intro mode={mode} exiting={phase === 'exit'} zoom={zoom} onEnter={enter} />}

            <nav aria-label="Main" className="site-nav glass" data-dark={navDark}>
                <a href="#top" style={{ fontFamily: 'var(--font-display)', fontSize: 24 }}>
                    Anas Khan
                </a>
                <div style={{ display: 'flex', gap: 22, flexWrap: 'wrap', alignItems: 'center', fontFamily: 'var(--font-mono)', fontSize: 13 }}>
                    <a href="#work">work</a>
                    <a href="#sanntra">client work</a>
                    <a href="#agent">the agent</a>
                    <a href="#hire">hire me</a>
                    <Link href="/chat" className="btn cta" style={{ padding: '10px 16px', borderRadius: 20, fontWeight: 600 }}>
                        ask the agent →
                    </Link>
                    <button
                        type="button"
                        className="btn cta"
                        aria-haspopup="dialog"
                        onClick={() => setContactNeed('AI agent')}
                        style={{ padding: '10px 16px', borderRadius: 20, border: 0, font: '600 13px var(--font-mono)', cursor: 'pointer' }}
                    >
                        Hire me
                    </button>
                </div>
            </nav>
            <ContactModal need={contactNeed} onClose={closeContact} />

            <main>
                <Hero ready={phase === 'site'} />

                <section
                    aria-label="Now"
                    style={{
                        borderTop: '1px solid rgba(18,53,42,.1)',
                        borderBottom: '1px solid rgba(18,53,42,.1)',
                        padding: '18px 6vw',
                        display: 'flex',
                        gap: 28,
                        flexWrap: 'wrap',
                        justifyContent: 'center',
                        font: '13px var(--font-mono)',
                        color: 'var(--muted)',
                    }}
                >
                    <span><span style={{ color: 'var(--leaf)' }} aria-hidden="true">●</span> now: developer @ sanntra technologies</span>
                    <span>remote · india</span>
                    <span>open to freelance projects</span>
                    <span>b.tech csbs, 2026</span>
                </section>

                <WorkSection />
                <ClientSection />

                <section
                    aria-label="Sunset"
                    className="sunset"
                    style={{
                        position: 'relative',
                        height: 640,
                        overflow: 'hidden',
                        background: 'linear-gradient(180deg, #F3EEE3 0%, #F2D9C6 28%, #E2897C 52%, #2E4A3E 76%, #0D241C 100%)',
                    }}
                >
                    <div
                        aria-hidden="true"
                        className="sun"
                        style={{
                            position: 'absolute',
                            left: '50%',
                            top: '18%',
                            width: 220,
                            height: 220,
                            marginLeft: -110,
                            borderRadius: '50%',
                            background: 'radial-gradient(circle, #FFE3C2 0%, #F2A97E 55%, rgba(242,169,126,0) 72%)',
                        }}
                    />
                    <div style={{ position: 'absolute', left: 0, right: 0, top: '46%', textAlign: 'center', padding: '0 6vw' }}>
                        <p style={{ margin: 0, font: '400 clamp(30px, 4vw, 52px)/1.15 var(--font-display)', color: '#FFFFFF' }}>
                            The sun sets. <span style={{ fontStyle: 'italic' }}>Let&apos;s look under the hood.</span>
                        </p>
                    </div>
                </section>

                <div ref={darkRef} style={{ background: 'var(--night)', color: 'var(--cream)' }}>
                    <AgentSection />
                    <HireSection />
                    <ExperienceSection />
                    <Footer onContact={setContactNeed} />
                </div>
            </main>
        </div>
    );
}

function WorkSection() {
    return (
        <section id="work" className="section" style={{ padding: '120px 6vw 100px' }}>
            <p className="eyebrow">01 — selected work</p>
            <h2 className="h2 rev">Things I built end to end.</h2>
            <div className="grid-work">
                <article
                    className="card rev"
                    style={{ gridColumn: '1 / -1', display: 'flex', flexWrap: 'wrap', gap: 32, padding: 36, borderRadius: 20, background: 'var(--forest)', color: 'var(--cream)' }}
                >
                    <div style={{ flex: '1 1 380px', minWidth: 0 }}>
                        <p className="label" style={{ color: 'var(--sage-light)' }}>featured · agentic rag</p>
                        <h3 style={{ margin: '10px 0 12px', font: '400 40px/1.1 var(--font-display)' }}>AskAnas — a portfolio you talk to</h3>
                        <p style={{ margin: 0, fontSize: 16, lineHeight: 1.65, color: 'var(--fog)' }}>
                            A LangGraph ReAct agent that answers questions about my work from my own documents. It picks its tools,
                            retrieves from Qdrant, and every message passes LLM-as-judge guardrails on the way in and out.
                        </p>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 20, font: '12px var(--font-mono)', color: 'var(--fog)' }}>
                            {['langgraph', 'qdrant', 'fastembed', 'groq', 'next.js', 'sse streaming'].map((t) => (
                                <span key={t} className="stack-pill">{t}</span>
                            ))}
                        </div>
                    </div>
                    <div style={{ flex: '1 1 280px', display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12, alignContent: 'center' }}>
                        {[
                            ['4.4', 'groundedness /5'],
                            ['4.6', 'context rel. /5'],
                            ['4.67', 'answer rel. /5'],
                        ].map(([v, l]) => (
                            <div key={l} style={{ padding: 18, borderRadius: 14, background: 'var(--forest-raised)' }}>
                                <p style={{ margin: 0, font: '400 40px var(--font-display)' }}>{v}</p>
                                <p style={{ margin: '4px 0 0', font: '11px var(--font-mono)', color: 'var(--mist)' }}>{l}</p>
                            </div>
                        ))}
                    </div>
                </article>

                <ProjectCard
                    kicker="ai · code search"
                    title="RepoMind"
                    body="Paste a GitHub repo and ask it anything. Answers cite the exact file and line numbers. Background indexing, overlapping code chunks, per-repo limits and rate limiting."
                    stack="fastapi · langgraph · qdrant · next.js · clerk"
                />
                <ProjectCard
                    kicker="real-time · docker"
                    title="Remote Browser"
                    body="Drive a Chrome running in Docker from any web page. Screenshots stream over WebSocket every 150 ms; clicks and keys travel back over the Chrome DevTools Protocol."
                    stack="node · websocket · puppeteer · dockerode · react"
                />
                <ProjectCard
                    kicker="social impact · in progress"
                    kickerColor="var(--leaf)"
                    title="VanRakshak"
                    body="Reporting and alerts for human–wildlife conflict around Bandhavgarh Tiger Reserve. Geo queries find nearby incidents by radius and time; SOS alerts fan out through Redis."
                    stack="fastapi · mongodb 2dsphere · redis"
                />

                <article
                    className="card rev"
                    style={{ padding: 30, borderRadius: 20, border: '1px dashed rgba(18,53,42,.25)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
                >
                    <div>
                        <p className="label" style={{ color: 'var(--muted)' }}>more, ask the agent</p>
                        <p style={{ margin: '14px 0 0', font: '400 26px/1.3 var(--font-display)' }}>
                            Devdocs-AI · devConnect · FabricPipelines · UPI-mesh
                        </p>
                    </div>
                    <Link href="/chat" style={{ marginTop: 22, font: '500 13px var(--font-mono)', textDecoration: 'none' }}>
                        ask about these →
                    </Link>
                </article>
            </div>
        </section>
    );
}

function ProjectCard({
    kicker,
    kickerColor = 'var(--sage)',
    title,
    body,
    stack,
}: {
    kicker: string;
    kickerColor?: string;
    title: string;
    body: string;
    stack: string;
}) {
    return (
        <article className="card rev white-card" style={{ padding: 30 }}>
            <p className="label" style={{ color: kickerColor }}>{kicker}</p>
            <h3 style={{ margin: '10px 0', font: '400 30px/1.1 var(--font-display)' }}>{title}</h3>
            <p style={{ margin: 0, fontSize: 15, lineHeight: 1.6, color: 'var(--ink-soft)' }}>{body}</p>
            <p style={{ margin: '18px 0 0', font: '12px var(--font-mono)', color: 'var(--muted)' }}>{stack}</p>
        </article>
    );
}

function ClientSection() {
    return (
        <section id="sanntra" className="section" style={{ padding: '40px 6vw 140px' }}>
            <p className="eyebrow">02 — client work at sanntra technologies</p>
            <h2 className="h2 rev">Real clients. Live systems.</h2>
            <div className="grid-clients">
                <ClientCard
                    kicker="all india management association"
                    title="AIMA"
                    items={[
                        "Moved AIMA's web estate to a new Linux server: Portal, Event Management, MAT B-School, NMC, Simulation, aima.in, PG Courses, myAIMA, Blog, Case Research, Olympiad.",
                        'Rewrote legacy Classic ASP and Web Forms apps in ASP.NET Core, migrating SQL Server data to MySQL.',
                        "Payments: CCAvenue in Event Management, and moving apps onto AIMA's central payment hub.",
                        'Accounts-export JSON APIs and performance work on the Next.js aima.in site.',
                    ]}
                    stack="asp.net core · mysql · linux · nginx · next.js"
                />
                <ClientCard
                    kicker="member app backend"
                    title="Delhi Golf Club"
                    items={[
                        "Backend APIs for the members' Android and iOS app: dependents, KYC and obituaries.",
                        'Daily sync of member dependents from Microsoft Business Central into the app database.',
                        "Security patching of the club's DigitalOcean servers (PHP, NGINX, OpenJDK).",
                    ]}
                    stack="rest apis · cron · digitalocean"
                />
            </div>
        </section>
    );
}

function ClientCard({ kicker, title, items, stack }: { kicker: string; title: string; items: string[]; stack: string }) {
    return (
        <article className="card rev white-card" style={{ padding: 34 }}>
            <p className="label" style={{ color: 'var(--muted)' }}>{kicker}</p>
            <h3 style={{ margin: '10px 0 18px', font: '400 36px/1.1 var(--font-display)' }}>{title}</h3>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 15, lineHeight: 1.75, color: 'var(--ink-soft)' }}>
                {items.map((it) => (
                    <li key={it}>{it}</li>
                ))}
            </ul>
            <p style={{ margin: '20px 0 0', font: '12px var(--font-mono)', color: 'var(--muted)' }}>{stack}</p>
        </article>
    );
}

function HireSection() {
    const services = [
        ['AI agents & chatbots', 'RAG over your documents, tool-calling agents, guardrails and evals.'],
        ['Web apps', 'Next.js, React, Node.js/Express and FastAPI, from landing page to admin panel. Java/Spring Boot when the project needs it.'],
        ['Desktop & offline', "Electron + SQLite software that keeps working when the internet doesn't."],
        ['Deploy & migrate', 'Linux servers, Nginx, Docker, AWS EC2, DigitalOcean. Legacy to modern.'],
    ];
    return (
        <section id="hire" className="section" style={{ padding: '60px 6vw 120px' }}>
            <p className="eyebrow" style={{ color: 'var(--sage-light)' }}>04 — for clients</p>
            <h2 className="h2 rev">What I can build for you.</h2>
            <div className="grid-hire">
                {services.map(([title, body]) => (
                    <div key={title} style={{ padding: 30, background: 'var(--night)' }}>
                        <h3 style={{ margin: '0 0 10px', font: '400 26px var(--font-display)' }}>{title}</h3>
                        <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: 'var(--mist)' }}>{body}</p>
                    </div>
                ))}
            </div>
        </section>
    );
}

function ExperienceSection() {
    const rows = [
        ['oct 2026 — now', 'Developer, Sanntra Technologies'],
        ['2022 — 2026', 'B.Tech CSBS, Gyan Ganga Institute of Technology and Sciences'],
    ];
    return (
        <section aria-label="Experience" className="section" style={{ padding: '0 6vw 120px' }}>
            <p className="eyebrow" style={{ margin: '0 0 28px', color: 'var(--sage-light)' }}>05 — path so far</p>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
                {rows.map(([when, what], i) => (
                    <div
                        key={when}
                        style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: '12px 40px',
                            padding: '24px 0',
                            borderTop: '1px solid var(--hairline-dark)',
                            borderBottom: i === rows.length - 1 ? '1px solid var(--hairline-dark)' : undefined,
                        }}
                    >
                        <span style={{ width: 160, font: '13px var(--font-mono)', color: 'var(--mist)' }}>{when}</span>
                        <span style={{ flex: '1 1 300px', font: '400 26px var(--font-display)' }}>{what}</span>
                    </div>
                ))}
            </div>
        </section>
    );
}

const FOOTER_ASKS: [Need, string][] = [
    ['AI agent', 'I need an AI agent →'],
    ['Web app', 'I need a web app →'],
    ['Servers & deployment', 'Help with my servers →'],
    ['Something else', 'Something else →'],
];

function Footer({ onContact }: { onContact: (need: Need) => void }) {
    return (
        <footer style={{ padding: '100px 6vw 60px', textAlign: 'center', borderTop: '1px solid var(--hairline-dark)' }}>
            <p style={{ margin: 0, font: '400 clamp(40px, 6vw, 84px)/1.05 var(--font-display)' }}>
                Have something to build? <span style={{ fontStyle: 'italic', color: 'var(--sage-light)' }}>Let&apos;s talk.</span>
            </p>
            <p style={{ margin: '22px 0 0', font: '13px var(--font-mono)', color: 'var(--mist)' }}>
                pick one, add a few details, and send it by Gmail, email or WhatsApp
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginTop: 22 }}>
                {FOOTER_ASKS.map(([need, label]) => (
                    <button
                        key={need}
                        type="button"
                        aria-haspopup="dialog"
                        onClick={() => onContact(need)}
                        className="btn cta pill-btn"
                        style={{ padding: '15px 24px', border: 0, cursor: 'pointer' }}
                    >
                        {label}
                    </button>
                ))}
            </div>
            <Link
                href="/chat"
                style={{ display: 'inline-block', marginTop: 22, color: 'var(--cream)', font: '500 14px var(--font-mono)' }}
            >
                or ask the agent about me first
            </Link>
            <div style={{ display: 'flex', gap: 26, justifyContent: 'center', flexWrap: 'wrap', marginTop: 56, font: '13px var(--font-mono)' }}>
                <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--mist)' }}>github</a>
                <a href={LINKEDIN_URL} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--mist)' }}>linkedin</a>
                <a href={`mailto:${EMAIL}`} style={{ color: 'var(--mist)' }}>email</a>
                <a href="/Resume.pdf" download onClick={() => posthog.capture('resume_downloaded')} style={{ color: 'var(--mist)' }}>
                    resume.pdf
                </a>
            </div>
            <p style={{ margin: '40px 0 0', font: '12px var(--font-mono)', color: 'var(--footnote)' }}>
                © 2026 Anas Khan · built with next.js, fastapi and a lot of chai
            </p>
        </footer>
    );
}

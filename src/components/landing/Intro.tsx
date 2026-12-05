'use client';

import { useEffect, useMemo, useRef } from 'react';
import type { CSSProperties } from 'react';
import type { IntroMode } from './Landing';

const EASE = 'cubic-bezier(.76,0,.24,1)';
const AUTO_ENTER_MS = 5600;

type Dot = { lat: number; lon: number; size: number; hue: boolean };

/** 42 dots spread evenly over a sphere (golden-angle spiral). */
function makeDots(): Dot[] {
    const dots: Dot[] = [];
    for (let i = 0; i < 42; i++) {
        const lat = (Math.acos(1 - (2 * (i + 0.5)) / 42) * 180) / Math.PI - 90;
        const lon = (i * 137.508) % 360;
        dots.push({ lat, lon, size: 2 + (i % 3), hue: i % 5 === 0 });
    }
    return dots;
}

/**
 * Welcome screen: silk blobs, a rotating 3D dot sphere and a mini screen of the site.
 * Clicking (or waiting 5.5s) zooms the mini screen until it fills the viewport.
 *
 * mode 'calm' (prefers-reduced-motion): nothing drifts, rotates or zooms; entering is a
 * single 0.6s fade from the welcome screen to the site.
 */
export function Intro({
    mode,
    exiting,
    zoom,
    onEnter,
}: {
    mode: IntroMode;
    exiting: boolean;
    zoom: number;
    onEnter: () => void;
}) {
    const dots = useMemo(makeDots, []);
    const calm = mode === 'calm';
    const zooming = exiting && !calm;
    const still = (animation: string) => (calm ? 'none' : animation);
    const buttonRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        buttonRef.current?.focus({ preventScroll: true });
        // Calm mode never moves on by itself: the visitor clicks (or presses Enter) to enter.
        if (calm) return;
        const t = window.setTimeout(onEnter, AUTO_ENTER_MS);
        return () => window.clearTimeout(t);
    }, [onEnter, calm]);

    const rootStyle: CSSProperties = {
        position: 'fixed', left: 0, right: 0, top: 0, height: '100vh', maxHeight: 1000, zIndex: 100,
        border: 0, padding: 0, margin: 0, width: '100%',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 44,
        overflow: 'hidden', cursor: 'pointer',
        background: zooming ? 'rgba(13,36,28,0)' : 'var(--night)',
        textAlign: 'center', font: 'inherit', color: 'inherit',
        ...(calm
            ? { opacity: exiting ? 0 : 1, transition: 'opacity .6s ease' }
            : { transition: 'background .6s ease .5s' }),
    };
    const textStyle: CSSProperties = {
        position: 'relative', display: 'block',
        opacity: zooming ? 0 : 1, transform: zooming ? 'translateY(-14px)' : 'none',
        transition: 'opacity .35s, transform .5s',
    };
    const screenStyle: CSSProperties = {
        position: 'absolute', inset: 0, display: 'block', borderRadius: zooming ? 0 : 14,
        background: 'var(--cream)', overflow: 'hidden',
        boxShadow: zooming ? 'none' : '0 30px 80px rgba(0,0,0,.55), 0 0 0 1px rgba(255,255,255,.08)',
        transform: `scale(${zooming ? zoom : 1})`,
        transition: `transform 1.15s ${EASE}, border-radius .8s ${EASE}`,
        willChange: 'transform',
    };
    const miniStyle: CSSProperties = {
        display: 'block', padding: '22px 24px', textAlign: 'left',
        opacity: zooming ? 0 : 1, transition: 'opacity .3s',
    };

    return (
        <button ref={buttonRef} type="button" aria-label="Enter the site" onClick={onEnter} className="intro" style={rootStyle}>
            <span aria-hidden="true" style={{ position: 'absolute', inset: '-20%', filter: 'blur(80px)', opacity: 0.9 }}>
                <span style={{ position: 'absolute', left: '18%', top: '20%', width: '46%', height: '50%', borderRadius: '50%', background: '#1F5A45', animation: still('silk 16s ease-in-out infinite') }} />
                <span style={{ position: 'absolute', right: '14%', top: '34%', width: '40%', height: '44%', borderRadius: '50%', background: '#8C3B4C', animation: still('silk 19s ease-in-out infinite reverse') }} />
                <span style={{ position: 'absolute', left: '34%', bottom: '12%', width: '34%', height: '36%', borderRadius: '50%', background: '#FF5D73', opacity: 0.7, animation: still('silk 22s ease-in-out infinite') }} />
            </span>

            <span style={textStyle}>
                <span style={{ display: 'block', font: '13px var(--font-mono)', letterSpacing: '.2em', color: 'var(--fog)' }}>
                    HEY, WELCOME IN
                </span>
                <span style={{ display: 'block', marginTop: 14, font: '300 clamp(34px, 4.4vw, 58px)/1.05 var(--font-display)', color: 'var(--cream)' }}>
                    You&apos;re about to meet <span style={{ fontStyle: 'italic', color: '#FF8FA0' }}>Anas</span>.
                </span>
            </span>

            <span aria-hidden="true" style={{ position: 'relative', width: 340, height: 220, maxWidth: '86vw', perspective: 900 }}>
                <span style={{ position: 'absolute', left: '50%', top: '50%', width: 0, height: 0, transformStyle: 'preserve-3d', animation: still('orbit 26s linear infinite'), transform: calm ? 'rotateX(-14deg)' : undefined }}>
                    {dots.map((d, i) => (
                        <span
                            key={i}
                            style={{
                                position: 'absolute', width: d.size, height: d.size,
                                marginLeft: -d.size / 2, marginTop: -d.size / 2, borderRadius: '50%',
                                background: d.hue ? '#FF8FA0' : 'var(--sage-light)',
                                boxShadow: d.hue ? '0 0 10px #FF5D73' : '0 0 8px rgba(156,197,174,.8)',
                                transform: `rotateY(${d.lon}deg) rotateX(${d.lat}deg) translateZ(${zooming ? 900 : 230}px)`,
                                opacity: zooming ? 0 : 1,
                                transition: `transform 1.1s ${EASE} ${(i % 7) * 0.02}s, opacity .9s ease .2s`,
                            }}
                        />
                    ))}
                </span>
                <span style={screenStyle}>
                    <span style={miniStyle}>
                        <span style={{ display: 'flex', gap: 5, marginBottom: 26 }}>
                            <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#FF5D73' }} />
                            <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--fog)' }} />
                            <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--fog)' }} />
                        </span>
                        <span style={{ display: 'block', font: '300 27px/1.05 var(--font-display)', color: 'var(--forest)' }}>
                            Anas Khan builds systems that <span style={{ fontStyle: 'italic', color: 'var(--sage)' }}>reason.</span>
                        </span>
                        <span style={{ display: 'block', width: 92, height: 22, marginTop: 18, borderRadius: 12, background: '#FF5D73' }} />
                    </span>
                </span>
            </span>

            <span style={textStyle}>
                <span style={{ display: 'block', font: '12px var(--font-mono)', letterSpacing: '.12em', color: 'var(--fog)' }}>
                    {calm ? 'CLICK ANYWHERE TO ENTER' : 'CLICK THE SCREEN TO FLY IN'}
                </span>
                {!calm && (
                    <span style={{ display: 'block', width: 160, height: 2, margin: '14px auto 0', background: 'rgba(243,238,227,.15)', overflow: 'hidden' }}>
                        <span style={{ display: 'block', height: '100%', background: '#FF5D73', transformOrigin: 'left', animation: 'fill 5.5s linear forwards' }} />
                    </span>
                )}
            </span>
        </button>
    );
}

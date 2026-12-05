'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { gsap, ScrollTrigger, prefersReducedMotion } from '@/lib/motion';

const LenisContext = createContext<Lenis | null>(null);

/** The site-wide Lenis instance, or null when smooth scrolling is off (reduced motion). */
export function useLenis() {
    return useContext(LenisContext);
}

export function SmoothScroll({ children }: { children: React.ReactNode }) {
    const [lenis, setLenis] = useState<Lenis | null>(null);

    useEffect(() => {
        if (prefersReducedMotion()) return;

        const instance = new Lenis({
            lerp: 0.1,
            // in-page anchor links (#work, #agent…) scroll smoothly and clear the sticky nav
            anchors: { offset: -90 },
        });

        // Drive Lenis from GSAP's ticker so ScrollTrigger and Lenis share one frame loop.
        instance.on('scroll', ScrollTrigger.update);
        const tick = (time: number) => instance.raf(time * 1000);
        gsap.ticker.add(tick);
        gsap.ticker.lagSmoothing(0);

        setLenis(instance);

        return () => {
            gsap.ticker.remove(tick);
            instance.destroy();
            setLenis(null);
        };
    }, []);

    return <LenisContext.Provider value={lenis}>{children}</LenisContext.Provider>;
}

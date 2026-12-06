import posthog from 'posthog-js';

export function initPostHog() {
    if (typeof window === 'undefined') return;
    if (posthog.__loaded) return;

    posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY!, {
        api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com',
        // 'history_change' also records App Router client-side navigations (e.g. / → /chat),
        // not just the first full page load.
        capture_pageview: 'history_change',
        persistence: 'localStorage',
    });
}

export { posthog };
import type { Metadata } from 'next';
import { Newsreader, Manrope, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { PostHogProvider } from '@/components/PostHogProvider';
import { SmoothScroll } from '@/components/SmoothScroll';

const newsreader = Newsreader({
    subsets: ['latin'],
    style: ['normal', 'italic'],
    axes: ['opsz'],
    adjustFontFallback: false,
    variable: '--font-newsreader',
    display: 'swap',
});

const manrope = Manrope({
    subsets: ['latin'],
    variable: '--font-manrope',
    display: 'swap',
});

const jetbrains = JetBrains_Mono({
    subsets: ['latin'],
    variable: '--font-jetbrains',
    display: 'swap',
});

export const metadata: Metadata = {
    title: 'Anas Khan — Portfolio',
    description: "Anas Khan builds systems that reason. Talk to an AI agent built on his own projects.",
};

/**
 * Paint-blocking cover only: if the intro might play (not seen this session, or ?intro=1),
 * hide the landing until React hydrates. The actual decision is made client-side in
 * Landing, which removes this attribute when there's no intro or when it finishes.
 */
const introScript = `try{if(location.pathname==='/'&&(/[?&]intro=1(&|$)/.test(location.search)||sessionStorage.getItem('askanas:intro-seen')!=='1')){document.documentElement.setAttribute('data-intro','1')}}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html
            lang="en"
            className={`${newsreader.variable} ${manrope.variable} ${jetbrains.variable}`}
            suppressHydrationWarning
        >
            <head>
                <script dangerouslySetInnerHTML={{ __html: introScript }} />
            </head>
            <body>
                <PostHogProvider>
                    <SmoothScroll>{children}</SmoothScroll>
                </PostHogProvider>
            </body>
        </html>
    );
}

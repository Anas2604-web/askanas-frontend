'use client';

import { ConstellationAvatar } from './ConstellationAvatar';
import { useTheme } from '@/hooks/useTheme';

const STACK_TAGS = [
  { label: 'langgraph', pos: { top: '14%', left: '12%' }, delay: '0s' },
  { label: 'qdrant', pos: { top: '22%', right: '10%' }, delay: '1.4s' },
  { label: 'fastapi', pos: { bottom: '20%', left: '8%' }, delay: '2.7s' },
  { label: 'litellm', pos: { bottom: '14%', right: '13%' }, delay: '.8s' },
];

const HEADLINE_WORDS = [
  { text: 'Anas', delay: 0.05 },
  { text: 'Khan', delay: 0.15 },
  { text: 'builds', delay: 0.25, break: true },
  { text: 'systems', delay: 0.4 },
  { text: 'that', delay: 0.5 },
  { text: 'reason', delay: 0.65, accent: true },
  { text: '.', delay: 0.75 },
];

export function Hero({ onEnter }: { onEnter: () => void }) {
  const { theme, toggle } = useTheme();

  return (
    <section
      style={{
        position: 'relative',
        overflow: 'hidden',
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '6vh 6vw',
      }}
    >
      {/* dot-grid texture, masked toward edges */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage:
            'linear-gradient(var(--hairline) 1px, transparent 1px), linear-gradient(90deg, var(--hairline) 1px, transparent 1px)',
          backgroundSize: '44px 44px',
          maskImage: 'radial-gradient(ellipse 70% 60% at 50% 40%, #000 0%, transparent 75%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 70% 60% at 50% 40%, #000 0%, transparent 75%)',
          pointerEvents: 'none',
        }}
      />

      {STACK_TAGS.map((tag) => (
        <span
          key={tag.label}
          style={{
            position: 'absolute',
            ...tag.pos,
            fontFamily: 'var(--font-mono)',
            fontSize: 12,
            color: 'var(--grey)',
            border: '1px solid var(--hairline)',
            padding: '5px 11px',
            borderRadius: 20,
            pointerEvents: 'none',
            animation: `drift 7s ease-in-out infinite`,
            animationDelay: tag.delay,
          }}
        >
          {tag.label}
        </span>
      ))}

      <button
        onClick={toggle}
        style={{
          position: 'fixed',
          top: 24,
          right: 28,
          background: 'none',
          border: '1px solid var(--hairline)',
          color: 'var(--grey)',
          fontFamily: 'var(--font-mono)',
          fontSize: 11,
          padding: '7px 12px',
          borderRadius: 20,
          cursor: 'pointer',
        }}
      >
        {theme === 'light' ? 'dark mode' : 'light mode'}
      </button>

      <div style={{ marginBottom: 36 }}>
        <ConstellationAvatar />
      </div>

      <h1
        style={{
          fontFamily: 'var(--font-display)',
          fontWeight: 500,
          fontSize: 'clamp(40px, 6.4vw, 84px)',
          lineHeight: 1.05,
          letterSpacing: '-0.01em',
          maxWidth: 920,
          textAlign: 'center',
        }}
      >
        {HEADLINE_WORDS.map((w, i) => (
          <span key={i}>
            <span
              style={{
                display: 'inline-block',
                opacity: 0,
                color: w.accent ? 'var(--indigo)' : undefined,
                fontStyle: w.accent ? 'italic' : undefined,
                fontWeight: w.accent ? 300 : undefined,
                animation: 'reveal .8s cubic-bezier(.22,1,.36,1) forwards',
                animationDelay: `${w.delay}s`,
              }}
            >
              {w.text}
            </span>
            {w.break ? <br /> : ' '}
          </span>
        ))}
      </h1>

      <p
        style={{
          marginTop: 28,
          fontSize: 17,
          color: 'var(--grey)',
          maxWidth: 520,
          textAlign: 'center',
          lineHeight: 1.6,
          opacity: 0,
          animation: 'fadeUp .9s ease forwards',
          animationDelay: '1.15s',
        }}
      >
        Not a portfolio you scroll - one you talk to. Ask about the projects, the architecture,
        or the decisions behind them.
      </p>

      <button
        onClick={onEnter}
        style={{
          marginTop: 56,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 10,
          border: 'none',
          background: 'none',
          color: 'var(--bone)',
          fontFamily: 'var(--font-mono)',
          fontSize: 13,
          cursor: 'pointer',
        }}
      >
        ask me anything
        <span
          style={{
            width: 1,
            height: 34,
            background: 'var(--hairline)',
          }}
        />
      </button>

      <style jsx>{`
        @keyframes reveal {
          to {
            opacity: 1;
          }
        }
        @keyframes fadeUp {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes drift {
          0%,
          100% {
            transform: translateY(0);
          }
          50% {
            transform: translateY(-9px);
          }
        }
      `}</style>
    </section>
  );
}

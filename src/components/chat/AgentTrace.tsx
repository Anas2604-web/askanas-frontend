'use client';

import type { ChatMessage } from '@/components/ChatShell';

type Step = { key: string; mark: string; markColor: string; text: string; pending?: boolean };

const OK = '#7FD1A0';
const GO = '#9CC5AE';
const DIM = '#A7B8AD';
const WARN = '#F2C27B';

/** Canned replies the backend sends instead of running the agent. */
const GUARDRAIL_PREFIX = 'I can only answer questions about Anas';
const RATE_LIMIT_PREFIX = "You've hit the message limit";

/**
 * The backend currently sends one `trace` event (sources + elapsed) rather than per-step
 * events, so the timeline is derived from what the message already holds: whether output has
 * started, which sources came back, and whether the stream finished, stopped or failed.
 * When per-step SSE events exist, build `steps` from them instead.
 */
function deriveSteps(m: ChatMessage, streaming: boolean): Step[] {
    if (m.status === 'error') {
        return [{ key: 'err', mark: '✕', markColor: '#FF8FA0', text: "couldn't reach the agent" }];
    }

    const text = m.content.trimStart();
    const blocked = text.startsWith(GUARDRAIL_PREFIX);
    const limited = text.startsWith(RATE_LIMIT_PREFIX);
    if (blocked || limited) {
        return [
            blocked
                ? { key: 'in', mark: '✕', markColor: WARN, text: 'input guardrail · blocked' }
                : { key: 'in', mark: '✕', markColor: WARN, text: 'rate limited' },
        ];
    }

    const started = m.content.length > 0 || !!m.trace;
    const steps: Step[] = [];

    if (!started && streaming) {
        steps.push({ key: 'in', mark: '…', markColor: DIM, text: 'input guardrail · checking', pending: true });
    } else if (started) {
        steps.push({ key: 'in', mark: '✓', markColor: OK, text: 'input guardrail · safe' });
    }

    const sources = m.trace?.sources ?? [];
    if (sources.length > 0) {
        steps.push({ key: 'tool', mark: '→', markColor: GO, text: 'tool call · project_retrieval' });
        const scores = sources.map((s) => s.score).filter((s): s is number => typeof s === 'number');
        const top = scores.length ? ` · top score ${Math.max(...scores).toFixed(2)}` : '';
        steps.push({
            key: 'qdrant',
            mark: '→',
            markColor: GO,
            text: `qdrant · ${sources.length} chunk${sources.length === 1 ? '' : 's'}${top}`,
        });
    }

    if (m.content.length > 0) {
        steps.push({ key: 'write', mark: '→', markColor: GO, text: 'writing answer', pending: streaming });
    }

    if (!streaming && m.status === 'stopped') {
        steps.push({ key: 'stop', mark: '■', markColor: DIM, text: 'stopped by you' });
    } else if (!streaming && m.content.length > 0) {
        steps.push({ key: 'out', mark: '✓', markColor: OK, text: 'output check · done' });
    }

    return steps;
}

export function AgentTrace({ message, streaming }: { message: ChatMessage; streaming: boolean }) {
    const steps = deriveSteps(message, streaming);
    const elapsed = message.trace?.elapsed;

    return (
        <div
            style={{
                padding: '16px 18px',
                borderRadius: 14,
                background: 'var(--forest)',
                color: 'var(--cream)',
                font: '12.5px/1.9 var(--font-mono)',
            }}
        >
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--mist)', marginBottom: 4 }}>
                <span>agent trace</span>
                <span>{elapsed !== undefined ? `${elapsed}s` : streaming ? 'running…' : ''}</span>
            </div>
            <ol aria-label="Agent steps" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {steps.map((s) => (
                    <li key={s.key} className="trace-step">
                        <span
                            aria-hidden="true"
                            style={{ color: s.markColor, animation: s.pending ? 'pulse 1.4s infinite' : undefined, display: 'inline-block' }}
                        >
                            {s.mark}
                        </span>{' '}
                        {s.text}
                    </li>
                ))}
            </ol>
        </div>
    );
}

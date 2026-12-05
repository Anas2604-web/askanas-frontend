'use client';

import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { posthog } from '@/lib/posthog';
import { useLenis } from '@/components/SmoothScroll';
import {
    BUDGETS,
    NEEDS,
    WHATSAPP_NUMBER,
    gmailUrl,
    mailtoUrl,
    whatsappUrl,
    type ContactFields,
    type Need,
} from '@/lib/contact';

type Channel = 'gmail' | 'mailto' | 'whatsapp';

/**
 * "Tell me what you're building" — a native <dialog> opened with showModal(), so focus is
 * trapped and Esc closes it. Nothing is sent from the site: each button opens Gmail, the
 * visitor's mail app or WhatsApp with the message pre-filled.
 *
 * `need` non-null = open with that option pre-selected; null = closed.
 */
export function ContactModal({ need, onClose }: { need: Need | null; onClose: () => void }) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const openerRef = useRef<HTMLElement | null>(null);
    const lenis = useLenis();
    const [fields, setFields] = useState<ContactFields>({
        name: '',
        email: '',
        need: 'AI agent',
        message: '',
        budget: '',
    });

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog || need === null) return;

        openerRef.current = document.activeElement as HTMLElement | null;
        setFields((f) => ({ ...f, need }));
        if (!dialog.open) dialog.showModal();
        lenis?.stop();
        document.documentElement.style.overflow = 'hidden';

        return () => {
            if (dialog.open) dialog.close();
            lenis?.start();
            document.documentElement.style.overflow = '';
            // Hand focus back to whichever button opened the modal.
            openerRef.current?.focus({ preventScroll: true });
        };
    }, [need, lenis]);

    function set<K extends keyof ContactFields>(key: K, value: ContactFields[K]) {
        setFields((f) => ({ ...f, [key]: value }));
    }

    function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        const channel = (submitter?.value || 'gmail') as Channel;
        posthog.capture('contact_sent', { channel, need: fields.need, budget: fields.budget || null });

        if (channel === 'mailto') {
            window.location.href = mailtoUrl(fields);
        } else {
            const url = channel === 'whatsapp' ? whatsappUrl(fields) : gmailUrl(fields);
            window.open(url, '_blank', 'noopener,noreferrer');
        }
    }

    return (
        <dialog
            ref={dialogRef}
            className="contact-dialog"
            aria-labelledby="contact-title"
            data-lenis-prevent
            // Esc fires `cancel`, then `close`: both route back through React state.
            onClose={onClose}
            // Clicking the blurred backdrop (outside the panel) closes it.
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <form className="contact-panel" onSubmit={handleSubmit}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
                    <div>
                        <p className="contact-label" style={{ margin: 0, color: 'var(--sage)' }}>
                            hire me
                        </p>
                        <h2 id="contact-title" style={{ margin: '8px 0 0', font: '400 clamp(28px, 4vw, 38px)/1.1 var(--font-display)' }}>
                            Tell me what you&apos;re building.
                        </h2>
                    </div>
                    <button type="button" className="contact-close" aria-label="Close" onClick={onClose}>
                        ×
                    </button>
                </div>

                <div className="contact-grid">
                    <label className="contact-field">
                        <span className="contact-label">name</span>
                        <input
                            type="text"
                            autoComplete="name"
                            value={fields.name}
                            onChange={(e) => set('name', e.target.value)}
                        />
                    </label>
                    <label className="contact-field">
                        <span className="contact-label">your email</span>
                        <input
                            type="email"
                            autoComplete="email"
                            value={fields.email}
                            onChange={(e) => set('email', e.target.value)}
                        />
                    </label>
                    <label className="contact-field">
                        <span className="contact-label">what you need</span>
                        <select value={fields.need} onChange={(e) => set('need', e.target.value as Need)}>
                            {NEEDS.map((n) => (
                                <option key={n} value={n}>
                                    {n}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="contact-field">
                        <span className="contact-label">budget (optional)</span>
                        <select value={fields.budget} onChange={(e) => set('budget', e.target.value)}>
                            <option value="">choose…</option>
                            {BUDGETS.map((b) => (
                                <option key={b} value={b}>
                                    {b}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="contact-field" style={{ gridColumn: '1 / -1' }}>
                        <span className="contact-label">message</span>
                        <textarea
                            required
                            rows={5}
                            value={fields.message}
                            onChange={(e) => set('message', e.target.value)}
                            placeholder="What are you building, and where are you stuck?"
                        />
                    </label>
                </div>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginTop: 22 }}>
                    <button type="submit" value="gmail" className="btn cta contact-send" style={{ fontWeight: 600 }}>
                        Send via Gmail →
                    </button>
                    <button type="submit" value="mailto" className="btn contact-send contact-send-ghost">
                        Use my email app
                    </button>
                    {WHATSAPP_NUMBER && (
                        <button type="submit" value="whatsapp" className="btn contact-send contact-send-ghost">
                            WhatsApp
                        </button>
                    )}
                </div>
                <p className="contact-label" style={{ margin: '14px 0 0', color: 'var(--muted)' }}>
                    nothing is sent from this site: your own app opens with it filled in
                </p>
            </form>
        </dialog>
    );
}

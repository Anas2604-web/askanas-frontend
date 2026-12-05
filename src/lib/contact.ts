export const EMAIL = 'annaasskhan6@gmail.com';
export const LINKEDIN_URL = 'https://www.linkedin.com/in/anas2604/';
export const GITHUB_URL = 'https://github.com/Anas2604-web';
// Full international number, digits only (wa.me format). Leave empty to hide every WhatsApp button.
export const WHATSAPP_NUMBER = '919993459292';

export const NEEDS = ['AI agent', 'Web app', 'Servers & deployment', 'Something else'] as const;
export type Need = (typeof NEEDS)[number];

export const BUDGETS = ['<₹25k', '₹25k–1L', '₹1L+', 'not sure'] as const;

export type ContactFields = {
    name: string;
    email: string;
    need: Need;
    message: string;
    budget: string;
};

export function contactSubject(f: ContactFields) {
    return `[Portfolio] ${f.need} — ${f.name.trim() || 'no name given'}`;
}

export function contactBody(f: ContactFields) {
    return [
        `Name: ${f.name.trim() || '-'}`,
        `Email: ${f.email.trim() || '-'}`,
        `What I need: ${f.need}`,
        `Budget: ${f.budget || 'not specified'}`,
        '',
        'Message:',
        f.message.trim(),
    ].join('\n');
}

export function gmailUrl(f: ContactFields) {
    return (
        'https://mail.google.com/mail/?view=cm&fs=1' +
        `&to=${encodeURIComponent(EMAIL)}` +
        `&su=${encodeURIComponent(contactSubject(f))}` +
        `&body=${encodeURIComponent(contactBody(f))}`
    );
}

export function mailtoUrl(f: ContactFields) {
    return `mailto:${EMAIL}?subject=${encodeURIComponent(contactSubject(f))}&body=${encodeURIComponent(contactBody(f))}`;
}

export function whatsappUrl(f: ContactFields) {
    return `https://wa.me/${WHATSAPP_NUMBER.replace(/\D/g, '')}?text=${encodeURIComponent(contactBody(f))}`;
}

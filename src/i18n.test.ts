import { describe, it, expect } from 'vitest';
import { translations } from './i18n';
import { appointmentSchema, clientSchema, serviceSchema } from './lib/validation';

const en = Object.keys(translations.en);
const pt = Object.keys(translations.pt);

describe('i18n - paridade EN/PT', () => {
    it('tem exatamente as mesmas chaves nos dois idiomas', () => {
        expect([...pt].sort()).toEqual([...en].sort());
    });

    it('não tem traduções vazias', () => {
        const emptyEn = en.filter((k) => !translations.en[k as keyof typeof translations.en]?.trim());
        const emptyPt = pt.filter((k) => !translations.pt[k as keyof typeof translations.pt]?.trim());
        expect(emptyEn).toEqual([]);
        expect(emptyPt).toEqual([]);
    });

    it('as traduções PT diferem do inglês (não são cópias esquecidas)', () => {
        // Chaves que são iguais por natureza (siglas, etc.) ficam de fora
        const allowed = new Set(['month.prev', 'month.next']);
        const identical = en.filter((k) => {
            if (allowed.has(k)) return false;
            const a: string = translations.en[k as keyof typeof translations.en];
            const b: string = translations.pt[k as keyof typeof translations.pt];
            return a === b && a.length > 3;
        });
        expect(identical).toEqual([]);
    });
});

describe('i18n - cobertura das validações', () => {
    // Todos os códigos que src/lib/validation.ts pode devolver
    const codes = [
        'name.min',
        'name.max',
        'color.format',
        'service.date',
        'service.client',
        'service.hours.min',
        'service.hours.max',
        'service.rate.min',
        'service.rate.max',
        'service.total',
        'appointment.date',
        'appointment.time',
        'appointment.title.min',
        'appointment.title.max',
        'appointment.notes.max',
        'appointment.client',
        'appointment.status',
    ];

    it('todos os códigos de validação têm chave em EN e PT', () => {
        const key = (c: string) => `validation.${c}`;
        const missing = codes.filter(
            (c) =>
                !en.includes(key(c)) ||
                !pt.includes(key(c)) ||
                !translations.en[key(c) as keyof typeof translations.en]?.trim() ||
                !translations.pt[key(c) as keyof typeof translations.pt]?.trim(),
        );
        expect(missing).toEqual([]);
    });

    it('os schemas só emitem códigos conhecidos (nenhum texto em inglês)', () => {
        const known = new Set(codes);
        const collect = (issues: Array<{ message: string }>) => issues.map((i) => i.message);

        const badClient = clientSchema.safeParse({ name: 'x', color: 'nope' });
        const badService = serviceSchema.safeParse({ date: 'x', client_id: 'y', time_worked: 0, hourly_rate: -1, total: -1 });
        const badAppointment = appointmentSchema.safeParse({
            date: 'x',
            time: 'x',
            title: '',
            notes: 'x'.repeat(501),
            status: 'nope',
            client_id: 'y',
        });

        const messages = [
            ...(badClient.success ? [] : collect(badClient.error.issues)),
            ...(badService.success ? [] : collect(badService.error.issues)),
            ...(badAppointment.success ? [] : collect(badAppointment.error.issues)),
        ];

        expect(messages.length).toBeGreaterThan(0);
        expect(messages.filter((m) => !known.has(m))).toEqual([]);
    });
});

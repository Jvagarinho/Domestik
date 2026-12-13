import { describe, it, expect, vi, afterEach } from 'vitest';
import { generateDemoAppointments, generateDemoServices } from './demoData';

afterEach(() => {
    vi.useRealTimers();
});

const monthsOf = (dates: string[]) =>
    [...new Set(dates.map((d) => d.slice(0, 7)))].sort();

describe('generateDemoServices - cobertura até ao mês atual', () => {
    it('em dezembro inclui todos os meses do ano e não inventa dias futuros', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date(2026, 11, 13)); // 13 Dec 2026

        const services = generateDemoServices();
        const today = '2026-12-13';

        expect(services.length).toBeGreaterThan(0);
        // Janeiro a dezembro, todos representados
        expect(monthsOf(services.map((s) => s.date))).toEqual([
            '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06',
            '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12',
        ]);
        // Há serviços no mês atual, mas nenhum depois de hoje
        expect(services.some((s) => s.date.startsWith('2026-12'))).toBe(true);
        expect(services.every((s) => s.date <= today)).toBe(true);
    });

    it('ao passar para o ano seguinte, gerar de novo já traz o novo mês atual', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date(2027, 0, 15)); // 15 Jan 2027

        const services = generateDemoServices();

        expect(monthsOf(services.map((s) => s.date))).toEqual(['2027-01']);
        expect(services.every((s) => s.date <= '2027-01-15')).toBe(true);
        expect(services.some((s) => s.date.startsWith('2027-01'))).toBe(true);
    });

    it('em março só gera janeiro-março, sem meses futuros', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date(2026, 2, 20)); // 20 Mar 2026

        const services = generateDemoServices();

        expect(monthsOf(services.map((s) => s.date))).toEqual([
            '2026-01', '2026-02', '2026-03',
        ]);
        expect(services.every((s) => s.date <= '2026-03-20')).toBe(true);
    });
});

describe('generateDemoAppointments - relativo ao mês atual', () => {
    it('inclui compromissos no mês atual e no seguinte', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date(2026, 11, 13)); // Dec 2026

        const appointments = generateDemoAppointments();
        const months = monthsOf(appointments.map((a) => a.date));

        expect(months).toContain('2026-12');
        expect(months).toContain('2027-01');
    });
});

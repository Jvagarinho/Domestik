import { describe, it, expect } from 'vitest';
import { aggregateByMonth } from './DashboardAdvanced';
import type { Service } from '../types';

const svc = (date: string, total: number): Service => ({
    id: `svc-${date}`,
    date,
    client_id: 'client-1',
    time_worked: 4,
    hourly_rate: 25,
    total,
});

describe('aggregateByMonth', () => {
    it('agrupa por mês local sem deslocamento de fuso horário', () => {
        // Prova que o fuso negativo (UTC-5) está ativo: sem isso este teste
        // não detetaria o regresso para new Date('yyyy-MM-dd')
        expect(new Date('2026-01-01').getMonth()).toBe(11);

        const totals = aggregateByMonth(
            [svc('2026-01-01', 100), svc('2026-06-15', 50), svc('2026-12-31', 25)],
            2026,
        );

        expect(totals).toHaveLength(12);
        expect(totals[0]).toBe(100); // janeiro - não dezembro do ano anterior
        expect(totals[5]).toBe(50);
        expect(totals[11]).toBe(25);
    });

    it('soma todos os serviços do mesmo mês', () => {
        const totals = aggregateByMonth(
            [svc('2026-03-01', 10), svc('2026-03-15', 20), svc('2026-03-31', 30)],
            2026,
        );
        expect(totals[2]).toBe(60);
    });

    it('ignora serviços de outros anos', () => {
        const totals = aggregateByMonth([svc('2025-03-10', 999)], 2026);
        expect(totals.every((v) => v === 0)).toBe(true);
    });

    it('devolve 12 zeros quando não há serviços', () => {
        expect(aggregateByMonth([], 2026)).toEqual(new Array(12).fill(0));
    });
});

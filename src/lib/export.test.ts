import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
    escapeCsvField,
    toCsv,
    buildMonthlyReportHtml,
    exportToExcel,
    exportToPDF,
    reportFileStem,
} from './export';
import type { Client, Service } from '../types';

const client: Client = { id: 'c1', name: 'Maria Silva', color: '#10B981' };
const services: Service[] = [
    { id: 's1', date: '2026-12-01', client_id: 'c1', time_worked: 4, hourly_rate: 25, total: 100 },
    { id: 's2', date: '2026-12-15', client_id: 'c1', time_worked: 2.5, hourly_rate: 20, total: 50 },
];
// Data local (não ISO): imune ao fuso negativo fixado no setup dos testes
const dec2026 = new Date(2026, 11, 1);

// Garante que um teste com fake timers não contamina os seguintes
beforeEach(() => {
    vi.useRealTimers();
});

describe('escapeCsvField (RFC 4180)', () => {
    it('devolve campos simples sem aspas', () => {
        expect(escapeCsvField('2026-12-08')).toBe('2026-12-08');
        expect(escapeCsvField('Maria Silva')).toBe('Maria Silva');
    });

    it('envolve em aspas os campos com vírgula', () => {
        expect(escapeCsvField('Silva, Maria')).toBe('"Silva, Maria"');
    });

    it('duplica as aspas internas', () => {
        expect(escapeCsvField('O\'Brien "Jr"')).toBe('"O\'Brien ""Jr"""');
    });

    it('escapa quebras de linha', () => {
        expect(escapeCsvField('nome\nlinha2')).toBe('"nome\nlinha2"');
    });
});

describe('toCsv', () => {
    const rows = [
        ['Data', 'Cliente'],
        ['2026-12-08', 'Silva, Maria'],
        ['2026-12-09', 'O\'Brien "Jr"'],
    ];

    it('começa com BOM UTF-8 para o Excel não estragar acentos e o €', () => {
        expect(toCsv(rows).charCodeAt(0)).toBe(0xfeff);
    });

    it('usa CRLF como separador de registos', () => {
        const body = toCsv(rows).slice(1);
        expect(body.split('\r\n')).toHaveLength(3);
    });

    it('mantém cada registo com o mesmo número de colunas', () => {
        const lines = toCsv(rows).slice(1).split('\r\n');
        // Contamos as vírgulas que NÃO estão dentro de aspas
        const columns = (line: string) => (line.match(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/g) ?? []).length + 1;
        expect(lines.map(columns)).toEqual([2, 2, 2]);
    });

    it('não perde o símbolo da moeda nem os acentos', () => {
        const csv = toCsv([['Cliente', 'Total'], ['João Pereira', '€120,00']]);
        expect(csv).toContain('João Pereira');
        expect(csv).toContain('€120,00');
    });

    it('roundtrip: os campos com vírgula continuam separáveis', () => {
        const csv = toCsv([['Silva, Maria']]);
        const field = csv.slice(1).split('\r\n')[0];
        expect(field).toBe('"Silva, Maria"');
        // um parser simples devolve o valor original
        expect(field.slice(1, -1).replace(/""/g, '"')).toBe('Silva, Maria');
    });
});

describe('reportFileStem', () => {
    it('produz nomes estáveis, sem espaços nem dependência do idioma', () => {
        expect(reportFileStem(dec2026)).toBe('Domestik_2026-12');
        expect(reportFileStem(new Date(2026, 0, 15))).toBe('Domestik_2026-01');
    });
});

describe('buildMonthlyReportHtml (relatório PDF)', () => {
    it('em inglês, com título, mês localizado e total geral', () => {
        const html = buildMonthlyReportHtml(services, [client], 'en', dec2026);

        expect(html).toContain('<!DOCTYPE html>');
        expect(html).toContain('Monthly Report - December 2026');
        expect(html).toContain('GRAND TOTAL');
        expect(html).toContain('$150.00');
        expect(html).toContain('Maria Silva');
        // CSS de impressão A4 presente
        expect(html).toContain('@page { size: A4;');
    });

    it('em português, com mês localizado (não "December")', () => {
        const html = buildMonthlyReportHtml(services, [client], 'pt', dec2026);

        expect(html).toContain('Relatório Mensal - dezembro 2026');
        expect(html).toContain('TOTAL GERAL');
        expect(html).toContain('€150.00');
        expect(html).not.toContain('December');
    });

    it('escapa nomes de clientes contra injeção de HTML', () => {
        const evil: Client = { id: 'c2', name: '<img src=x onerror=alert(1)>', color: '#000000' };
        const html = buildMonthlyReportHtml(
            [{ ...services[0], client_id: 'c2' }],
            [evil],
            'en',
            dec2026,
        );

        expect(html).not.toContain('<img src=x');
        expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    });

    it('mostra a secção de filtros apenas quando há filtros, com valores escapados', () => {
        const without = buildMonthlyReportHtml(services, [client], 'en', dec2026);
        expect(without).not.toContain('Applied Filters');

        const withFilters = buildMonthlyReportHtml(services, [client], 'en', dec2026, {
            filterClient: 'c1',
            startDate: '2026-12-01',
            endDate: '2026-12-31',
            minValue: '10',
            maxValue: '100',
            getClientName: () => 'Maria <Silva>',
        });
        expect(withFilters).toContain('Applied Filters');
        expect(withFilters).toContain('Maria &lt;Silva&gt;');
        expect(withFilters).toContain('2026-12-31');
        expect(withFilters).toContain('Max Value');
    });

    it('serviço sem cliente conhecido aparece como "Desconhecido"/"Unknown"', () => {
        const html = buildMonthlyReportHtml(
            [{ ...services[0], client_id: 'missing' }],
            [client],
            'en',
            dec2026,
        );
        expect(html).toContain('Unknown');
    });
});

describe('exportToExcel', () => {
    it('descarrega um CSV com nome estável, tipo correto e liberta o ObjectURL', () => {
        vi.useFakeTimers();
        const anchors: HTMLAnchorElement[] = [];
        const realCreate = document.createElement.bind(document);
        const createSpy = vi.spyOn(document, 'createElement').mockImplementation(((
            tag: string,
        ) => {
            const el = realCreate(tag);
            if (tag === 'a') anchors.push(el as HTMLAnchorElement);
            return el;
        }) as typeof document.createElement);
        const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:csv');
        const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
        const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

        exportToExcel(services, [client], 'pt', dec2026);

        expect(anchors).toHaveLength(1);
        expect(anchors[0].download).toBe('Domestik_2026-12_Report.csv');
        const blob = createObjectURL.mock.calls[0][0] as Blob;
        expect(blob.type).toContain('text/csv');
        expect(click).toHaveBeenCalledTimes(1);

        // O URL é libertado passado um momento - cada export não acumula memória
        expect(revoke).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1100);
        expect(revoke).toHaveBeenCalledWith('blob:csv');

        createSpy.mockRestore();
    });
});

describe('exportToPDF', () => {
    it('abre a janela de impressão com o relatório (Guardar como PDF)', () => {
        vi.useFakeTimers();
        const write = vi.fn();
        const close = vi.fn();
        const print = vi.fn();
        const fakeWindow = { document: { write, close }, print } as unknown as Window;
        const open = vi.spyOn(window, 'open').mockReturnValue(fakeWindow);

        exportToPDF(services, [client], 'pt', dec2026);

        expect(open).toHaveBeenCalledWith('', '_blank');
        expect(write).toHaveBeenCalledTimes(1);
        const written = String(write.mock.calls[0][0]);
        expect(written).toContain('Relatório Mensal - dezembro 2026');
        // A impressão espera que a janela termine de carregar
        expect(print).not.toHaveBeenCalled();
        vi.advanceTimersByTime(300);
        expect(print).toHaveBeenCalledTimes(1);
        expect(close).toHaveBeenCalledTimes(1);
    });

    it('se o browser bloquear a janela, descarrega o HTML como alternativa', () => {
        vi.useFakeTimers();
        vi.spyOn(window, 'open').mockReturnValue(null);
        const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:html');
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
        const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);

        exportToPDF(services, [client], 'en', dec2026);

        expect(createObjectURL).toHaveBeenCalledTimes(1);
        const blob = createObjectURL.mock.calls[0][0] as Blob;
        expect(blob.type).toContain('text/html');
        vi.advanceTimersByTime(1100);
        expect(revoke).toHaveBeenCalled();
    });
});

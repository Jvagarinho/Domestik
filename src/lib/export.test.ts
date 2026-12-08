import { describe, it, expect } from 'vitest';
import { escapeCsvField, toCsv } from './export';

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

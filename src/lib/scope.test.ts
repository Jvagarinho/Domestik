import { describe, it, expect } from 'vitest';
import { applyScope, clientOwner } from './scope';

const rows = [
    { id: '1', user_id: 'user-a' },
    { id: '2', user_id: 'user-b' },
    { id: '3' }, // registo sem dono explícito
];

describe('applyScope (âmbito de visualização do admin)', () => {
    it('com âmbito nulo devolve a lista intacta (todos os utilizadores)', () => {
        expect(applyScope(rows, null)).toBe(rows);
        expect(applyScope(rows, null)).toHaveLength(3);
    });

    it('com âmbito definido devolve só os registos desse utilizador', () => {
        const scoped = applyScope(rows, 'user-a');
        expect(scoped.map((row) => row.id)).toEqual(['1']);
    });

    it('num âmbito específico, linhas sem user_id ficam de fora', () => {
        const scoped = applyScope(rows, 'user-b');
        expect(scoped.map((row) => row.id)).toEqual(['2']);
        // o registo 3 (sem dono) não pertence a ninguém selecionável
        expect(applyScope(rows, 'user-a').some((row) => row.id === '3')).toBe(false);
    });

    it('não muta a lista original', () => {
        const before = rows.length;
        applyScope(rows, 'user-a');
        expect(rows).toHaveLength(before);
    });

    it('devolve lista vazia quando ninguém tem aquele dono', () => {
        expect(applyScope(rows, 'user-inexistente')).toEqual([]);
    });
});

describe('clientOwner (dono do cliente para os serviços novos)', () => {
    const clients = [
        { id: 'c1', user_id: 'user-a' },
        { id: 'c2' },
        { id: 'c3', user_id: 'user-b' },
    ];

    it('devolve a conta associada ao cliente', () => {
        expect(clientOwner(clients, 'c3')).toBe('user-b');
        expect(clientOwner(clients, 'c1')).toBe('user-a');
    });

    it('devolve undefined quando o cliente não está na lista', () => {
        expect(clientOwner(clients, 'c-inexistente')).toBeUndefined();
    });

    it('devolve undefined para um cliente ainda sem conta associada', () => {
        // Cliente criado manualmente e não associado: o chamador decide
        // (âmbario ou a própria conta)
        expect(clientOwner(clients, 'c2')).toBeUndefined();
    });
});

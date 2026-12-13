import { describe, it, expect } from 'vitest';
import { clientOwner } from './scope';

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
        // (a própria conta)
        expect(clientOwner(clients, 'c2')).toBeUndefined();
    });
});

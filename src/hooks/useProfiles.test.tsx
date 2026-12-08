import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { useProfiles } from './useProfiles';

// Estado partilhado com o mock de ../lib/supabase e ./useAuth
const h = vi.hoisted(() => ({
    auth: { user: { id: 'admin-1' } as { id: string } | null, isAdmin: true },
    selectResult: { data: [] as unknown, error: null as unknown } as {
        data: unknown;
        error: unknown;
    },
    tables: [] as string[],
    orders: [] as unknown[][],
}));

vi.mock('../lib/supabase', () => {
    const chain: Record<string, unknown> = {};
    for (const method of ['select', 'order']) {
        chain[method] = (...args: unknown[]) => {
            if (method === 'order') h.orders.push(args);
            return chain;
        };
    }
    chain.then = (
        onFulfilled: (value: unknown) => unknown,
        onRejected: (reason: unknown) => unknown,
    ) => Promise.resolve(h.selectResult).then(onFulfilled, onRejected);
    return {
        supabase: {
            from: (table: string) => {
                h.tables.push(table);
                return chain;
            },
        },
        isSupabaseConfigured: true,
    };
});

vi.mock('./useAuth', () => ({
    useAuth: () => ({ ...h.auth, loading: false, signOut: vi.fn() }),
}));

const profile = {
    id: 'user-2',
    email: 'viewer@domestik.app',
    is_admin: false,
    created_at: '2026-02-01T10:00:00.000Z',
};

beforeEach(() => {
    h.auth = { user: { id: 'admin-1' }, isAdmin: true };
    h.selectResult = { data: [profile], error: null };
    h.tables.length = 0;
    h.orders.length = 0;
});

describe('useProfiles (contas da instância)', () => {
    it('carrega os perfis por ordem de criação', async () => {
        const { result } = renderHook(() => useProfiles());

        await waitFor(() => expect(result.current.loading).toBe(false));

        expect(h.tables[0]).toBe('domestik_profiles');
        expect(h.orders[0]).toEqual(['created_at', { ascending: true }]);
        expect(result.current.profiles).toHaveLength(1);
        expect(result.current.profiles[0].email).toBe('viewer@domestik.app');
        expect(result.current.error).toBeNull();
    });

    it('quando desativado não faz nenhuma consulta (evita leituras inúteis)', async () => {
        const { result } = renderHook(() => useProfiles({ enabled: false }));

        await waitFor(() => expect(result.current.loading).toBe(false));

        expect(h.tables).toHaveLength(0);
        expect(result.current.profiles).toEqual([]);
    });

    it('um não-admin não consulta a tabela (a policy devolveria só a própria linha)', async () => {
        h.auth = { user: { id: 'user-2' }, isAdmin: false };
        const { result } = renderHook(() => useProfiles());

        await waitFor(() => expect(result.current.loading).toBe(false));

        expect(h.tables).toHaveLength(0);
        expect(result.current.profiles).toEqual([]);
    });

    it('sem sessão não consulta', async () => {
        h.auth = { user: null, isAdmin: false };
        const { result } = renderHook(() => useProfiles());

        await waitFor(() => expect(result.current.loading).toBe(false));

        expect(h.tables).toHaveLength(0);
    });

    it('erro do servidor fica em `error` e a lista vazia', async () => {
        h.selectResult = { data: null, error: { message: 'permission denied' } };
        const { result } = renderHook(() => useProfiles());

        await waitFor(() => expect(result.current.loading).toBe(false));

        expect(result.current.error).toBeTruthy();
        expect(result.current.profiles).toEqual([]);
    });

    it('patch atualiza uma linha em memória (após promover/rebaixar)', async () => {
        const { result } = renderHook(() => useProfiles());
        await waitFor(() => expect(result.current.profiles).toHaveLength(1));

        act(() => result.current.patch('user-2', { is_admin: true }));

        expect(result.current.profiles[0].is_admin).toBe(true);
        expect(result.current.profiles[0].email).toBe('viewer@domestik.app');
    });
});

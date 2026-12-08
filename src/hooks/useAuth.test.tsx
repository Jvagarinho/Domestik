import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { AuthProvider, useAuth } from './useAuth';

// Estado partilhado com o mock de ../lib/supabase (vi.hoisted corre antes dos imports)
const h = vi.hoisted(() => ({
    session: null as unknown,
    profileResult: { data: null, error: null } as { data: unknown; error: unknown },
    profileQueries: [] as Array<{ table: string; cols: string; col: string; val: unknown }>,
}));

vi.mock('../lib/supabase', () => {
    const auth = {
        getSession: async () => ({ data: { session: h.session } }),
        onAuthStateChange: () => ({
            data: { subscription: { unsubscribe: () => undefined } },
        }),
        signOut: async () => undefined,
    };
    const from = (table: string) => ({
        select: (cols: string) => ({
            eq: (col: string, val: unknown) => ({
                single: async () => {
                    h.profileQueries.push({ table, cols, col, val });
                    return h.profileResult;
                },
            }),
        }),
    });
    return { supabase: { auth, from }, isSupabaseConfigured: true };
});

const wrapper = ({ children }: { children: ReactNode }) => (
    <AuthProvider>{children}</AuthProvider>
);

beforeEach(() => {
    h.session = null;
    h.profileResult = { data: null, error: null };
    h.profileQueries.length = 0;
});

describe('useAuth - carregamento do perfil e role', () => {
    it('sem sessão: utilizador nulo, isAdmin falso e loading terminado', async () => {
        const { result } = renderHook(() => useAuth(), { wrapper });

        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(result.current.user).toBeNull();
        expect(result.current.isAdmin).toBe(false);
        // Nem chega a consultar a tabela de perfis
        expect(h.profileQueries).toHaveLength(0);
    });

    it('perfil com is_admin=true torna isAdmin verdadeiro', async () => {
        h.session = { user: { id: 'user-1', email: 'admin@domestik.app' } };
        h.profileResult = { data: { is_admin: true }, error: null };

        const { result } = renderHook(() => useAuth(), { wrapper });

        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(result.current.user?.id).toBe('user-1');
        expect(result.current.isAdmin).toBe(true);

        // Consulta sempre à tabela de perfis, filtrando pelo id do utilizador
        expect(h.profileQueries[0]).toEqual({
            table: 'domestik_profiles',
            cols: 'is_admin',
            col: 'id',
            val: 'user-1',
        });
    });

    it('perfil com is_admin=false mantém o utilizador em modo somente leitura', async () => {
        h.session = { user: { id: 'user-2', email: 'viewer@domestik.app' } };
        h.profileResult = { data: { is_admin: false }, error: null };

        const { result } = renderHook(() => useAuth(), { wrapper });

        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(result.current.isAdmin).toBe(false);
    });

    it('conta sem linha de perfil (criada antes do trigger) é tratada como viewer', async () => {
        h.session = { user: { id: 'user-3' } };
        h.profileResult = { data: null, error: { message: 'PGRST116: no rows' } };

        const { result } = renderHook(() => useAuth(), { wrapper });

        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(result.current.user?.id).toBe('user-3');
        // Segurança por omissão: sem perfil não há privilégios de admin
        expect(result.current.isAdmin).toBe(false);
    });
});

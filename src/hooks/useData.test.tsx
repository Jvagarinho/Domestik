import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import type { ReactNode } from 'react';
import { useServices } from './useData';
import { I18nProvider } from '../i18n';
import type { Service } from '../types';

// ------------------------------------------------------------------
// Supabase falso: cadeia de consultas que regista cada chamada
// ------------------------------------------------------------------
interface MockCall {
    table: string;
    method: string;
    args: unknown[];
}

const { mockCalls, mockResults } = vi.hoisted(() => ({
    mockCalls: [] as MockCall[],
    mockResults: {} as Record<string, { data: unknown; error: unknown }>,
}));

vi.mock('../lib/supabase', () => {
    const CHAIN = ['select', 'insert', 'update', 'delete', 'eq', 'gte', 'lte', 'order'];
    const build = (table: string) => {
        const builder: Record<string, unknown> = {};
        for (const method of CHAIN) {
            builder[method] = (...args: unknown[]) => {
                mockCalls.push({ table, method, args });
                return builder;
            };
        }
        builder.then = (
            onFulfilled: (value: unknown) => unknown,
            onRejected: (reason: unknown) => unknown,
        ) =>
            Promise.resolve(mockResults[table] ?? { data: null, error: null }).then(
                onFulfilled,
                onRejected,
            );
        return builder;
    };
    return { isSupabaseConfigured: true, supabase: { from: build } };
});

vi.mock('./useAuth', () => ({
    useAuth: () => ({
        user: { id: 'user-123' },
        loading: false,
        isAdmin: true,
        signOut: vi.fn(),
    }),
}));

vi.mock('./useToast', () => ({
    useToast: () => ({
        success: vi.fn(),
        error: vi.fn(),
        loading: vi.fn(),
        dismiss: vi.fn(),
        promise: vi.fn(),
    }),
}));

const wrapper = ({ children }: { children: ReactNode }) => (
    <I18nProvider>{children}</I18nProvider>
);

const service: Service = {
    id: 'svc-1',
    date: '2026-12-08',
    client_id: 'client-1',
    time_worked: 4,
    hourly_rate: 25,
    total: 100,
};

const validService = {
    date: '2026-12-08',
    client_id: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
    time_worked: 4,
    hourly_rate: 25,
    total: 100,
};

const callsTo = (method: string, table = 'domestik_services') =>
    mockCalls.filter((c) => c.method === method && c.table === table);

beforeEach(() => {
    mockCalls.length = 0;
    for (const key of Object.keys(mockResults)) delete mockResults[key];
    mockResults['domestik_services'] = { data: [], error: null };
    mockResults['domestik_clients'] = { data: [], error: null };
});

describe('useServices - isolamento de dados', () => {
    it('carrega o período pedido sem filtrar por user_id (o isolamento é da RLS)', async () => {
        const { result } = renderHook(() => useServices(), { wrapper });

        await act(async () => {
            await result.current.fetchServices(undefined, '2026-12-01', '2026-12-31');
        });

        // O frontend já não restringe por user_id: quem decide o que se vê
        // é a policy RLS no banco (o admin vê todos os serviços da instância,
        // cada um vê os seus). Qualquer resto continua a ser filtrado aqui.
        expect(callsTo('eq').some((call) => call.args[0] === 'user_id')).toBe(false);
        expect(callsTo('gte')).toContainEqual({
            table: 'domestik_services',
            method: 'gte',
            args: ['date', '2026-12-01'],
        });
        expect(callsTo('lte')).toContainEqual({
            table: 'domestik_services',
            method: 'lte',
            args: ['date', '2026-12-31'],
        });
        // Ordenação por data descendente
        expect(callsTo('order')[0].args).toEqual(['date', { ascending: false }]);
    });

    it('aplica o filtro de cliente quando é indicado', async () => {
        const { result } = renderHook(() => useServices(), { wrapper });

        await act(async () => {
            await result.current.fetchServices('client-9');
        });

        expect(callsTo('eq')).toContainEqual({
            table: 'domestik_services',
            method: 'eq',
            args: ['client_id', 'client-9'],
        });
    });
});

describe('useServices - mutações', () => {
    it('rejeita serviço inválido sem tocar na base de dados', async () => {
        const { result } = renderHook(() => useServices(), { wrapper });

        let outcome: { success: boolean; error?: string } | undefined;
        await act(async () => {
            outcome = await result.current.addService({
                date: '08/12/2026',
                client_id: 'not-a-uuid',
                time_worked: 0,
                hourly_rate: 0,
                total: 0,
            });
        });

        expect(outcome?.success).toBe(false);
        expect(outcome?.error).toBeTruthy();
        expect(callsTo('insert')).toHaveLength(0);
    });

    it('insere com o user_id do utilizador e refresca os filtros ativos', async () => {
        const { result } = renderHook(() => useServices(), { wrapper });

        await act(async () => {
            await result.current.fetchServices(undefined, '2026-12-01', '2026-12-31');
        });
        const selectsAfterFetch = callsTo('select').length;

        let outcome: { success: boolean; error?: string } | undefined;
        await act(async () => {
            outcome = await result.current.addService(validService);
        });

        expect(outcome?.success).toBe(true);

        const insert = callsTo('insert')[0];
        const payload = insert.args[0] as Array<Record<string, unknown>>;
        expect(payload[0].user_id).toBe('user-123');

        // Refresco silencioso com os MESMOS filtros (sem voltar a carregar o skeleton)
        expect(callsTo('select').length).toBe(selectsAfterFetch + 1);
        expect(callsTo('gte')[callsTo('gte').length - 1].args).toEqual([
            'date',
            '2026-12-01',
        ]);
    });

    it('aceita um ownerId: o admin regista o serviço como sendo do utilizador com o âmbito ativo', async () => {
        const { result } = renderHook(() => useServices(), { wrapper });

        let outcome: { success: boolean; error?: string } | undefined;
        await act(async () => {
            outcome = await result.current.addService(validService, 'user-do-ambio');
        });

        expect(outcome?.success).toBe(true);
        const payload = (callsTo('insert')[0].args[0] as Array<Record<string, unknown>>)[0];
        expect(payload.user_id).toBe('user-do-ambio');
    });

    it('recusa apagar um serviço que não pertence ao utilizador', async () => {
        const { result } = renderHook(() => useServices(), { wrapper });

        let outcome: { success: boolean; error?: string } | undefined;
        await act(async () => {
            outcome = await result.current.deleteService('someone-elses-service');
        });

        expect(outcome?.success).toBe(false);
        expect(callsTo('delete')).toHaveLength(0);
    });

    it('apaga serviços carregados e refresca a lista (a RLS decide o alcance)', async () => {
        mockResults['domestik_services'] = { data: [service], error: null };
        const { result } = renderHook(() => useServices(), { wrapper });

        await act(async () => {
            await result.current.fetchServices();
        });
        expect(result.current.services).toHaveLength(1);

        let outcome: { success: boolean; error?: string } | undefined;
        await act(async () => {
            outcome = await result.current.deleteService(service.id);
        });

        expect(outcome?.success).toBe(true);
        // .delete() não leva argumentos - o filtro é só pelo id (o dono é
        // definido no banco pela policy, não por uma query do cliente)
        expect(callsTo('delete')).toHaveLength(1);
        expect(callsTo('eq')).toContainEqual({
            table: 'domestik_services',
            method: 'eq',
            args: ['id', service.id],
        });
        expect(callsTo('eq').some((call) => call.args[0] === 'user_id')).toBe(false);
        // Refresco após apagar
        expect(callsTo('select').length).toBeGreaterThanOrEqual(2);
    });

    it('recusa editar um serviço alheio', async () => {
        const { result } = renderHook(() => useServices(), { wrapper });

        let outcome: { success: boolean; error?: string } | undefined;
        await act(async () => {
            outcome = await result.current.updateService('foreign-id', { total: 999 });
        });

        expect(outcome?.success).toBe(false);
        expect(callsTo('update')).toHaveLength(0);
    });
});

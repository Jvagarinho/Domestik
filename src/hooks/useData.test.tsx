import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { useServices, useClients, useAppointments } from './useData';
import { I18nProvider, translations } from '../i18n';
import type { Appointment, Client, Service } from '../types';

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
    // Chamadas a funções do banco (supabase.rpc) - mesmo formato thenable
    const rpc = (name: string, params: unknown) => {
        mockCalls.push({ table: 'rpc', method: name, args: [params] });
        return {
            then: (
                onFulfilled: (value: unknown) => unknown,
                onRejected: (reason: unknown) => unknown,
            ) =>
                Promise.resolve(mockResults['rpc'] ?? { data: null, error: null }).then(
                    onFulfilled,
                    onRejected,
                ),
        };
    };
    return { isSupabaseConfigured: true, supabase: { from: build, rpc } };
});

vi.mock('./useAuth', () => {
    // Identidade estável: useClients refaz o fetch quando `user` muda de
    // identidade - um objeto novo por render meteria o efeito em loop
    const user = { id: 'user-123' };
    return {
        useAuth: () => ({ user, loading: false, isAdmin: true, signOut: vi.fn() }),
    };
});

vi.mock('./useToast', () => {
    // Mesmo motivo: showError tem de ser estável para os callbacks do hook
    const toast = {
        success: vi.fn(),
        error: vi.fn(),
        loading: vi.fn(),
        dismiss: vi.fn(),
        promise: vi.fn(),
    };
    return { useToast: () => toast };
});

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
    mockResults['domestik_appointments'] = { data: [], error: null };
    mockResults['rpc'] = { data: null, error: null };
    window.localStorage.setItem('domestik_lang', 'en');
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

describe('useClients - associação de conta (link_client_account)', () => {
    const client: Client = {
        id: 'c1',
        name: 'Maria Silva',
        color: '#10B981',
        user_id: 'user-123',
    };

    const renderClients = async () => {
        mockResults['domestik_clients'] = { data: [client], error: null };
        const rendered = renderHook(() => useClients(), { wrapper });
        await waitFor(() => expect(rendered.result.current.clients).toHaveLength(1));
        return rendered;
    };

    it('chama a função do banco e transfere a propriedade do cliente', async () => {
        const { result } = await renderClients();

        let outcome: { success: boolean; error?: string } | undefined;
        await act(async () => {
            outcome = await result.current.linkClientAccount('c1', 'user-maria');
        });

        expect(outcome?.success).toBe(true);

        const calls = mockCalls.filter((call) => call.method === 'link_client_account');
        expect(calls).toHaveLength(1);
        expect(calls[0].table).toBe('rpc');
        expect(calls[0].args[0]).toEqual({
            p_client_id: 'c1',
            p_account_id: 'user-maria',
        });
        // A lista em memória acompanha a transferência
        expect(result.current.clients[0].user_id).toBe('user-maria');
    });

    it('desassociar devolve a propriedade à conta do próprio utilizador', async () => {
        mockResults['domestik_clients'] = { data: [{ ...client, user_id: 'user-maria' }], error: null };
        const { result } = renderHook(() => useClients(), { wrapper });
        await waitFor(() => expect(result.current.clients).toHaveLength(1));

        let outcome: { success: boolean; error?: string } | undefined;
        await act(async () => {
            outcome = await result.current.linkClientAccount('c1', null);
        });

        expect(outcome?.success).toBe(true);
        const calls = mockCalls.filter((call) => call.method === 'link_client_account');
        expect(calls[0].args[0]).toEqual({ p_client_id: 'c1', p_account_id: null });
        expect(result.current.clients[0].user_id).toBe('user-123');
    });

    it('conta já associada a outro cliente devolve o erro traduzido', async () => {
        mockResults['rpc'] = {
            data: null,
            error: { message: 'account already associated with another client' },
        };
        const { result } = await renderClients();

        let outcome: { success: boolean; error?: string } | undefined;
        await act(async () => {
            outcome = await result.current.linkClientAccount('c1', 'user-joao');
        });

        expect(outcome?.success).toBe(false);
        expect(outcome?.error).toBe(translations.en['link.errorTaken']);
        // Sem atualização local quando o banco recusa
        expect(result.current.clients[0].user_id).toBe('user-123');
    });

    it('qualquer outro erro do banco devolve o erro genérico', async () => {
        mockResults['rpc'] = { data: null, error: { message: 'permission denied' } };
        const { result } = await renderClients();

        let outcome: { success: boolean; error?: string } | undefined;
        await act(async () => {
            outcome = await result.current.linkClientAccount('c1', 'user-maria');
        });

        expect(outcome?.success).toBe(false);
        expect(outcome?.error).toBe(translations.en['link.errorGeneric']);
    });
});

describe('useAppointments - isolamento de dados', () => {
    const appointment: Appointment = {
        id: 'apt-1',
        date: '2026-12-15',
        time: '09:30',
        title: 'Limpeza semanal',
        notes: null,
        status: 'pending',
        client_id: 'client-1',
    };

    const validAppointment = {
        date: '2026-12-15',
        time: '09:30',
        title: 'Limpeza semanal',
        notes: null,
        status: 'pending' as const,
        client_id: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
    };

    const aptCalls = (method: string) => callsTo(method, 'domestik_appointments');

    it('carrega o período pedido sem filtrar por user_id (o isolamento é da RLS)', async () => {
        const { result } = renderHook(() => useAppointments(), { wrapper });

        await act(async () => {
            await result.current.fetchAppointments(undefined, '2026-12-01', '2026-12-31');
        });

        expect(aptCalls('eq').some((call) => call.args[0] === 'user_id')).toBe(false);
        expect(aptCalls('gte')).toContainEqual({
            table: 'domestik_appointments',
            method: 'gte',
            args: ['date', '2026-12-01'],
        });
        expect(aptCalls('lte')).toContainEqual({
            table: 'domestik_appointments',
            method: 'lte',
            args: ['date', '2026-12-31'],
        });
        // Ordem ascendente: os próximos compromissos aparecem primeiro
        const orders = aptCalls('order');
        expect(orders[0].args).toEqual(['date', { ascending: true }]);
        expect(orders[1].args).toEqual(['time', { ascending: true }]);
    });

    it('rejeita compromisso inválido sem tocar na base de dados', async () => {
        const { result } = renderHook(() => useAppointments(), { wrapper });

        let outcome: { success: boolean; error?: string } | undefined;
        await act(async () => {
            outcome = await result.current.addAppointment({
                ...validAppointment,
                date: '15/12/2026',
                title: 'A',
            });
        });

        expect(outcome?.success).toBe(false);
        expect(outcome?.error).toBeTruthy();
        expect(aptCalls('insert')).toHaveLength(0);
    });

    it('insere com o user_id do utilizador e refresca a lista', async () => {
        mockResults['domestik_appointments'] = { data: [appointment], error: null };
        const { result } = renderHook(() => useAppointments(), { wrapper });

        await act(async () => {
            await result.current.fetchAppointments();
        });
        const selectsAfterFetch = aptCalls('select').length;

        let outcome: { success: boolean; error?: string } | undefined;
        await act(async () => {
            outcome = await result.current.addAppointment(validAppointment);
        });

        expect(outcome?.success).toBe(true);
        const payload = aptCalls('insert')[0].args[0] as Array<Record<string, unknown>>;
        expect(payload[0].user_id).toBe('user-123');
        // Refresco silencioso com a mesma consulta
        expect(aptCalls('select').length).toBe(selectsAfterFetch + 1);
    });

    it('aceita um ownerId: o admin agenda como sendo do utilizador com o âmbito ativo', async () => {
        const { result } = renderHook(() => useAppointments(), { wrapper });

        let outcome: { success: boolean; error?: string } | undefined;
        await act(async () => {
            outcome = await result.current.addAppointment(validAppointment, 'user-do-ambio');
        });

        expect(outcome?.success).toBe(true);
        const payload = aptCalls('insert')[0].args[0] as Array<Record<string, unknown>>;
        expect(payload[0].user_id).toBe('user-do-ambio');
    });

    it('recusa editar ou apagar um compromisso que não está carregado', async () => {
        const { result } = renderHook(() => useAppointments(), { wrapper });

        let updateOutcome: { success: boolean; error?: string } | undefined;
        await act(async () => {
            updateOutcome = await result.current.updateAppointment('foreign-id', { status: 'confirmed' });
        });

        let deleteOutcome: { success: boolean; error?: string } | undefined;
        await act(async () => {
            deleteOutcome = await result.current.deleteAppointment('foreign-id');
        });

        expect(updateOutcome?.success).toBe(false);
        expect(deleteOutcome?.success).toBe(false);
        expect(aptCalls('update')).toHaveLength(0);
        expect(aptCalls('delete')).toHaveLength(0);
    });

    it('apaga compromissos carregados e refresca a lista (a RLS decide o alcance)', async () => {
        mockResults['domestik_appointments'] = { data: [appointment], error: null };
        const { result } = renderHook(() => useAppointments(), { wrapper });

        await act(async () => {
            await result.current.fetchAppointments();
        });
        expect(result.current.appointments).toHaveLength(1);

        let outcome: { success: boolean; error?: string } | undefined;
        await act(async () => {
            outcome = await result.current.deleteAppointment(appointment.id);
        });

        expect(outcome?.success).toBe(true);
        expect(aptCalls('delete')).toHaveLength(1);
        expect(aptCalls('eq')).toContainEqual({
            table: 'domestik_appointments',
            method: 'eq',
            args: ['id', appointment.id],
        });
        expect(aptCalls('eq').some((call) => call.args[0] === 'user_id')).toBe(false);
    });
});

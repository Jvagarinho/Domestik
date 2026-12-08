import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase';
import type { Appointment, Client, Service } from '../types';
import { useAuth } from './useAuth';
import { validateAppointment, validateClient, validateService } from '../lib/validation';
import { useToast } from './useToast';
import { useI18n, translateValidation } from '../i18n';

export interface UseClientsReturn {
    clients: Client[];
    loading: boolean;
    error: string | null;
    fetchClients: () => Promise<void>;
    addClient: (name: string, color: string, ownerId?: string) => Promise<{ success: boolean; error?: string }>;
    updateClient: (id: string, updates: Partial<Client>) => Promise<{ success: boolean; error?: string }>;
    archiveClient: (id: string) => Promise<{ success: boolean; error?: string }>;
    linkClientAccount: (clientId: string, accountId: string | null) => Promise<{ success: boolean; error?: string }>;
    isOwner: (clientId: string) => boolean;
}

export function useClients(): UseClientsReturn {
    const [clients, setClients] = useState<Client[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const { user } = useAuth();
    const { error: showError } = useToast();
    const { t } = useI18n();

    // Verificar se o cliente pertence ao utilizador atual
    const isOwner = useCallback(
        (clientId: string): boolean => clients.some(c => c.id === clientId),
        [clients]
    );

    const fetchClients = useCallback(async () => {
        if (!user) {
            setClients([]);
            setLoading(false);
            return;
        }

        setLoading(true);
        setError(null);
        try {
            // Sem filtro por user_id: o isolamento é garantido pela RLS do
            // banco (cada um vê os próprios registos; o admin vê todos).
            const { data, error: fetchError } = await supabase
                .from('domestik_clients')
                .select('*')
                .eq('archived', false)
                .order('name');

            if (fetchError) {
                console.error('Error fetching clients:', fetchError);
                throw new Error('Failed to fetch clients');
            }

            if (data) setClients(data as Client[]);
        } catch (err) {
            const errorMsg = err instanceof Error ? err.message : 'Failed to fetch clients';
            setError(errorMsg);
            showError(errorMsg);
        } finally {
            setLoading(false);
        }
    }, [user, showError]);

    // ownerId: quando o admin está com um utilizador selecionado no seletor
    // de âmbito, o registo passa a ser desse utilizador (não dele).
    const addClient = useCallback(async (name: string, color: string, ownerId?: string): Promise<{ success: boolean; error?: string }> => {
        if (!user) {
            return { success: false, error: 'User not authenticated' };
        }

        // Validate input
        const validation = validateClient({ name, color });
        if (!validation.success) {
            return { success: false, error: validation.errors.map(code => translateValidation(code, t)).join(', ') };
        }

        try {
            const { data, error: insertError } = await supabase
                .from('domestik_clients')
                .insert([{
                    name: validation.data.name,
                    color: validation.data.color,
                    user_id: ownerId ?? user.id
                }])
                .select();

            if (insertError) {
                console.error('Error adding client:', insertError);
                throw new Error('Failed to add client');
            }

            if (data) {
                setClients(prev => [...prev, data[0] as Client].sort((a, b) => a.name.localeCompare(b.name)));
            }
            return { success: true };
        } catch (err) {
            const errorMsg = err instanceof Error ? err.message : 'Failed to add client';
            return { success: false, error: errorMsg };
        }
    }, [user, t]);

    const updateClient = useCallback(async (id: string, updates: Partial<Client>): Promise<{ success: boolean; error?: string }> => {
        if (!user) {
            return { success: false, error: 'User not authenticated' };
        }

        // Verificar se o cliente pertence ao utilizador
        if (!isOwner(id)) {
            console.error('Security: Attempted to update client not owned by user');
            return { success: false, error: 'Client not found or access denied' };
        }

        // Validate if name or color is being updated
        if (updates.name !== undefined || updates.color !== undefined) {
            const clientToValidate = {
                name: updates.name ?? clients.find(c => c.id === id)?.name ?? '',
                color: updates.color ?? clients.find(c => c.id === id)?.color ?? '#10B981'
            };
            const validation = validateClient(clientToValidate);
            if (!validation.success) {
                return { success: false, error: validation.errors.map(code => translateValidation(code, t)).join(', ') };
            }
        }

        try {
            // Sem filtro por user_id: a RLS do banco decide quem pode escrever
            // (só admins, em qualquer registo - o client-side isOwner já acima
            // restringe aos registos carregados).
            const { data, error: updateError } = await supabase
                .from('domestik_clients')
                .update(updates)
                .eq('id', id)
                .select('*');

            if (updateError) {
                console.error('Error updating client:', updateError);
                throw new Error('Failed to update client');
            }

            if (data && data.length > 0) {
                setClients(prev => prev.map(c => c.id === id ? data[0] as Client : c).sort((a, b) => a.name.localeCompare(b.name)));
                return { success: true };
            } else {
                return { success: false, error: 'Client not found or access denied' };
            }
        } catch (err) {
            const errorMsg = err instanceof Error ? err.message : 'Failed to update client';
            return { success: false, error: errorMsg };
        }
    }, [user, isOwner, clients, t]);

    const archiveClient = useCallback(async (id: string): Promise<{ success: boolean; error?: string }> => {
        if (!user) {
            return { success: false, error: 'User not authenticated' };
        }

        // Verificar se o cliente pertence ao utilizador
        if (!isOwner(id)) {
            console.error('Security: Attempted to archive client not owned by user');
            return { success: false, error: 'Client not found or access denied' };
        }

        try {
            const { error: archiveError } = await supabase
                .from('domestik_clients')
                .update({ archived: true })
                .eq('id', id); // Sem filtro por user_id: a RLS do banco decide

            if (archiveError) {
                console.error('Error archiving client:', archiveError);
                throw new Error('Failed to archive client');
            }

            setClients(prev => prev.filter(c => c.id !== id));
            return { success: true };
        } catch (err) {
            const errorMsg = err instanceof Error ? err.message : 'Failed to archive client';
            return { success: false, error: errorMsg };
        }
    }, [user, isOwner]);

    // Associa o cliente a uma conta registada (ou desassocia com null).
    // A função link_client_account() do banco faz a transferência do cliente
    // e dos serviços de forma atómica; aqui só devolve o resultado e
    // sincroniza a lista em memória.
    const linkClientAccount = useCallback(async (clientId: string, accountId: string | null): Promise<{ success: boolean; error?: string }> => {
        if (!user) {
            return { success: false, error: 'User not authenticated' };
        }

        try {
            const { error: rpcError } = await supabase.rpc('link_client_account', {
                p_client_id: clientId,
                p_account_id: accountId,
            });

            if (rpcError) {
                const message = rpcError.message ?? '';
                if (message.includes('already associated')) {
                    return { success: false, error: t('link.errorTaken') };
                }
                console.error('Error linking account:', rpcError);
                return { success: false, error: t('link.errorGeneric') };
            }

            // A propriedade passa à conta escolhida (ou de volta a esta
            // conta, no caso de desassociar)
            const newOwner = accountId ?? user.id;
            setClients((prev) =>
                prev.map((client) =>
                    client.id === clientId ? { ...client, user_id: newOwner } : client,
                ),
            );
            return { success: true };
        } catch (err) {
            console.error('Error linking account:', err);
            return { success: false, error: t('link.errorGeneric') };
        }
    }, [user, t]);

    useEffect(() => {
        if (user) {
            fetchClients();
        } else {
            setClients([]);
            setLoading(false);
        }
    }, [user, fetchClients]);

    return { clients, loading, error, fetchClients, addClient, updateClient, archiveClient, linkClientAccount, isOwner };
}

export interface ServiceQuery {
    clientId?: string;
    startDate?: string;
    endDate?: string;
}

export interface UseServicesReturn {
    services: Service[];
    loading: boolean;
    error: string | null;
    fetchServices: (clientId?: string, startDate?: string, endDate?: string) => Promise<void>;
    refreshServices: () => Promise<void>;
    addService: (service: Omit<Service, 'id' | 'created_at'>, ownerId?: string) => Promise<{ success: boolean; error?: string }>;
    updateService: (id: string, updates: Partial<Service>) => Promise<{ success: boolean; error?: string }>;
    deleteService: (id: string) => Promise<{ success: boolean; error?: string }>;
    isOwner: (serviceId: string) => boolean;
}

export function useServices(): UseServicesReturn {
    const [services, setServices] = useState<Service[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const { user } = useAuth();
    const { error: showError } = useToast();
    const { t } = useI18n();

    // Últimos filtros aplicados - permite às mutações refrescar exatamente
    // a mesma consulta (mesmo período/página) sem o componente pai o repetir
    const lastQuery = useRef<ServiceQuery | null>(null);

    // Verificar se o serviço pertence ao utilizador atual
    const isOwner = useCallback(
        (serviceId: string): boolean => services.some(s => s.id === serviceId),
        [services]
    );

    const load = useCallback(async (query: ServiceQuery, silent = false) => {
        if (!user) {
            setServices([]);
            setLoading(false);
            return;
        }

        lastQuery.current = query;
        if (!silent) {
            setLoading(true);
            setError(null);
        }
        try {
            let q = supabase
                .from('domestik_services')
                .select('*, client:domestik_clients(*)')
                // Sem filtro por user_id: o isolamento é da RLS (o admin vê
                // todos os serviços da instância, cada um vê os seus)
                .order('date', { ascending: false });

            if (query.clientId) q = q.eq('client_id', query.clientId);
            if (query.startDate) q = q.gte('date', query.startDate);
            if (query.endDate) q = q.lte('date', query.endDate);

            const { data, error: fetchError } = await q;

            if (fetchError) {
                console.error('Error fetching services:', fetchError);
                throw new Error('Failed to fetch services');
            }

            if (data) setServices(data as Service[]);
        } catch (err) {
            const errorMsg = err instanceof Error ? err.message : 'Failed to fetch services';
            setError(errorMsg);
            showError(errorMsg);
        } finally {
            if (!silent) setLoading(false);
        }
    }, [user, showError]);

    const fetchServices = useCallback(
        (clientId?: string, startDate?: string, endDate?: string) =>
            load({ clientId, startDate, endDate }),
        [load]
    );

    // Repete a última consulta feita (silenciosamente) - usado após criar/editar/apagar
    const refreshServices = useCallback(() => {
        return lastQuery.current ? load(lastQuery.current, true) : Promise.resolve();
    }, [load]);

    // ownerId: com um utilizador selecionado no seletor de âmbito, o admin
    // regista o serviço como sendo desse utilizador (RLS permite: INSERT é
    // admin-only sem restrição de dono).
    const addService = useCallback(async (service: Omit<Service, 'id' | 'created_at'>, ownerId?: string): Promise<{ success: boolean; error?: string }> => {
        if (!user) {
            return { success: false, error: 'User not authenticated' };
        }

        // Validate input
        const validation = validateService(service);
        if (!validation.success) {
            return { success: false, error: validation.errors.map(code => translateValidation(code, t)).join(', ') };
        }

        try {
            const { error: insertError } = await supabase
                .from('domestik_services')
                .insert([{
                    ...validation.data,
                    user_id: ownerId ?? user.id
                }]);

            if (insertError) {
                console.error('Error adding service:', insertError);
                throw new Error('Failed to add service');
            }

            // Atualiza a lista com os filtros atualmente ativos
            await refreshServices();
            return { success: true };
        } catch (err) {
            const errorMsg = err instanceof Error ? err.message : 'Failed to add service';
            return { success: false, error: errorMsg };
        }
    }, [user, refreshServices, t]);

    const updateService = useCallback(async (id: string, updates: Partial<Service>): Promise<{ success: boolean; error?: string }> => {
        if (!user) {
            return { success: false, error: 'User not authenticated' };
        }

        // Verificar se o serviço pertence ao utilizador
        if (!isOwner(id)) {
            console.error('Security: Attempted to update service not owned by user');
            return { success: false, error: 'Service not found or access denied' };
        }

        // Validate if we're updating service data
        if (updates.date || updates.client_id || updates.time_worked !== undefined || updates.hourly_rate !== undefined || updates.total !== undefined) {
            const serviceToValidate = {
                date: updates.date ?? services.find(s => s.id === id)?.date ?? new Date().toISOString().split('T')[0],
                client_id: updates.client_id ?? services.find(s => s.id === id)?.client_id ?? '',
                time_worked: updates.time_worked ?? services.find(s => s.id === id)?.time_worked ?? 0,
                hourly_rate: updates.hourly_rate ?? services.find(s => s.id === id)?.hourly_rate ?? 0,
                total: updates.total ?? services.find(s => s.id === id)?.total ?? 0
            };
            const validation = validateService(serviceToValidate);
            if (!validation.success) {
                return { success: false, error: validation.errors.map(code => translateValidation(code, t)).join(', ') };
            }
        }

        try {
            const { error: updateError } = await supabase
                .from('domestik_services')
                .update(updates)
                .eq('id', id); // Sem filtro por user_id: a RLS do banco decide

            if (updateError) {
                console.error('Error updating service:', updateError);
                throw new Error('Failed to update service');
            }

            await refreshServices();
            return { success: true };
        } catch (err) {
            const errorMsg = err instanceof Error ? err.message : 'Failed to update service';
            return { success: false, error: errorMsg };
        }
    }, [user, isOwner, services, refreshServices, t]);

    const deleteService = useCallback(async (id: string): Promise<{ success: boolean; error?: string }> => {
        if (!user) {
            return { success: false, error: 'User not authenticated' };
        }

        // Verificar se o serviço pertence ao utilizador
        if (!isOwner(id)) {
            console.error('Security: Attempted to delete service not owned by user');
            return { success: false, error: 'Service not found or access denied' };
        }

        try {
            const { error: deleteError } = await supabase
                .from('domestik_services')
                .delete()
                .eq('id', id); // Sem filtro por user_id: a RLS do banco decide

            if (deleteError) {
                console.error('Error deleting service:', deleteError);
                throw new Error('Failed to delete service');
            }

            await refreshServices();
            return { success: true };
        } catch (err) {
            const errorMsg = err instanceof Error ? err.message : 'Failed to delete service';
            return { success: false, error: errorMsg };
        }
    }, [user, isOwner, refreshServices]);

    useEffect(() => {
        if (!user) {
            setServices([]);
            setLoading(false);
            lastQuery.current = null;
        }
        // O carregamento inicial e por período é controlado pelo App.tsx
    }, [user]);

    return { services, loading, error, fetchServices, refreshServices, addService, updateService, deleteService, isOwner };
}

export interface AppointmentQuery {
    clientId?: string;
    startDate?: string;
    endDate?: string;
}

export interface UseAppointmentsReturn {
    appointments: Appointment[];
    loading: boolean;
    error: string | null;
    fetchAppointments: (clientId?: string, startDate?: string, endDate?: string) => Promise<void>;
    refreshAppointments: () => Promise<void>;
    addAppointment: (appointment: Omit<Appointment, 'id' | 'created_at'>, ownerId?: string) => Promise<{ success: boolean; error?: string }>;
    updateAppointment: (id: string, updates: Partial<Appointment>) => Promise<{ success: boolean; error?: string }>;
    deleteAppointment: (id: string) => Promise<{ success: boolean; error?: string }>;
    isOwner: (appointmentId: string) => boolean;
}

export function useAppointments(): UseAppointmentsReturn {
    const [appointments, setAppointments] = useState<Appointment[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const { user } = useAuth();
    const { error: showError } = useToast();
    const { t } = useI18n();

    // Últimos filtros aplicados - permite refrescar exatamente a mesma consulta
    const lastQuery = useRef<AppointmentQuery | null>(null);

    const isOwner = useCallback(
        (appointmentId: string): boolean => appointments.some(a => a.id === appointmentId),
        [appointments]
    );

    const load = useCallback(async (query: AppointmentQuery, silent = false) => {
        if (!user) {
            setAppointments([]);
            setLoading(false);
            return;
        }

        lastQuery.current = query;
        if (!silent) {
            setLoading(true);
            setError(null);
        }
        try {
            let q = supabase
                .from('domestik_appointments')
                .select('*, client:domestik_clients(*)')
                // Sem filtro por user_id: o isolamento é da RLS (o admin vê
                // todos os compromissos, cada conta vê só os seus). Ordem
                // ascendente - os próximos compromissos aparecem primeiro.
                .order('date', { ascending: true })
                .order('time', { ascending: true });

            if (query.clientId) q = q.eq('client_id', query.clientId);
            if (query.startDate) q = q.gte('date', query.startDate);
            if (query.endDate) q = q.lte('date', query.endDate);

            const { data, error: fetchError } = await q;

            if (fetchError) {
                console.error('Error fetching appointments:', fetchError);
                throw new Error('Failed to fetch appointments');
            }

            if (data) setAppointments(data as Appointment[]);
        } catch (err) {
            const errorMsg = err instanceof Error ? err.message : 'Failed to fetch appointments';
            setError(errorMsg);
            showError(errorMsg);
        } finally {
            if (!silent) setLoading(false);
        }
    }, [user, showError]);

    const fetchAppointments = useCallback(
        (clientId?: string, startDate?: string, endDate?: string) =>
            load({ clientId, startDate, endDate }),
        [load]
    );

    // Repete a última consulta (silenciosamente) - usado após criar/editar/apagar
    const refreshAppointments = useCallback(() => {
        return lastQuery.current ? load(lastQuery.current, true) : Promise.resolve();
    }, [load]);

    // ownerId: o admin regista o compromisso como sendo da conta dona do
    // cliente escolhido (assim o cliente associado vê o compromisso como seu).
    const addAppointment = useCallback(async (appointment: Omit<Appointment, 'id' | 'created_at'>, ownerId?: string): Promise<{ success: boolean; error?: string }> => {
        if (!user) {
            return { success: false, error: 'User not authenticated' };
        }

        const validation = validateAppointment(appointment);
        if (!validation.success) {
            return { success: false, error: validation.errors.map(code => translateValidation(code, t)).join(', ') };
        }

        try {
            const { error: insertError } = await supabase
                .from('domestik_appointments')
                .insert([{
                    ...validation.data,
                    user_id: ownerId ?? user.id
                }]);

            if (insertError) {
                console.error('Error adding appointment:', insertError);
                throw new Error('Failed to add appointment');
            }

            await refreshAppointments();
            return { success: true };
        } catch (err) {
            const errorMsg = err instanceof Error ? err.message : 'Failed to add appointment';
            return { success: false, error: errorMsg };
        }
    }, [user, refreshAppointments, t]);

    const updateAppointment = useCallback(async (id: string, updates: Partial<Appointment>): Promise<{ success: boolean; error?: string }> => {
        if (!user) {
            return { success: false, error: 'User not authenticated' };
        }

        if (!isOwner(id)) {
            console.error('Security: Attempted to update appointment not owned by user');
            return { success: false, error: 'Appointment not found or access denied' };
        }

        const current = appointments.find(a => a.id === id);
        const validation = validateAppointment({
            date: updates.date ?? current?.date ?? '',
            time: updates.time !== undefined ? updates.time : (current?.time ?? null),
            title: updates.title ?? current?.title ?? '',
            notes: updates.notes !== undefined ? updates.notes : (current?.notes ?? null),
            status: updates.status ?? current?.status ?? 'pending',
            client_id: updates.client_id ?? current?.client_id ?? '',
        });
        if (!validation.success) {
            return { success: false, error: validation.errors.map(code => translateValidation(code, t)).join(', ') };
        }

        try {
            const { error: updateError } = await supabase
                .from('domestik_appointments')
                .update(updates)
                .eq('id', id); // Sem filtro por user_id: a RLS do banco decide

            if (updateError) {
                console.error('Error updating appointment:', updateError);
                throw new Error('Failed to update appointment');
            }

            await refreshAppointments();
            return { success: true };
        } catch (err) {
            const errorMsg = err instanceof Error ? err.message : 'Failed to update appointment';
            return { success: false, error: errorMsg };
        }
    }, [user, isOwner, appointments, refreshAppointments, t]);

    const deleteAppointment = useCallback(async (id: string): Promise<{ success: boolean; error?: string }> => {
        if (!user) {
            return { success: false, error: 'User not authenticated' };
        }

        if (!isOwner(id)) {
            console.error('Security: Attempted to delete appointment not owned by user');
            return { success: false, error: 'Appointment not found or access denied' };
        }

        try {
            const { error: deleteError } = await supabase
                .from('domestik_appointments')
                .delete()
                .eq('id', id); // Sem filtro por user_id: a RLS do banco decide

            if (deleteError) {
                console.error('Error deleting appointment:', deleteError);
                throw new Error('Failed to delete appointment');
            }

            await refreshAppointments();
            return { success: true };
        } catch (err) {
            const errorMsg = err instanceof Error ? err.message : 'Failed to delete appointment';
            return { success: false, error: errorMsg };
        }
    }, [user, isOwner, refreshAppointments]);

    useEffect(() => {
        if (!user) {
            setAppointments([]);
            setLoading(false);
            lastQuery.current = null;
        }
        // O carregamento inicial e por período é controlado pelo App.tsx
    }, [user]);

    return { appointments, loading, error, fetchAppointments, refreshAppointments, addAppointment, updateAppointment, deleteAppointment, isOwner };
}

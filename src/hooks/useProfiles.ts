import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './useAuth';

export interface ProfileRow {
    id: string;
    email: string | null;
    is_admin: boolean;
    created_at: string;
}

interface UseProfilesOptions {
    /** Só carrega quando é preciso (admin, fora do modo demo) */
    enabled?: boolean;
}

export interface UseProfilesReturn {
    profiles: ProfileRow[];
    loading: boolean;
    error: string | null;
    reload: () => Promise<void>;
    /** Atualização otimista de uma linha (após promover/rebaixar) */
    patch: (id: string, changes: Partial<ProfileRow>) => void;
}

/**
 * Contas da instância (tabela domestik_profiles).
 *
 * A leitura de TODOS os perfis depende da policy "Admins can view all
 * profiles" - um cliente só receberia a própria linha, por isso o hook
 * só consulta quando `enabled` (o painel Users e o seletor de âmbito
 * são exclusivos de admins).
 */
export function useProfiles({ enabled = true }: UseProfilesOptions = {}): UseProfilesReturn {
    const { user, isAdmin } = useAuth();
    const [profiles, setProfiles] = useState<ProfileRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Dependências primitivas: o objeto `user` pode ter identidade nova em
    // cada render (ex.: useAuth a devolver um objeto literal) e recriaria o
    // callback em loop, refazendo a consulta sem parar.
    const userId = user?.id ?? null;

    const reload = useCallback(async () => {
        if (!enabled || !userId || !isAdmin) {
            setProfiles([]);
            setLoading(false);
            return;
        }

        setLoading(true);
        setError(null);
        try {
            const { data, error: fetchError } = await supabase
                .from('domestik_profiles')
                .select('id, email, is_admin, created_at')
                .order('created_at', { ascending: true });

            if (fetchError) throw new Error('Failed to load accounts');
            setProfiles((data as ProfileRow[]) ?? []);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to load accounts');
        } finally {
            setLoading(false);
        }
    }, [enabled, userId, isAdmin]);

    useEffect(() => {
        void reload();
    }, [reload]);

    const patch = useCallback((id: string, changes: Partial<ProfileRow>) => {
        setProfiles((prev) =>
            prev.map((profile) => (profile.id === id ? { ...profile, ...changes } : profile)),
        );
    }, []);

    return { profiles, loading, error, reload, patch };
}

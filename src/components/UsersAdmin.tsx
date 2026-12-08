import { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw, Shield, ShieldCheck, UserCog } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../hooks/useAuth';
import { useI18n } from '../i18n';
import { useToast } from '../hooks/useToast';
import { useConfirmModal } from './ConfirmModal';

interface ProfileRow {
    id: string;
    email: string | null;
    is_admin: boolean;
    created_at: string;
}

/**
 * Painel de gestão de contas (visível apenas a admins).
 * Promover/rebaixar é confirmado e protegido no backend pela policy
 * "Admins can update other profiles" (não se pode alterar a própria conta).
 */
export function UsersAdmin() {
    const { user } = useAuth();
    const { t } = useI18n();
    const { success, error: showError } = useToast();
    const { confirm, ConfirmModal } = useConfirmModal();
    const [profiles, setProfiles] = useState<ProfileRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [busyId, setBusyId] = useState<string | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        const { data, error } = await supabase
            .from('domestik_profiles')
            .select('id, email, is_admin, created_at')
            .order('created_at', { ascending: true });

        if (error) {
            showError(t('users.loadError'));
        } else {
            setProfiles((data as ProfileRow[]) ?? []);
        }
        setLoading(false);
    }, [t, showError]);

    useEffect(() => {
        void load();
    }, [load]);

    const toggleAdmin = async (profile: ProfileRow) => {
        const next = !profile.is_admin;

        if (!next) {
            const confirmed = await confirm({
                title: t('users.confirmDemoteTitle'),
                message: t('users.confirmDemoteBody'),
                variant: 'warning',
                confirmText: t('users.confirmDemote'),
            });
            if (!confirmed) return;
        }

        setBusyId(profile.id);
        try {
            // .select() devolve as linhas afetadas: se vier vazia, a policy
            // do banco bloqueou a alteração (nenhuma linha correspondeu).
            const { data, error } = await supabase
                .from('domestik_profiles')
                .update({ is_admin: next })
                .eq('id', profile.id)
                .select('id, is_admin');

            if (error || !data || data.length === 0) {
                showError(t('users.updateError'));
                return;
            }

            setProfiles((prev) =>
                prev.map((p) => (p.id === profile.id ? { ...p, is_admin: next } : p))
            );
            success(t('users.updated'));
        } finally {
            setBusyId(null);
        }
    };

    return (
        <div className="card" style={{ marginBottom: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <div>
                    <h2 style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <UserCog size={20} color="var(--primary-indigo)" />
                        {t('users.title')}
                    </h2>
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{t('users.subtitle')}</p>
                </div>
                <button
                    onClick={() => void load()}
                    disabled={loading}
                    style={{
                        padding: '8px 12px',
                        borderRadius: '999px',
                        border: '1px solid #E5E7EB',
                        background: 'var(--white)',
                        cursor: 'pointer',
                        fontSize: '0.85rem',
                        fontWeight: 500,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                    }}
                    aria-label="Refresh"
                >
                    <RefreshCw size={14} className={loading ? 'animate-spin' : undefined} />
                </button>
            </div>

            {loading ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '24px 0' }}>
                    <Loader2 className="animate-spin" size={24} color="var(--text-muted)" />
                </div>
            ) : profiles.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                    {t('users.empty')}
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {profiles.map((profile) => {
                        const isSelf = profile.id === user?.id;
                        const busy = busyId === profile.id;
                        return (
                            <div
                                key={profile.id}
                                style={{
                                    padding: '12px 14px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '12px',
                                    border: '1px solid #E5E7EB',
                                    borderRadius: '12px',
                                    background: 'var(--white)',
                                }}
                            >
                                <div
                                    style={{
                                        width: '36px',
                                        height: '36px',
                                        borderRadius: '999px',
                                        background: profile.is_admin ? '#ECFDF5' : '#F3F4F6',
                                        color: profile.is_admin ? '#059669' : '#6B7280',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        flexShrink: 0,
                                    }}
                                >
                                    {profile.is_admin ? <ShieldCheck size={18} /> : <Shield size={18} />}
                                </div>

                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                        <span style={{ fontWeight: 600, fontSize: '0.95rem', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                            {profile.email || profile.id.slice(0, 8)}
                                        </span>
                                        <span
                                            style={{
                                                padding: '2px 8px',
                                                borderRadius: '999px',
                                                fontSize: '0.7rem',
                                                fontWeight: 700,
                                                background: profile.is_admin ? '#ECFDF5' : '#F3F4F6',
                                                color: profile.is_admin ? '#065F46' : '#4B5563',
                                                border: `1px solid ${profile.is_admin ? '#A7F3D0' : '#E5E7EB'}`,
                                            }}
                                        >
                                            {profile.is_admin ? t('users.admin') : t('users.viewer')}
                                        </span>
                                        {isSelf && (
                                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                                                ({t('users.you')})
                                            </span>
                                        )}
                                    </div>
                                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                                        {new Date(profile.created_at).toLocaleDateString()}
                                    </div>
                                </div>

                                {/* A própria conta nunca é editável aqui: a policy do
                                    banco também a bloqueia (evita auto-promoção e
                                    o último admin remover-se a si mesmo) */}
                                <button
                                    onClick={() => void toggleAdmin(profile)}
                                    disabled={isSelf || busy}
                                    style={{
                                        padding: '8px 14px',
                                        borderRadius: '999px',
                                        border: 'none',
                                        background: profile.is_admin ? '#FEF2F2' : 'var(--primary-emerald)',
                                        color: profile.is_admin ? '#B91C1C' : 'white',
                                        cursor: isSelf || busy ? 'not-allowed' : 'pointer',
                                        opacity: isSelf ? 0.5 : 1,
                                        fontSize: '0.85rem',
                                        fontWeight: 600,
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        minWidth: '44px',
                                        justifyContent: 'center',
                                    }}
                                >
                                    {busy && <Loader2 size={14} className="animate-spin" />}
                                    {profile.is_admin ? t('users.demote') : t('users.promote')}
                                </button>
                            </div>
                        );
                    })}
                </div>
            )}

            <ConfirmModal />
        </div>
    );
}

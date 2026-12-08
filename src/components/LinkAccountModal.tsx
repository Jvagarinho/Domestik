import { useState } from 'react';
import { Link2, Loader2, Unlink } from 'lucide-react';
import type { Client } from '../types';
import type { ProfileRow } from '../hooks/useProfiles';
import { useI18n } from '../i18n';
import { Modal } from './Modal';

interface LinkAccountModalProps {
    isOpen: boolean;
    onClose: () => void;
    /** Cliente escolhido na lista (null enquanto nenhum foi escolhido) */
    client: Client | null;
    profiles: ProfileRow[];
    /** Lista completa de clientes - serve para esconder contas já usadas */
    clients: Client[];
    currentUserId: string;
    onLink: (clientId: string, accountId: string | null) => Promise<{ success: boolean; error?: string }>;
}

/**
 * Associa um cliente criado manualmente a uma conta registada na app.
 *
 * "Associar" transfere a propriedade do cliente (e dos serviços dele) para a
 * conta escolhida - função atómica no banco (link_client_account). Uma conta
 * só pode estar associada a um cliente; a própria conta do admin fica de fora
 * do seletor. O modal fica aberto se a operação falhar (o erro é mostrado
 * pelo chamador, como um toast) e fecha em caso de sucesso.
 */
export function LinkAccountModal({ isOpen, onClose, client, profiles, clients, currentUserId, onLink }: LinkAccountModalProps) {
    const { t } = useI18n();
    const [selected, setSelected] = useState('');
    const [busy, setBusy] = useState(false);

    if (!isOpen || !client) return null;

    // Contas registadas ainda sem cliente associado: exclui a própria conta
    // e qualquer conta que já seja dona de outro cliente da lista
    const available = profiles.filter(
        (profile) =>
            profile.id !== currentUserId &&
            profile.id !== client.user_id &&
            !clients.some((row) => row.user_id === profile.id),
    );

    // Uma conta é "associada" quando o cliente pertence a outra conta
    const linkedId = client.user_id && client.user_id !== currentUserId ? client.user_id : null;
    const linkedLabel = linkedId
        ? profiles.find((profile) => profile.id === linkedId)?.email || linkedId.slice(0, 8)
        : null;

    const run = async (accountId: string | null) => {
        setBusy(true);
        try {
            await onLink(client.id, accountId);
        } finally {
            setBusy(false);
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={t('link.title')}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div>
                    <p style={{ fontWeight: 600, marginBottom: '6px' }}>{client.name}</p>
                    <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                        {t('link.description')}
                    </p>
                </div>

                {linkedId ? (
                    <div
                        style={{
                            padding: '12px 14px',
                            background: '#F0F9FF',
                            border: '1px solid #BAE6FD',
                            borderRadius: '12px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '12px',
                        }}
                    >
                        <div style={{ minWidth: 0 }}>
                            <p style={{ fontSize: '0.8rem', color: '#075985', margin: 0 }}>
                                {t('link.current')}
                            </p>
                            <p
                                style={{
                                    fontWeight: 600,
                                    color: '#0369A1',
                                    margin: '2px 0 0',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                }}
                            >
                                {linkedLabel}
                            </p>
                        </div>
                        <button
                            onClick={() => void run(null)}
                            disabled={busy}
                            style={{
                                padding: '8px 14px',
                                borderRadius: '999px',
                                border: '1px solid #FCA5A5',
                                background: '#FEF2F2',
                                color: '#B91C1C',
                                cursor: busy ? 'not-allowed' : 'pointer',
                                fontSize: '0.85rem',
                                fontWeight: 600,
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                flexShrink: 0,
                            }}
                        >
                            {busy && <Loader2 size={14} className="animate-spin" />}
                            <Unlink size={14} />
                            {t('link.unlink')}
                        </button>
                    </div>
                ) : available.length === 0 ? (
                    <p
                        style={{
                            padding: '12px 14px',
                            background: '#F9FAFB',
                            border: '1px solid #E5E7EB',
                            borderRadius: '12px',
                            fontSize: '0.9rem',
                            color: 'var(--text-muted)',
                            margin: 0,
                        }}
                    >
                        {t('link.noAccounts')}
                    </p>
                ) : (
                    <>
                        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0 }}>
                            {t('link.notAssociated')}
                        </p>
                        <select
                            value={selected}
                            onChange={(event) => setSelected(event.target.value)}
                            style={{
                                width: '100%',
                                padding: '12px 14px',
                                borderRadius: '12px',
                                border: '1px solid #E5E7EB',
                                background: 'var(--white)',
                                color: 'var(--text-main)',
                                fontSize: '0.95rem',
                                cursor: 'pointer',
                            }}
                        >
                            <option value="">{t('link.selectPlaceholder')}</option>
                            {available.map((profile) => (
                                <option key={profile.id} value={profile.id}>
                                    {profile.email || profile.id.slice(0, 8)}
                                </option>
                            ))}
                        </select>
                        <button
                            onClick={() => void run(selected)}
                            disabled={busy || !selected}
                            className="btn-primary"
                            style={{
                                background: 'var(--primary-emerald)',
                                color: 'white',
                                width: '100%',
                                padding: '14px',
                                fontSize: '1rem',
                                fontWeight: 600,
                                borderRadius: '12px',
                                border: 'none',
                                cursor: busy || !selected ? 'not-allowed' : 'pointer',
                                opacity: busy || !selected ? 0.6 : 1,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '8px',
                            }}
                        >
                            {busy && <Loader2 size={18} className="animate-spin" />}
                            {!busy && <Link2 size={18} />}
                            {t('link.button')}
                        </button>
                    </>
                )}
            </div>
        </Modal>
    );
}

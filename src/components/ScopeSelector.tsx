import type { ProfileRow } from '../hooks/useProfiles';
import { useI18n } from '../i18n';

interface ScopeSelectorProps {
    profiles: ProfileRow[];
    /** null = todos os utilizadores */
    value: string | null;
    onChange: (userId: string | null) => void;
}

/**
 * Seletor de âmbito de visualização - apenas para admins (o componente pai
 * decide quando mostrar). "Todos" mostra a faturação de toda a instância;
 * escolher um utilizador afunila dashboard, clientes e histórico para os
 * registos dessa conta.
 */
export function ScopeSelector({ profiles, value, onChange }: ScopeSelectorProps) {
    const { t } = useI18n();

    return (
        <label
            style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '0.85rem',
                fontWeight: 600,
                color: 'var(--text-muted)',
            }}
        >
            {t('scope.label')}
            <select
                value={value ?? ''}
                onChange={(event) => onChange(event.target.value === '' ? null : event.target.value)}
                style={{
                    padding: '8px 12px',
                    borderRadius: '999px',
                    border: '1px solid #E5E7EB',
                    background: 'var(--white)',
                    color: 'var(--text-main)',
                    fontSize: '0.85rem',
                    fontWeight: 500,
                    cursor: 'pointer',
                    maxWidth: '240px',
                }}
            >
                <option value="">{t('scope.all')}</option>
                {profiles.map((profile) => (
                    <option key={profile.id} value={profile.id}>
                        {profile.email || profile.id.slice(0, 8)}
                    </option>
                ))}
            </select>
        </label>
    );
}

import { useState } from 'react';
import type { Appointment, AppointmentStatus, Client } from '../types';
import { APPOINTMENT_STATUSES } from '../lib/validation';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { CalendarClock, Edit2, Plus, Trash2 } from 'lucide-react';
import { useI18n } from '../i18n';
import { useToast } from '../hooks/useToast';
import { useConfirmModal } from './ConfirmModal';

interface AppointmentsProps {
    appointments: Appointment[];
    clients: Client[];
    /** Ausente em modo demo / para contas sem cliente próprio - esconde a escrita */
    onAdd?: () => void;
    onEdit?: (appointment: Appointment) => void;
    onDelete?: (appointment: Appointment) => Promise<{ success: boolean; error?: string }>;
    /** Só o admin muda o estado (confirmar/cancelar) */
    onStatusChange?: (appointment: Appointment, status: AppointmentStatus) => Promise<{ success: boolean; error?: string }>;
}

/** Cores do "chip" de estado */
const statusStyles: Record<AppointmentStatus, { background: string; color: string }> = {
    pending: { background: '#FEF3C7', color: '#92400E' },
    confirmed: { background: '#D1FAE5', color: '#065F46' },
    cancelled: { background: '#FEE2E2', color: '#991B1B' },
};

export function Appointments({ appointments, clients, onAdd, onEdit, onDelete, onStatusChange }: AppointmentsProps) {
    const [filterClient, setFilterClient] = useState('');
    const [filterStatus, setFilterStatus] = useState<'' | AppointmentStatus>('');
    const { t, language } = useI18n();
    const { success, error } = useToast();
    const { confirm, ConfirmModal } = useConfirmModal();

    // Filtragem + ordem cronológica (os próximos compromissos primeiro)
    const filtered = appointments
        .filter(a => !filterClient || a.client_id === filterClient)
        .filter(a => !filterStatus || a.status === filterStatus)
        .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? ''));

    // Agrupamento por dia (cabeçalho localizado)
    const groups: { key: string; items: Appointment[] }[] = [];
    filtered.forEach(a => {
        const last = groups[groups.length - 1];
        if (last && last.key === a.date) {
            last.items.push(a);
        } else {
            groups.push({ key: a.date, items: [a] });
        }
    });

    const dayLabel = (date: string) =>
        format(parseISO(date), 'EEEE, d MMMM yyyy', {
            locale: language === 'pt' ? ptBR : undefined,
        }).replace(/^[a-zà-ÿ]/, (char) => char.toUpperCase());

    const handleDelete = async (appointment: Appointment) => {
        if (!onDelete) return;
        const confirmed = await confirm({
            title: t('appointments.title'),
            message: t('appointments.confirmDelete'),
            variant: 'danger',
        });
        if (!confirmed) return;

        const result = await onDelete(appointment);
        if (result.success) {
            success(t('toast.appointmentDeleted'));
        } else {
            error(result.error || t('toast.error'));
        }
    };

    const handleStatusChange = async (appointment: Appointment, status: AppointmentStatus) => {
        if (!onStatusChange) return;
        const result = await onStatusChange(appointment, status);
        if (result.success) {
            success(t('toast.appointmentUpdated'));
        } else {
            error(result.error || t('toast.error'));
        }
    };

    const showClientFilter = clients.length > 1;

    return (
        <div className="animate-fade-in">
            <div className="page-header" style={{ marginBottom: '4px' }}>
                <div>
                    <h3 style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <CalendarClock size={20} color="var(--primary-emerald)" />
                        {t('appointments.title')}
                    </h3>
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{t('appointments.subtitle')}</p>
                </div>
                {onAdd && (
                    <div className="page-header-actions">
                        <button
                            onClick={onAdd}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                padding: '8px 12px',
                                borderRadius: '8px',
                                border: 'none',
                                background: '#10B981',
                                color: 'white',
                                fontSize: '0.85rem',
                                fontWeight: 600,
                                cursor: 'pointer'
                            }}
                        >
                            <Plus size={18} />
                            {t('appointments.add')}
                        </button>
                    </div>
                )}
            </div>

            {appointments.length > 0 && (
                <div style={{ display: 'flex', gap: '8px', margin: '12px 0 16px', flexWrap: 'wrap' }}>
                    {showClientFilter && (
                        <select
                            value={filterClient}
                            onChange={e => setFilterClient(e.target.value)}
                            aria-label={t('history.filterClient')}
                            style={{ padding: '8px', fontSize: '0.85rem', borderRadius: '8px', border: '1px solid #E5E7EB', background: 'white' }}
                        >
                            <option value="">{t('history.allClients')}</option>
                            {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                    )}
                    <select
                        value={filterStatus}
                        onChange={e => setFilterStatus(e.target.value as '' | AppointmentStatus)}
                        aria-label={t('appointments.statusLabel')}
                        style={{ padding: '8px', fontSize: '0.85rem', borderRadius: '8px', border: '1px solid #E5E7EB', background: 'white' }}
                    >
                        <option value="">{t('appointments.allStatuses')}</option>
                        {APPOINTMENT_STATUSES.map(status => (
                            <option key={status} value={status}>{t(`appointments.status.${status}`)}</option>
                        ))}
                    </select>
                </div>
            )}

            {groups.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
                    <p style={{ fontStyle: 'italic', marginBottom: '4px' }}>{t('appointments.empty')}</p>
                    {onAdd && <p style={{ fontSize: '0.85rem' }}>{t('appointments.emptyHint')}</p>}
                </div>
            ) : (
                groups.map(group => (
                    <div key={group.key} style={{ marginBottom: '24px' }}>
                        <h4 style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: '12px', borderBottom: '1px solid #EEE', paddingBottom: '4px' }}>
                            {dayLabel(group.key)}
                        </h4>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            {group.items.map(a => (
                                <div key={a.id} className="card" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                                    <div style={{
                                        width: '4px',
                                        height: '40px',
                                        backgroundColor: a.client?.color || 'var(--secondary-sky)',
                                        borderRadius: '2px'
                                    }} />
                                    <div style={{ flex: '1 1 200px', minWidth: 0 }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', marginBottom: '2px', alignItems: 'center' }}>
                                            <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                {a.title}
                                            </span>
                                            <span style={{
                                                flexShrink: 0,
                                                padding: '2px 8px',
                                                borderRadius: '999px',
                                                fontSize: '0.72rem',
                                                fontWeight: 700,
                                                ...statusStyles[a.status]
                                            }}>
                                                {t(`appointments.status.${a.status}`)}
                                            </span>
                                        </div>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: 'var(--text-muted)', gap: '8px' }}>
                                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
                                                {a.client?.name || t('history.unknownClient')}
                                            </span>
                                            <span style={{ flexShrink: 0 }}>
                                                {a.time || t('appointments.allDay')}
                                            </span>
                                        </div>
                                        {a.notes && (
                                            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '6px 0 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                {a.notes}
                                            </p>
                                        )}
                                    </div>
                                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginLeft: 'auto' }}>
                                        {onStatusChange && (
                                            <select
                                                value={a.status}
                                                onChange={e => handleStatusChange(a, e.target.value as AppointmentStatus)}
                                                aria-label={`${t('appointments.statusLabel')} - ${a.title}`}
                                                style={{
                                                    padding: '6px 8px',
                                                    fontSize: '0.8rem',
                                                    borderRadius: '8px',
                                                    border: '1px solid #E5E7EB',
                                                    background: 'white',
                                                    cursor: 'pointer'
                                                }}
                                            >
                                                {APPOINTMENT_STATUSES.map(status => (
                                                    <option key={status} value={status}>{t(`appointments.status.${status}`)}</option>
                                                ))}
                                            </select>
                                        )}
                                        {onEdit && (
                                            <button
                                                onClick={() => onEdit(a)}
                                                style={{
                                                    background: 'none',
                                                    color: 'var(--primary-mint)',
                                                    padding: '12px',
                                                    cursor: 'pointer',
                                                    border: 'none',
                                                    borderRadius: '999px',
                                                    minWidth: '44px',
                                                    minHeight: '44px',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center'
                                                }}
                                                aria-label="Edit appointment"
                                            >
                                                <Edit2 size={22} />
                                            </button>
                                        )}
                                        {onDelete && (
                                            <button
                                                onClick={() => handleDelete(a)}
                                                style={{
                                                    background: 'none',
                                                    color: '#ff4d4d',
                                                    padding: '12px',
                                                    cursor: 'pointer',
                                                    border: 'none',
                                                    borderRadius: '999px',
                                                    minWidth: '44px',
                                                    minHeight: '44px',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center'
                                                }}
                                                aria-label="Delete appointment"
                                            >
                                                <Trash2 size={22} />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                ))
            )}
            <ConfirmModal />
        </div>
    );
}

import { useState, useMemo } from 'react';
import type { Service, Client } from '../types';
import { format, parseISO, startOfMonth, endOfMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Trash2, Edit2, Download, Plus, Clock } from 'lucide-react';
import { useI18n } from '../i18n';
import { useToast } from '../hooks/useToast';
import { useConfirmModal } from './ConfirmModal';
import { ExportModal } from './ExportModal';

type TimeRange = 'lastMonth' | 'all';

interface ServiceHistoryProps {
    services: Service[];
    clients: Client[];
    /** Ausente em modo demo - esconde o botão de eliminar */
    onDelete?: (id: string) => Promise<{ success: boolean; error?: string }>;
    /** Ausente em modo demo - esconde o botão de editar */
    onEdit?: (service: Service) => void;
    onAdd?: () => void;
    selectedDate: Date;
    /** Intervalo de tempo: 'lastMonth' (mês da data selecionada) ou 'all' (todos) */
    timeRange?: TimeRange;
    onTimeRangeChange?: (range: TimeRange) => void;
}

export function ServiceHistory({ services, clients, onDelete, onEdit, onAdd, selectedDate, timeRange = 'lastMonth', onTimeRangeChange }: ServiceHistoryProps) {
    const [filterClient, setFilterClient] = useState('');
    const [showExportModal, setShowExportModal] = useState(false);
    const [range, setRange] = useState<TimeRange>(timeRange);
    const { t, language } = useI18n();
    const { success, error } = useToast();
    const { confirm, ConfirmModal } = useConfirmModal();
    const currencySymbol = language === 'pt' ? '€' : '$';

    // Default to the selected month when no explicit range is given
    const rangeStart = useMemo(() => {
        if (range === 'all') {
            // All months of the selected year
            return format(new Date(selectedDate.getFullYear(), 0, 1), 'yyyy-MM-dd');
        }
        const start = startOfMonth(selectedDate);
        return format(start, 'yyyy-MM-dd');
    }, [range, selectedDate]);

    const rangeEnd = useMemo(() => {
        if (range === 'all') {
            return format(new Date(selectedDate.getFullYear(), 11, 31), 'yyyy-MM-dd');
        }
        const end = endOfMonth(selectedDate);
        return format(end, 'yyyy-MM-dd');
    }, [range, selectedDate]);

    // Apply filters: time range (selected month by default, or all months of the year) + client
    const filteredServices = useMemo(() => {
        let result = [...services];

        if (rangeStart) result = result.filter(s => s.date >= rangeStart);
        if (rangeEnd) result = result.filter(s => s.date <= rangeEnd);

        if (filterClient) {
            result = result.filter(s => s.client_id === filterClient);
        }

        // Sort by date descending (newest first)
        result.sort((a, b) => b.date.localeCompare(a.date));

        return result;
    }, [services, range, rangeStart, rangeEnd, filterClient]);

    // Group by month (localized)
    const groups: { [key: string]: Service[] } = {};
    filteredServices.forEach(s => {
        const month = format(parseISO(s.date), 'MMMM yyyy', {
            locale: language === 'pt' ? ptBR : undefined
        }).replace(/^[a-z]/, (char) => char.toUpperCase());
        if (!groups[month]) groups[month] = [];
        groups[month].push(s);
    });

    const handleDelete = async (id: string) => {
        if (!onDelete) return;
        const confirmed = await confirm({
            title: t('history.title'),
            message: t('history.confirmDelete'),
            variant: 'danger',
        });
        if (!confirmed) return;
        
        const result = await onDelete(id);
        if (result.success) {
            success(t('toast.serviceDeleted'));
        } else {
            error(result.error || t('toast.error'));
        }
    };

    const hasActiveFilters = filterClient || range !== 'lastMonth';

    return (
        <div className="animate-fade-in">
<div className="page-header" style={{ marginBottom: '16px' }}>
                <h3 style={{ fontSize: '1.1rem' }}>{t('history.title')}</h3>
                <div className="page-header-actions">
                    {onAdd && (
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
                            {t('fab.registerNewDay')}
                        </button>
                    )}
                    <button
                        onClick={() => setShowExportModal(true)}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '8px 12px',
                            borderRadius: '8px',
                            border: '1px solid #E5E7EB',
                            background: 'white',
                            color: '#666',
                            fontSize: '0.85rem',
                            cursor: 'pointer'
                        }}
                    >
                        <Download size={16} />
                        {t('export.button')}
                    </button>
                    <select
                        value={filterClient}
                        onChange={e => setFilterClient(e.target.value)}
                        aria-label={t('history.filterClient')}
                        style={{
                            padding: '8px 12px',
                            fontSize: '0.85rem',
                            borderRadius: '8px',
                            border: '1px solid #E5E7EB',
                            background: filterClient ? '#F0FDF4' : 'white',
                            color: filterClient ? '#10B981' : '#666',
                            cursor: 'pointer'
                        }}
                    >
                        <option value="">{t('history.filterClient')}</option>
                        {clients.map(c => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                    </select>
                    <button
                        onClick={() => {
                            const next = range === 'lastMonth' ? 'all' : 'lastMonth';
                            setRange(next);
                            if (onTimeRangeChange) onTimeRangeChange(next);
                        }}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '8px 12px',
                            borderRadius: '8px',
                            border: '1px solid #E5E7EB',
                            background: range === 'all' ? '#F0FDF4' : 'white',
                            color: range === 'all' ? '#10B981' : '#666',
                            fontSize: '0.85rem',
                            cursor: 'pointer'
                        }}
                        title={range === 'all' ? t('history.rangeLastMonth') : t('history.rangeAll')}
                    >
                        <Clock size={16} />
                        {range === 'all' ? t('history.rangeLastMonth') : t('history.rangeAll')}
                    </button>
                </div>
            </div>

            {Object.keys(groups).length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
                    <p style={{ fontStyle: 'italic' }}>{t('history.empty')}</p>
                </div>
            ) : (
                Object.entries(groups).map(([month, monthServices]) => (
                    <div key={month} style={{ marginBottom: '24px' }}>
                        <h4 style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: '12px', borderBottom: '1px solid #EEE', paddingBottom: '4px' }}>
                            {month}
                        </h4>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            {monthServices.map(s => (
                                <div key={s.id} className="card" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '16px', position: 'relative', flexWrap: 'wrap' }}>
                                    <div style={{
                                        width: '4px',
                                        height: '40px',
                                        backgroundColor: s.client?.color || 'var(--secondary-sky)',
                                        borderRadius: '2px'
                                    }} />
                                    <div style={{ flex: '1 1 200px', minWidth: 0 }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px', gap: '8px' }}>
                                            <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>{s.client?.name || t('history.unknownClient')}</span>
                                            <span style={{ fontWeight: 700, color: '#2F4F4F' }}>
                                                {currencySymbol}
                                                {s.total.toFixed(2)}
                                            </span>
                                        </div>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                                            <span>
                                                {format(
                                                    parseISO(s.date),
                                                    language === 'pt' ? 'd MMM yyyy' : 'MMM d, yyyy'
                                                )}
                                            </span>
                                            <span>
                                                {s.time_worked}h @ {currencySymbol}
                                                {s.hourly_rate}
                                                /{language === 'pt' ? 'h' : 'hr'}
                                            </span>
                                        </div>
                                    </div>
                                    {(onEdit || onDelete) && (
                                    <div style={{ display: 'flex', gap: '8px', marginLeft: 'auto' }}>
                                        {onEdit && (
                                        <button
                                            onClick={() => onEdit(s)}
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
                                            aria-label="Edit service"
                                        >
                                            <Edit2 size={22} />
                                        </button>
                                        )}
                                        {onDelete && (
                                        <button
                                            onClick={() => handleDelete(s.id)}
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
                                            aria-label="Delete service"
                                        >
                                            <Trash2 size={22} />
                                        </button>
                                        )}
                                    </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                ))
            )}
            <ConfirmModal />
            <ExportModal 
                isOpen={showExportModal}
                onClose={() => setShowExportModal(false)}
                services={filteredServices}
                clients={clients}
                selectedDate={selectedDate}
                language={language}
                filterClient={filterClient}
                getClientName={(id) => clients.find(c => c.id === id)?.name || t('history.unknownClient')}
            />
        </div>
    );
}

import { useState } from 'react';
import type { Appointment, AppointmentStatus, Client } from '../types';
import { APPOINTMENT_STATUSES, validateAppointment } from '../lib/validation';
import { useI18n, translateValidation } from '../i18n';
import { useToast } from '../hooks/useToast';

interface AppointmentFormProps {
    clients: Client[];
    initialData?: Appointment;
    /** Só o admin pode definir o estado (confirmar/cancelar) */
    isAdmin: boolean;
    onSave: (appointment: Omit<Appointment, 'id' | 'created_at'>) => Promise<void>;
    onClose: () => void;
}

export function AppointmentForm({ clients, initialData, isAdmin, onSave, onClose }: AppointmentFormProps) {
    const [formData, setFormData] = useState({
        date: initialData?.date || new Date().toISOString().split('T')[0],
        time: initialData?.time || '',
        title: initialData?.title || '',
        notes: initialData?.notes || '',
        client_id: initialData?.client_id || (clients.length === 1 ? clients[0].id : ''),
        status: (initialData?.status || 'pending') as AppointmentStatus,
    });
    const [errors, setErrors] = useState<string[]>([]);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const { t } = useI18n();
    const { success, error } = useToast();

    const validateForm = (): boolean => {
        const validation = validateAppointment({
            ...formData,
            // Inputs vazios contam como "sem hora/observações" (null)
            time: formData.time || null,
            notes: formData.notes || null,
        });
        if (!validation.success) {
            setErrors(validation.errors);
            return false;
        }
        setErrors([]);
        return true;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!validateForm()) return;

        setIsSubmitting(true);
        try {
            await onSave({
                ...formData,
                // Inputs vazios ficam como null no banco (hora/observações opcionais)
                time: formData.time || null,
                notes: formData.notes || null,
            });
            success(initialData ? t('toast.appointmentUpdated') : t('toast.appointmentAdded'));
            onClose();
        } catch {
            error(t('toast.error'));
            setIsSubmitting(false);
        }
    };

    const handleChange = (field: keyof typeof formData, value: string) => {
        setFormData(prev => ({ ...prev, [field]: value }));
        if (errors.length > 0) {
            setErrors([]);
        }
    };

    const hasClientError = errors.some(e => e.toLowerCase().includes('client'));

    return (
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {errors.length > 0 && (
                <div style={{
                    padding: '12px 16px',
                    background: '#FEF2F2',
                    border: '1px solid #FECACA',
                    borderRadius: '12px',
                    color: '#B91C1C',
                    fontSize: '0.875rem'
                }}>
                    {errors.map((code, index) => (
                        <div key={index}>{translateValidation(code, t)}</div>
                    ))}
                </div>
            )}

            <div>
                <label style={{ display: 'block', marginBottom: '8px', fontSize: '0.9rem', fontWeight: 500 }}>
                    {t('appointments.titleLabel')}
                </label>
                <input
                    type="text"
                    value={formData.title}
                    onChange={e => handleChange('title', e.target.value)}
                    placeholder={t('appointments.titlePlaceholder')}
                    disabled={isSubmitting}
                    style={{ cursor: isSubmitting ? 'not-allowed' : 'text' }}
                    required
                    maxLength={120}
                />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                    <label style={{ display: 'block', marginBottom: '8px', fontSize: '0.9rem', fontWeight: 500 }}>
                        {t('serviceForm.dateLabel')}
                    </label>
                    <input
                        type="date"
                        value={formData.date}
                        onChange={e => handleChange('date', e.target.value)}
                        disabled={isSubmitting}
                        style={{ cursor: isSubmitting ? 'not-allowed' : 'text' }}
                        required
                    />
                </div>
                <div>
                    <label style={{ display: 'block', marginBottom: '8px', fontSize: '0.9rem', fontWeight: 500 }}>
                        {t('appointments.timeLabel')}
                    </label>
                    <input
                        type="time"
                        value={formData.time}
                        onChange={e => handleChange('time', e.target.value)}
                        placeholder={t('appointments.timePlaceholder')}
                        disabled={isSubmitting}
                        style={{ cursor: isSubmitting ? 'not-allowed' : 'text' }}
                    />
                </div>
            </div>

            <div>
                <label style={{ display: 'block', marginBottom: '8px', fontSize: '0.9rem', fontWeight: 500 }}>
                    {t('serviceForm.clientLabel')}
                </label>
                <select
                    value={formData.client_id}
                    onChange={e => handleChange('client_id', e.target.value)}
                    disabled={isSubmitting}
                    style={{
                        cursor: isSubmitting ? 'not-allowed' : 'pointer',
                        borderColor: hasClientError ? '#EF4444' : undefined
                    }}
                    required
                >
                    <option value="">{t('serviceForm.clientPlaceholder')}</option>
                    {clients.map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                </select>
                {hasClientError && (
                    <span style={{ fontSize: '0.8rem', color: '#EF4444', marginTop: '4px', display: 'block' }}>
                        {t('serviceForm.selectClientAlert')}
                    </span>
                )}
            </div>

            {isAdmin && (
                <div>
                    <label style={{ display: 'block', marginBottom: '8px', fontSize: '0.9rem', fontWeight: 500 }}>
                        {t('appointments.statusLabel')}
                    </label>
                    <select
                        value={formData.status}
                        onChange={e => handleChange('status', e.target.value)}
                        disabled={isSubmitting}
                        style={{ cursor: isSubmitting ? 'not-allowed' : 'pointer' }}
                    >
                        {APPOINTMENT_STATUSES.map(status => (
                            <option key={status} value={status}>
                                {t(`appointments.status.${status}`)}
                            </option>
                        ))}
                    </select>
                </div>
            )}

            <div>
                <label style={{ display: 'block', marginBottom: '8px', fontSize: '0.9rem', fontWeight: 500 }}>
                    {t('appointments.notesLabel')}
                </label>
                <textarea
                    value={formData.notes}
                    onChange={e => handleChange('notes', e.target.value)}
                    placeholder={t('appointments.notesPlaceholder')}
                    disabled={isSubmitting}
                    rows={3}
                    maxLength={500}
                    style={{
                        resize: 'vertical',
                        cursor: isSubmitting ? 'not-allowed' : 'text',
                        fontFamily: 'inherit'
                    }}
                />
            </div>

            <button
                type="submit"
                className="btn-primary"
                disabled={isSubmitting}
                style={{
                    marginTop: '8px',
                    opacity: isSubmitting ? 0.7 : 1,
                    cursor: isSubmitting ? 'not-allowed' : 'pointer'
                }}
            >
                {isSubmitting ? t('appointments.saving') : t('appointments.save')}
            </button>
        </form>
    );
}

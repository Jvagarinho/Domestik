import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Appointments } from './Appointments';
import { I18nProvider, translations } from '../i18n';
import { ToastProvider } from '../hooks/useToast';
import type { Appointment, Client } from '../types';

const en = translations.en;

const client: Client = { id: 'c1', name: 'Maria Silva', color: '#10B981' };

const appointment: Appointment = {
    id: 'apt-1',
    date: '2026-12-15',
    time: '09:30',
    title: 'Limpeza semanal',
    notes: 'Chave sob o tapete',
    status: 'pending',
    client_id: 'c1',
    // Como devolvido pelo Supabase com o join do cliente
    client,
};

type AppointmentsProps = Parameters<typeof Appointments>[0];

const renderAppointments = (props: Partial<AppointmentsProps> = {}) =>
    render(
        <I18nProvider>
            <ToastProvider>
                <Appointments
                    appointments={[appointment]}
                    clients={[client]}
                    {...props}
                />
            </ToastProvider>
        </I18nProvider>,
    );

beforeEach(() => {
    window.localStorage.setItem('domestik_lang', 'en');
});

describe('Appointments - gating de escrita (viewer / modo demo)', () => {
    it('sem handlers não mostra agendar, editar, eliminar nem mudar estado', () => {
        renderAppointments({});

        expect(screen.queryByText(en['appointments.add'])).toBeNull();
        expect(screen.queryByLabelText('Edit appointment')).toBeNull();
        expect(screen.queryByLabelText('Delete appointment')).toBeNull();
        expect(screen.queryByLabelText(`${en['appointments.statusLabel']} - ${appointment.title}`)).toBeNull();
        // O compromisso continua visível para consulta
        expect(screen.getByText('Limpeza semanal')).toBeTruthy();
        // "Pendente" aparece no chip do compromisso e no filtro de estado
        expect(screen.getAllByText(en['appointments.status.pending']).length).toBeGreaterThan(0);
    });

    it('com handlers mostra os botões de escrita', () => {
        const onAdd = vi.fn();
        const onEdit = vi.fn();
        const onDelete = vi.fn(async () => ({ success: true }));

        renderAppointments({ onAdd, onEdit, onDelete });

        expect(screen.getByText(en['appointments.add'])).toBeTruthy();
        expect(screen.getByLabelText('Edit appointment')).toBeTruthy();
        expect(screen.getByLabelText('Delete appointment')).toBeTruthy();

        fireEvent.click(screen.getByText(en['appointments.add']));
        expect(onAdd).toHaveBeenCalledTimes(1);
    });

    it('editar chama onEdit com o compromisso correto', () => {
        const onEdit = vi.fn();
        renderAppointments({ onEdit });

        fireEvent.click(screen.getByLabelText('Edit appointment'));
        expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: 'apt-1', client_id: 'c1' }));
    });

    it('eliminar pede confirmação e só depois chama onDelete', async () => {
        const onDelete = vi.fn(async () => ({ success: true }));
        renderAppointments({ onDelete });

        fireEvent.click(screen.getByLabelText('Delete appointment'));

        // Modal de confirmação aberto - nada foi apagado ainda
        expect(await screen.findByText(en['appointments.confirmDelete'])).toBeTruthy();
        expect(onDelete).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', { name: en['confirmModal.confirm'] }));

        await waitFor(() => expect(onDelete).toHaveBeenCalledWith(appointment));
    });

    it('mudar o estado chama onStatusChange com o novo estado', async () => {
        const onStatusChange = vi.fn(async () => ({ success: true }));
        renderAppointments({ onStatusChange });

        fireEvent.change(screen.getByLabelText(`${en['appointments.statusLabel']} - ${appointment.title}`), {
            target: { value: 'confirmed' },
        });

        await waitFor(() => expect(onStatusChange).toHaveBeenCalledWith(appointment, 'confirmed'));
    });
});

describe('Appointments - apresentação', () => {
    it('sem compromissos mostra o estado vazio', () => {
        renderAppointments({ appointments: [] });

        expect(screen.getByText(en['appointments.empty'])).toBeTruthy();
        expect(screen.queryByText('Limpeza semanal')).toBeNull();
    });

    it('agrupa por dia com o cabeçalho cronológico', () => {
        renderAppointments({
            appointments: [
                appointment,
                { ...appointment, id: 'apt-2', title: 'Passar a roupa', time: '14:00' },
            ],
        });

        expect(screen.getByText('Limpeza semanal')).toBeTruthy();
        expect(screen.getByText('Passar a roupa')).toBeTruthy();
        // Ambos no mesmo dia: um só cabeçalho de data
        expect(screen.getByText('Tuesday, 15 December 2026')).toBeTruthy();
    });

    it('o filtro de estado esconde os compromissos de outros estados', () => {
        renderAppointments({
            appointments: [
                appointment,
                { ...appointment, id: 'apt-2', title: 'Já confirmado', status: 'confirmed' },
            ],
            onStatusChange: vi.fn(async () => ({ success: true })),
        });

        expect(screen.getByText('Limpeza semanal')).toBeTruthy();

        fireEvent.change(screen.getByLabelText(en['appointments.statusLabel']), {
            target: { value: 'confirmed' },
        });

        expect(screen.queryByText('Limpeza semanal')).toBeNull();
        expect(screen.getByText('Já confirmado')).toBeTruthy();
    });
});

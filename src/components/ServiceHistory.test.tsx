import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ServiceHistory } from './ServiceHistory';
import { I18nProvider, translations } from '../i18n';
import { ToastProvider } from '../hooks/useToast';
import type { Client, Service } from '../types';

const en = translations.en;

const client: Client = { id: 'c1', name: 'Maria Silva', color: '#10B981' };
const service: Service = {
    id: 's1',
    date: '2026-12-08',
    client_id: 'c1',
    time_worked: 4,
    hourly_rate: 25,
    total: 100,
    // Como devolvido pelo Supabase com o join do cliente
    client,
};

type HistoryProps = Parameters<typeof ServiceHistory>[0];

const renderHistory = (props: Partial<HistoryProps> = {}) =>
    render(
        <I18nProvider>
            <ToastProvider>
                <ServiceHistory
                    services={[service]}
                    clients={[client]}
                    selectedDate={new Date('2026-12-08')}
                    {...props}
                />
            </ToastProvider>
        </I18nProvider>,
    );

beforeEach(() => {
    window.localStorage.setItem('domestik_lang', 'en');
});

describe('ServiceHistory - gating de escrita (viewer / modo demo)', () => {
    it('sem handlers de escrita não mostra editar, eliminar nem registar', () => {
        renderHistory({});

        // É exatamente o que um viewer (ou o modo demo) deve ver: só leitura
        expect(screen.queryByLabelText('Edit service')).toBeNull();
        expect(screen.queryByLabelText('Delete service')).toBeNull();
        expect(screen.queryByText(en['fab.registerNewDay'])).toBeNull();
        // O serviço continua visível para consulta (também aparece no dropdown de cliente, por isso usamos getAllByText)
        expect(screen.getAllByText('Maria Silva').length).toBeGreaterThanOrEqual(1);
    });

    it('com handlers mostra os botões de escrita', () => {
        const onDelete = vi.fn(async () => ({ success: true }));
        const onEdit = vi.fn();
        const onAdd = vi.fn();

        renderHistory({ onDelete, onEdit, onAdd });

        expect(screen.getByLabelText('Edit service')).toBeTruthy();
        expect(screen.getByLabelText('Delete service')).toBeTruthy();

        fireEvent.click(screen.getByText(en['fab.registerNewDay']));
        expect(onAdd).toHaveBeenCalledTimes(1);
    });

    it('editar chama onEdit com o serviço correto', () => {
        const onEdit = vi.fn();
        renderHistory({ onEdit });

        fireEvent.click(screen.getByLabelText('Edit service'));
        expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: 's1', client_id: 'c1' }));
    });

    it('eliminar pede confirmação e só depois chama onDelete', async () => {
        const onDelete = vi.fn(async () => ({ success: true }));
        renderHistory({ onDelete });

        fireEvent.click(screen.getByLabelText('Delete service'));

        // Modal de confirmação aberto - nada foi apagado ainda
        expect(await screen.findByText(en['history.confirmDelete'])).toBeTruthy();
        expect(onDelete).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', { name: en['confirmModal.confirm'] }));

        await waitFor(() => expect(onDelete).toHaveBeenCalledWith('s1'));
    });

    it('cancelar a eliminação não toca nos dados', async () => {
        const onDelete = vi.fn(async () => ({ success: true }));
        renderHistory({ onDelete });

        fireEvent.click(screen.getByLabelText('Delete service'));
        expect(await screen.findByText(en['history.confirmDelete'])).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: en['confirmModal.cancel'] }));

        // Espera um curto período para dar tempo ao promise resolver
        await waitFor(() => expect(screen.queryByText(en['history.confirmDelete'])).toBeNull());
        expect(onDelete).not.toHaveBeenCalled();
    });
});

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { LinkAccountModal } from './LinkAccountModal';
import { I18nProvider, translations } from '../i18n';
import type { Client } from '../types';
import type { ProfileRow } from '../hooks/useProfiles';

const en = translations.en;

const admin: ProfileRow = { id: 'admin-1', email: 'admin@domestik.app', is_admin: true, created_at: '2026-01-01T00:00:00Z' };
const maria: ProfileRow = { id: 'user-maria', email: 'maria@exemplo.pt', is_admin: false, created_at: '2026-02-01T00:00:00Z' };
const joao: ProfileRow = { id: 'user-joao', email: 'joao@exemplo.pt', is_admin: false, created_at: '2026-03-01T00:00:00Z' };
const ana: ProfileRow = { id: 'user-ana', email: 'ana@exemplo.pt', is_admin: false, created_at: '2026-04-01T00:00:00Z' };

const profiles = [admin, maria, joao, ana];

// Lista completa de clientes: Ana e João já são donos de um cliente cada
const clients: Client[] = [
    { id: 'c1', name: 'Maria Silva', color: '#10B981', user_id: 'admin-1' },
    { id: 'c2', name: 'Ana Costa', color: '#3B82F6', user_id: 'user-ana' },
    { id: 'c3', name: 'Zé Pereira', color: '#F59E0B', user_id: 'user-joao' },
];

const renderModal = (
    client: Client,
    onLink = vi.fn().mockResolvedValue({ success: true }),
    allProfiles = profiles,
) => {
    render(
        <I18nProvider>
            <LinkAccountModal
                isOpen
                onClose={vi.fn()}
                client={client}
                profiles={allProfiles}
                clients={clients}
                currentUserId="admin-1"
                onLink={onLink}
            />
        </I18nProvider>,
    );
    return onLink;
};

const unlinked = clients[0]; // Maria - pertence ao admin (não associado)
const linked = clients[1];   // Ana - associada à conta da Ana

beforeEach(() => {
    window.localStorage.setItem('domestik_lang', 'en');
});

describe('LinkAccountModal - associar cliente a conta registada', () => {
    it('mostra o cliente e apenas as contas ainda sem cliente associado', () => {
        renderModal(unlinked);

        expect(screen.getByText('Maria Silva')).toBeTruthy();
        expect(screen.getByText(en['link.notAssociated'])).toBeTruthy();

        const options = screen.getAllByRole('option').map((option) => option.textContent);
        // Maria está livre; a conta própria, a da Ana e a do João ficam de fora
        expect(options).toContain('maria@exemplo.pt');
        expect(options).not.toContain('admin@domestik.app');
        expect(options).not.toContain('ana@exemplo.pt');
        expect(options).not.toContain('joao@exemplo.pt');
    });

    it('associar fica desativado até escolher uma conta', () => {
        renderModal(unlinked);

        const button = screen.getByRole('button', { name: en['link.button'] }) as HTMLButtonElement;
        expect(button.disabled).toBe(true);
    });

    it('ao escolher a conta e confirmar, envia o cliente e a conta escolhidos', () => {
        const onLink = renderModal(unlinked);

        fireEvent.change(screen.getByRole('combobox'), { target: { value: 'user-maria' } });
        const button = screen.getByRole('button', { name: en['link.button'] }) as HTMLButtonElement;
        expect(button.disabled).toBe(false);

        fireEvent.click(button);
        expect(onLink).toHaveBeenCalledWith('c1', 'user-maria');
    });

    it('cliente já associado mostra o e-mail e permite desassociar (sem seletor)', () => {
        const onLink = renderModal(linked);

        expect(screen.getByText(en['link.current'])).toBeTruthy();
        expect(screen.getByText('ana@exemplo.pt')).toBeTruthy();
        expect(screen.queryByRole('combobox')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: en['link.unlink'] }));
        expect(onLink).toHaveBeenCalledWith('c2', null);
    });

    it('sem contas disponíveis mostra o aviso em vez do seletor', () => {
        renderModal(unlinked, vi.fn().mockResolvedValue({ success: true }), [admin]);

        expect(screen.getByText(en['link.noAccounts'])).toBeTruthy();
        expect(screen.queryByRole('combobox')).toBeNull();
    });
});

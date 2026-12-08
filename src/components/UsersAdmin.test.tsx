import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { UsersAdmin } from './UsersAdmin';
import { I18nProvider, translations } from '../i18n';
import { ToastProvider } from '../hooks/useToast';

const en = translations.en;

interface ProfileRow {
    id: string;
    email: string | null;
    is_admin: boolean;
    created_at: string;
}

// Estado partilhado com o mock de ../lib/supabase
const h = vi.hoisted(() => ({
    selectResult: { data: [] as unknown[], error: null as unknown },
    updateResult: { data: [] as unknown[], error: null as unknown },
    updates: [] as Array<{ table: string; payload: Record<string, unknown>; id: unknown }>,
    selects: [] as string[],
}));

vi.mock('../lib/supabase', () => {
    // Cadeia de consultas thenable: regista se houve update e resolve com o
    // resultado apropriado (update vs select), como faria o supabase-js real.
    const from = (table: string) => {
        const state = {
            isUpdate: false,
            updatePayload: null as Record<string, unknown> | null,
            eqId: null as unknown,
        };
        const chain: Record<string, unknown> = {};
        for (const method of ['select', 'order', 'update', 'eq']) {
            chain[method] = (...args: unknown[]) => {
                if (method === 'update') {
                    state.isUpdate = true;
                    state.updatePayload = args[0] as Record<string, unknown>;
                }
                if (method === 'eq') state.eqId = args[1];
                return chain;
            };
        }
        chain.then = (
            onFulfilled: (value: unknown) => unknown,
            onRejected: (reason: unknown) => unknown,
        ) => {
            if (state.isUpdate) {
                h.updates.push({ table, payload: state.updatePayload ?? {}, id: state.eqId });
                return Promise.resolve(h.updateResult).then(onFulfilled, onRejected);
            }
            h.selects.push(table);
            return Promise.resolve(h.selectResult).then(onFulfilled, onRejected);
        };
        return chain;
    };
    return { supabase: { from }, isSupabaseConfigured: true };
});

vi.mock('../hooks/useAuth', () => ({
    useAuth: () => ({
        user: { id: 'admin-1' },
        loading: false,
        isAdmin: true,
        signOut: vi.fn(),
    }),
}));

const selfRow: ProfileRow = {
    id: 'admin-1',
    email: 'admin@domestik.app',
    is_admin: true,
    created_at: '2026-01-01T10:00:00.000Z',
};
const viewerRow: ProfileRow = {
    id: 'user-2',
    email: 'viewer@domestik.app',
    is_admin: false,
    created_at: '2026-02-01T10:00:00.000Z',
};

const renderPanel = () =>
    render(
        <I18nProvider>
            <ToastProvider>
                <UsersAdmin />
            </ToastProvider>
        </I18nProvider>,
    );

beforeEach(() => {
    // Idioma determinístico nos testes (inglês)
    window.localStorage.setItem('domestik_lang', 'en');
    h.selectResult = { data: [selfRow, viewerRow], error: null };
    h.updateResult = { data: [], error: null };
    h.updates.length = 0;
    h.selects.length = 0;
});

describe('UsersAdmin - painel de contas', () => {
    it('lista as contas com email, papel e marca a conta própria', async () => {
        renderPanel();

        expect(await screen.findByText('admin@domestik.app')).toBeTruthy();
        expect(screen.getByText('viewer@domestik.app')).toBeTruthy();
        expect(screen.getByText(en['users.admin'])).toBeTruthy();
        expect(screen.getByText(en['users.viewer'])).toBeTruthy();
        // A própria conta aparece identificada
        expect(screen.getByText(`(${en['users.you']})`)).toBeTruthy();
        expect(h.selects).toContain('domestik_profiles');
    });

    it('mostra a mensagem de lista vazia quando não há contas', async () => {
        h.selectResult = { data: [], error: null };
        renderPanel();

        expect(await screen.findByText(en['users.empty'])).toBeTruthy();
    });

    it('o botão da própria conta está desativado (não há auto-promoção/rebaixamento)', async () => {
        renderPanel();

        await screen.findByText('admin@domestik.app');
        // Nesta tabela só a conta própria é admin, logo "Demote" é o dela
        const selfButton = screen.getByRole('button', { name: en['users.demote'] }) as HTMLButtonElement;
        expect(selfButton.disabled).toBe(true);
        // A do viewer continua acessível
        expect(
            (screen.getByRole('button', { name: en['users.promote'] }) as HTMLButtonElement).disabled,
        ).toBe(false);
    });

    it('promover uma conta grava is_admin=true na base de dados e atualiza a lista', async () => {
        h.updateResult = { data: [{ id: 'user-2', is_admin: true }], error: null };
        renderPanel();

        await screen.findByText('viewer@domestik.app');
        fireEvent.click(screen.getByRole('button', { name: en['users.promote'] }));

        await waitFor(() => expect(h.updates).toHaveLength(1));
        expect(h.updates[0]).toMatchObject({
            table: 'domestik_profiles',
            payload: { is_admin: true },
            id: 'user-2',
        });

        // A linha passa a Admin e o botão inverte (a própria conta continua bloqueada)
        await waitFor(() => {
            expect(screen.getAllByText(en['users.admin'])).toHaveLength(2);
        });
        expect(screen.getAllByRole('button', { name: en['users.demote'] })).toHaveLength(2);
    });

    it('rebaixar exige confirmação e só depois grava is_admin=false', async () => {
        // Outra conta admin (a própria continua bloqueada)
        h.selectResult = {
            data: [selfRow, { ...viewerRow, id: 'user-3', email: 'other@domestik.app', is_admin: true }],
            error: null,
        };
        h.updateResult = { data: [{ id: 'user-3', is_admin: false }], error: null };
        renderPanel();

        await screen.findByText('other@domestik.app');
        const demoteButtons = screen.getAllByRole('button', { name: en['users.demote'] }) as HTMLButtonElement[];
        const target = demoteButtons.find((b) => !b.disabled);
        expect(target).toBeTruthy();

        fireEvent.click(target!);

        // Modal de confirmação aparece - nada foi gravado ainda
        expect(await screen.findByText(en['users.confirmDemoteTitle'])).toBeTruthy();
        expect(h.updates).toHaveLength(0);

        fireEvent.click(screen.getByRole('button', { name: en['users.confirmDemote'] }));

        await waitFor(() => expect(h.updates).toHaveLength(1));
        expect(h.updates[0]).toMatchObject({
            table: 'domestik_profiles',
            payload: { is_admin: false },
            id: 'user-3',
        });
    });

    it('um erro do servidor não altera a lista e mostra feedback', async () => {
        h.updateResult = { data: [], error: { message: 'permission denied' } };
        renderPanel();

        await screen.findByText('viewer@domestik.app');
        fireEvent.click(screen.getByRole('button', { name: en['users.promote'] }));

        // Linha continua Viewer (a policy do banco bloqueou ou falhou a rede)
        await waitFor(() => expect(h.updates).toHaveLength(1));
        expect(screen.getByText(en['users.viewer'])).toBeTruthy();
        expect(screen.getByText('viewer@domestik.app')).toBeTruthy();
    });
});

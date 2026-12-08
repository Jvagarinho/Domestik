import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ScopeSelector } from './ScopeSelector';
import { I18nProvider, translations } from '../i18n';
import type { ProfileRow } from '../hooks/useProfiles';

const en = translations.en;

const profiles: ProfileRow[] = [
    { id: 'admin-1', email: 'admin@domestik.app', is_admin: true, created_at: '2026-01-01T00:00:00Z' },
    { id: 'user-2', email: 'viewer@domestik.app', is_admin: false, created_at: '2026-02-01T00:00:00Z' },
    { id: 'user-3', email: null, is_admin: false, created_at: '2026-03-01T00:00:00Z' },
];

const renderSelector = (value: string | null, onChange = vi.fn()) => {
    render(
        <I18nProvider>
            <ScopeSelector profiles={profiles} value={value} onChange={onChange} />
        </I18nProvider>,
    );
    return onChange;
};

beforeEach(() => {
    window.localStorage.setItem('domestik_lang', 'en');
});

describe('ScopeSelector (seletor de âmbito do admin)', () => {
    it('mostra o rótulo e a opção "Todos os utilizadores" selecionada por omissão', () => {
        renderSelector(null);

        expect(screen.getByText(en['scope.label'])).toBeTruthy();
        const select = screen.getByRole('combobox') as HTMLSelectElement;
        expect(select.value).toBe('');
        expect(select.options[0].text).toBe(en['scope.all']);
        expect(select.options).toHaveLength(4); // todos + 3 contas
    });

    it('lista as contas por email (e o id curto quando não há email)', () => {
        renderSelector(null);

        const select = screen.getByRole('combobox') as HTMLSelectElement;
        const labels = Array.from(select.options).map((option) => option.text);
        expect(labels).toContain('admin@domestik.app');
        expect(labels).toContain('viewer@domestik.app');
        expect(labels).toContain('user-3'.slice(0, 8)); // sem email -> id
    });

    it('reflete o âmbito atualmente escolhido', () => {
        renderSelector('user-2');

        expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('user-2');
    });

    it('ao escolher uma conta devolve o id; ao voltar a "todos" devolve null', () => {
        const onChange = renderSelector(null);
        const select = screen.getByRole('combobox');

        fireEvent.change(select, { target: { value: 'user-2' } });
        expect(onChange).toHaveBeenLastCalledWith('user-2');

        fireEvent.change(select, { target: { value: '' } });
        expect(onChange).toHaveBeenLastCalledWith(null);
    });
});

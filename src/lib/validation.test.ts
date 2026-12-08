import { describe, it, expect } from 'vitest';
import { validateAppointment, validateClient, validateService } from './validation';

const validClient = { name: 'Maria Silva', color: '#10B981' };

const validService = {
    date: '2026-12-08',
    client_id: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
    time_worked: 4.5,
    hourly_rate: 25,
    total: 112.5,
};

const validAppointment = {
    date: '2026-12-15',
    time: '09:30',
    title: 'Limpeza semanal',
    notes: 'Chave reservada sob o tapete',
    status: 'pending',
    client_id: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
};

describe('validateClient', () => {
    it('aceita um cliente válido e aplica os defaults', () => {
        const result = validateClient(validClient);
        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data.name).toBe('Maria Silva');
            expect(result.data.color).toBe('#10B981');
            expect(result.data.archived).toBe(false);
        }
    });

    it('remove espaços à volta do nome', () => {
        const result = validateClient({ name: '  Ana Costa  ', color: '#10B981' });
        expect(result.success).toBe(true);
        if (result.success) expect(result.data.name).toBe('Ana Costa');
    });

    it('rejeita nome curto com o código name.min', () => {
        const result = validateClient({ name: 'M', color: '#10B981' });
        expect(result.success).toBe(false);
        if (!result.success) expect(result.errors).toContain('name.min');
    });

    it('rejeita nome com mais de 100 caracteres com o código name.max', () => {
        const result = validateClient({ name: 'x'.repeat(101), color: '#10B981' });
        expect(result.success).toBe(false);
        if (!result.success) expect(result.errors).toContain('name.max');
    });

    it('rejeita cor fora do formato hexadecimal com o código color.format', () => {
        const result = validateClient({ name: 'Maria Silva', color: 'red' });
        expect(result.success).toBe(false);
        if (!result.success) expect(result.errors).toContain('color.format');
    });
});

describe('validateService', () => {
    it('aceita um serviço válido', () => {
        const result = validateService(validService);
        expect(result.success).toBe(true);
        if (result.success) expect(result.data.total).toBe(112.5);
    });

    it('rejeita data fora do formato AAAA-MM-DD com o código service.date', () => {
        const result = validateService({ ...validService, date: '08/12/2026' });
        expect(result.success).toBe(false);
        if (!result.success) expect(result.errors).toContain('service.date');
    });

    it('rejeita client_id que não seja UUID com o código service.client', () => {
        const result = validateService({ ...validService, client_id: 'abc' });
        expect(result.success).toBe(false);
        if (!result.success) expect(result.errors).toContain('service.client');
    });

    it('rejeita menos de 0.5 horas com service.hours.min', () => {
        const result = validateService({ ...validService, time_worked: 0 });
        expect(result.success).toBe(false);
        if (!result.success) expect(result.errors).toContain('service.hours.min');
    });

    it('rejeita mais de 24 horas com service.hours.max', () => {
        const result = validateService({ ...validService, time_worked: 25 });
        expect(result.success).toBe(false);
        if (!result.success) expect(result.errors).toContain('service.hours.max');
    });

    it('rejeita taxa nula ou negativa com service.rate.min', () => {
        const result = validateService({ ...validService, hourly_rate: 0 });
        expect(result.success).toBe(false);
        if (!result.success) expect(result.errors).toContain('service.rate.min');
    });

    it('rejeita taxa absurda com service.rate.max', () => {
        const result = validateService({ ...validService, hourly_rate: 5000 });
        expect(result.success).toBe(false);
        if (!result.success) expect(result.errors).toContain('service.rate.max');
    });

    it('rejeita total negativo com service.total', () => {
        const result = validateService({ ...validService, total: -10 });
        expect(result.success).toBe(false);
        if (!result.success) expect(result.errors).toContain('service.total');
    });

    it('acumula vários erros de uma vez', () => {
        const result = validateService({
            ...validService,
            date: 'x',
            client_id: 'y',
            time_worked: 99,
        });
        expect(result.success).toBe(false);
        if (!result.success) expect(result.errors.length).toBeGreaterThanOrEqual(3);
    });
});

describe('validateAppointment', () => {
    it('aceita um compromisso válido', () => {
        const result = validateAppointment(validAppointment);
        expect(result.success).toBe(true);
        if (result.success) expect(result.data.title).toBe('Limpeza semanal');
    });

    it('aplica o estado pendente por omissão', () => {
        const withoutStatus = {
            date: validAppointment.date,
            time: validAppointment.time,
            title: validAppointment.title,
            notes: validAppointment.notes,
            client_id: validAppointment.client_id,
        };
        const result = validateAppointment(withoutStatus);
        expect(result.success).toBe(true);
        if (result.success) expect(result.data.status).toBe('pending');
    });

    it('aceita hora e observações vazias (opcionais)', () => {
        const result = validateAppointment({ ...validAppointment, time: null, notes: null });
        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data.time).toBeNull();
            expect(result.data.notes).toBeNull();
        }
    });

    it('rejeita data fora do formato AAAA-MM-DD com appointment.date', () => {
        const result = validateAppointment({ ...validAppointment, date: '15/12/2026' });
        expect(result.success).toBe(false);
        if (!result.success) expect(result.errors).toContain('appointment.date');
    });

    it('rejeita hora fora do formato HH:MM com appointment.time', () => {
        const result = validateAppointment({ ...validAppointment, time: '9h30' });
        expect(result.success).toBe(false);
        if (!result.success) expect(result.errors).toContain('appointment.time');
    });

    it('rejeita título curto com appointment.title.min', () => {
        const result = validateAppointment({ ...validAppointment, title: 'A' });
        expect(result.success).toBe(false);
        if (!result.success) expect(result.errors).toContain('appointment.title.min');
    });

    it('rejeita título longo com appointment.title.max', () => {
        const result = validateAppointment({ ...validAppointment, title: 'x'.repeat(121) });
        expect(result.success).toBe(false);
        if (!result.success) expect(result.errors).toContain('appointment.title.max');
    });

    it('rejeita observações longas com appointment.notes.max', () => {
        const result = validateAppointment({ ...validAppointment, notes: 'x'.repeat(501) });
        expect(result.success).toBe(false);
        if (!result.success) expect(result.errors).toContain('appointment.notes.max');
    });

    it('rejeita client_id que não seja UUID com appointment.client', () => {
        const result = validateAppointment({ ...validAppointment, client_id: 'abc' });
        expect(result.success).toBe(false);
        if (!result.success) expect(result.errors).toContain('appointment.client');
    });

    it('rejeita estado desconhecido com appointment.status', () => {
        const result = validateAppointment({ ...validAppointment, status: 'done' });
        expect(result.success).toBe(false);
        if (!result.success) expect(result.errors).toContain('appointment.status');
    });
});

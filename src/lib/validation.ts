import { z } from 'zod';

// Client Schema
// NOTA: as mensagens são CÓDIGOS estáveis (ex.: 'name.min') - as frases
// visíveis ao utilizador são traduzidas em src/i18n.tsx (validation.*)
export const clientSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string()
    .min(2, 'name.min')
    .max(100, 'name.max')
    .trim(),
  color: z.string()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'color.format')
    .default('#10B981'),
  archived: z.boolean().default(false),
  created_at: z.string().datetime().optional(),
});

export type ClientInput = z.infer<typeof clientSchema>;

// Service Schema
export const serviceSchema = z.object({
  id: z.string().uuid().optional(),
  date: z.string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'service.date'),
  client_id: z.string().uuid('service.client'),
  time_worked: z.number()
    .min(0.5, 'service.hours.min')
    .max(24, 'service.hours.max'),
  hourly_rate: z.number()
    .min(0.01, 'service.rate.min')
    .max(1000, 'service.rate.max'),
  total: z.number()
    .min(0, 'service.total'),
  created_at: z.string().datetime().optional(),
});

export type ServiceInput = z.infer<typeof serviceSchema>;

// Appointment Schema
// NOTA: as mensagens são CÓDIGOS estáveis (ex.: 'appointment.date') - as frases
// visíveis ao utilizador são traduzidas em src/i18n.tsx (validation.*)
export const APPOINTMENT_STATUSES = ['pending', 'confirmed', 'cancelled'] as const;

export const appointmentSchema = z.object({
  id: z.string().uuid().optional(),
  date: z.string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'appointment.date'),
  time: z.string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'appointment.time')
    .nullish(),
  title: z.string()
    .min(2, 'appointment.title.min')
    .max(120, 'appointment.title.max')
    .trim(),
  notes: z.string()
    .max(500, 'appointment.notes.max')
    .trim()
    .nullish(),
  status: z.enum(APPOINTMENT_STATUSES, { error: 'appointment.status' })
    .default('pending'),
  client_id: z.string().uuid('appointment.client'),
  created_at: z.string().datetime().optional(),
});

export type AppointmentInput = z.infer<typeof appointmentSchema>;

// Validation helper functions
export function validateClient(data: unknown): { success: true; data: ClientInput } | { success: false; errors: string[] } {
  const result = clientSchema.safeParse(data);
  if (result.success) {
    return { success: true, data: result.data };
  }
  return { 
    success: false, 
    errors: result.error.issues.map((issue: { message: string }) => issue.message) 
  };
}

export function validateService(data: unknown): { success: true; data: ServiceInput } | { success: false; errors: string[] } {
  const result = serviceSchema.safeParse(data);
  if (result.success) {
    return { success: true, data: result.data };
  }
  return { 
    success: false, 
    errors: result.error.issues.map((issue: { message: string }) => issue.message) 
  };
}

export function validateAppointment(data: unknown): { success: true; data: AppointmentInput } | { success: false; errors: string[] } {
  const result = appointmentSchema.safeParse(data);
  if (result.success) {
    return { success: true, data: result.data };
  }
  return {
    success: false,
    errors: result.error.issues.map((issue: { message: string }) => issue.message)
  };
}

export interface Client {
    id: string;
    name: string;
    color: string;
    created_at?: string;
    archived?: boolean;
    /** Dono do registo (o admin pode ver/editar os de todos os utilizadores) */
    user_id?: string;
}

export interface Service {
    id: string;
    date: string;
    client_id: string;
    time_worked: number;
    hourly_rate: number;
    total: number;
    created_at?: string;
    client?: Client;
    /** Dono do registo (o admin pode ver/editar os de todos os utilizadores) */
    user_id?: string;
}

/** Estado de um compromisso: o cliente cria em "pending" e só o admin confirma */
export type AppointmentStatus = 'pending' | 'confirmed' | 'cancelled';

export interface Appointment {
    id: string;
    date: string;
    /** HH:MM - opcional (compromisso sem hora definida) */
    time?: string | null;
    title: string;
    notes?: string | null;
    status: AppointmentStatus;
    client_id: string;
    created_at?: string;
    client?: Client;
    /** Dono do registo (o admin pode ver/editar os de todos os utilizadores) */
    user_id?: string;
}

export interface DashboardStats {
    monthlyEarnings: number;
    totalHours: number;
    serviceCount: number;
}

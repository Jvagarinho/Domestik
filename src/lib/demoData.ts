import type { Appointment, AppointmentStatus, Client, Service } from '../types';

// Demo clients
export const demoClients: Client[] = [
  { id: 'demo-1', name: 'Maria Silva', color: '#FF6B6B', archived: false, created_at: new Date().toISOString() },
  { id: 'demo-2', name: 'João Pereira', color: '#4ECDC4', archived: false, created_at: new Date().toISOString() },
  { id: 'demo-3', name: 'Ana Costa', color: '#45B7D1', archived: false, created_at: new Date().toISOString() },
  { id: 'demo-4', name: 'Carlos Santos', color: '#96CEB4', archived: false, created_at: new Date().toISOString() },
  { id: 'demo-5', name: 'Fernanda Lima', color: '#FECA57', archived: false, created_at: new Date().toISOString() },
];

// Generate demo services from January up to the current month (inclusive).
// The range is computed from "today" at generation time, so clicking DEMO in
// any month always shows data for that month - never a fixed cut-off month
// and never future dates within the current month.
export function generateDemoServices(): Service[] {
  const services: Service[] = [];
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0 = January
  const hourlyRates = [20, 22, 25, 18, 23];

  // Generate services for each client
  demoClients.forEach((client, clientIndex) => {
    // 3-8 services per month, from January to the current month
    for (let month = 0; month <= currentMonth; month++) {
      const servicesCount = 3 + Math.floor(Math.random() * 6);
      // In the current month, don't invent services for days still to come
      const maxDay = month === currentMonth ? Math.max(1, now.getDate()) : 28;

      for (let i = 0; i < servicesCount; i++) {
        const day = 1 + Math.floor(Math.random() * maxDay);
        const hours = 2 + Math.floor(Math.random() * 6);
        const rate = hourlyRates[clientIndex % hourlyRates.length];

        services.push({
          id: `demo-service-${client.id}-${currentYear}-${month}-${i}`,
          date: `${currentYear}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
          client_id: client.id,
          time_worked: hours,
          hourly_rate: rate,
          total: hours * rate,
          created_at: new Date().toISOString(),
          client: client,
        });
      }
    }
  });

  // Sort by date descending
  return services.sort((a, b) => b.date.localeCompare(a.date));
}

export const demoServices = generateDemoServices();

// Generate demo appointments around the current month (and the next one)
export function generateDemoAppointments(): Appointment[] {
  const appointments: Appointment[] = [];
  const now = new Date();
  const subjects = [
    'Limpeza geral',
    'Passar a roupa',
    'Compra semanal',
    'Limpeza de quartos',
    'Organização de armários',
  ];
  const statuses: AppointmentStatus[] = ['pending', 'confirmed', 'confirmed', 'cancelled'];
  const pad = (value: number) => String(value).padStart(2, '0');

  for (let i = 0; i < 10; i++) {
    const client = demoClients[i % demoClients.length];
    // Os dois últimos caem no mês seguinte para mostrar a navegação de mês
    const date = new Date(now.getFullYear(), now.getMonth() + (i >= 8 ? 1 : 0), 1 + Math.floor(Math.random() * 28));
    const hour = 8 + Math.floor(Math.random() * 9);

    appointments.push({
      id: `demo-appointment-${i}`,
      date: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
      time: `${pad(hour)}:${Math.random() < 0.5 ? '00' : '30'}`,
      title: subjects[i % subjects.length],
      notes: i % 3 === 0 ? 'Chave reservada sob o tapete da entrada' : null,
      status: statuses[i % statuses.length],
      client_id: client.id,
      client,
      created_at: now.toISOString(),
    });
  }

  return appointments.sort((a, b) => a.date.localeCompare(b.date));
}

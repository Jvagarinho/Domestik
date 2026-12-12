import { useState, useEffect } from 'react';
import { Users, LogOut, LayoutDashboard, BarChart3, Play, Square, UserCog, CalendarClock } from 'lucide-react';
import { useClients, useServices, useAppointments } from './hooks/useData';
import { Dashboard } from './components/Dashboard';
import { DashboardAdvanced } from './components/DashboardAdvanced';
import { ServiceHistory } from './components/ServiceHistory';
import { Appointments } from './components/Appointments';
import { Modal } from './components/Modal';
import { ServiceForm } from './components/ServiceForm';
import { AppointmentForm } from './components/AppointmentForm';
import { ClientForm } from './components/ClientForm';
import { UsersAdmin } from './components/UsersAdmin';
import { ScopeSelector } from './components/ScopeSelector';
import { LinkAccountModal } from './components/LinkAccountModal';
import { useProfiles } from './hooks/useProfiles';
import { applyScope, clientOwner } from './lib/scope';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { Login } from './components/Login';
import { MonthSelector } from './components/MonthSelector';
import { startOfMonth, endOfMonth, startOfYear, endOfYear, format } from 'date-fns';
import type { Appointment, AppointmentStatus, Service, Client } from './types';
import { isSupabaseConfigured } from './lib/supabase';
import { I18nProvider, useI18n } from './i18n';
import { ToastProvider, useToast } from './hooks/useToast';
import { Loading, CardSkeleton, DashboardSkeleton } from './components/Loading';
import { useConfirmModal } from './components/ConfirmModal';
import { demoClients, generateDemoServices, generateDemoAppointments } from './lib/demoData';

function AppContent() {
  const { clients, loading: clientsLoading, addClient, updateClient, archiveClient, linkClientAccount } = useClients();
  const { services, loading: servicesLoading, addService, updateService, deleteService, fetchServices, refreshServices } = useServices();
  const { appointments, loading: appointmentsLoading, addAppointment, updateAppointment, deleteAppointment, fetchAppointments } = useAppointments();
  const { user, isAdmin, signOut, loading } = useAuth();
  const { t, language, setLanguage } = useI18n();
  const { success, error } = useToast();
  const { confirm, ConfirmModal } = useConfirmModal();
  const [selectedDate, setSelectedDate] = useState(new Date());

  const [isServiceModalOpen, setIsServiceModalOpen] = useState(false);
  const [isAppointmentModalOpen, setIsAppointmentModalOpen] = useState(false);
  const [isClientModalOpen, setIsClientModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | undefined>(undefined);
  const [activePage, setActivePage] = useState<'dashboard' | 'clients' | 'charts' | 'users' | 'appointments'>('dashboard');
  const [editingService, setEditingService] = useState<Service | undefined>(undefined);
  const [editingAppointment, setEditingAppointment] = useState<Appointment | undefined>(undefined);
  const [linkingClient, setLinkingClient] = useState<Client | null>(null);
  const [demoMode, setDemoMode] = useState(false);
  const [demoServices, setDemoServices] = useState<Service[]>([]);
  const [demoAppointments, setDemoAppointments] = useState<Appointment[]>([]);
  // Âmbito de visualização do admin: null = toda a instância (os clientes
  // nunca têm âmbito - os dados deles são sempre só os seus, via RLS)
  const [scopeUserId, setScopeUserId] = useState<string | null>(null);
  // Intervalo de tempo do histórico: 'lastMonth' (mês selecionado, predefinido) ou 'all' (todos)
  const [historyTimeRange, setHistoryTimeRange] = useState<'lastMonth' | 'all'>('lastMonth');
  const { profiles } = useProfiles({ enabled: isAdmin && !demoMode });
  const currencySymbol = language === 'pt' ? '€' : '$';

  // Initialize demo services and appointments
  useEffect(() => {
    setDemoServices(generateDemoServices());
    setDemoAppointments(generateDemoAppointments());
  }, []);

  // Use demo data when in demo mode (o âmbito é reposto ao ativar o demo)
  const displayClients = applyScope(demoMode ? demoClients : clients, scopeUserId);
  const displayServices = applyScope(demoMode ? demoServices : services, scopeUserId);
  const displayAppointments = applyScope(demoMode ? demoAppointments : appointments, scopeUserId);
  const displayLoading = demoMode ? false : (servicesLoading || clientsLoading);

  // Um utilizador sem cliente associado vê apenas o modo somente leitura
  const hasOwnClient = !!user && displayClients.some((c) => c.user_id === user.id);

  // O seletor de âmbito só faz sentido para admins com mais do que uma conta
  const showScope = isAdmin && !demoMode && activePage !== 'users' && profiles.length > 1;

  // Se a conta com o âmbito escolhido desaparecer, voltar a "todos"
  useEffect(() => {
    if (scopeUserId && !profiles.some((profile) => profile.id === scopeUserId)) {
      setScopeUserId(null);
    }
  }, [profiles, scopeUserId]);

  // Um único efeito controla o carregamento: o período depende da página
  // ativa (mês na visão geral, ano nos gráficos) e da data selecionada.
  useEffect(() => {
    if (!user || demoMode) return;

    const isCharts = activePage === 'charts';
    const start = format(isCharts ? startOfYear(selectedDate) : startOfMonth(selectedDate), 'yyyy-MM-dd');
    const end = format(isCharts ? endOfYear(selectedDate) : endOfMonth(selectedDate), 'yyyy-MM-dd');

    fetchServices(undefined, start, end);
  }, [user, demoMode, activePage, selectedDate, fetchServices]);

  // Compromissos: só são precisos na página Agenda (mês selecionado)
  useEffect(() => {
    if (!user || demoMode || activePage !== 'appointments') return;

    const start = format(startOfMonth(selectedDate), 'yyyy-MM-dd');
    const end = format(endOfMonth(selectedDate), 'yyyy-MM-dd');

    fetchAppointments(undefined, start, end);
  }, [user, demoMode, activePage, selectedDate, fetchAppointments]);

  const handleEditService = (service: Service) => {
    setEditingService(service);
    setIsServiceModalOpen(true);
  };

  const handleCloseServiceModal = () => {
    setIsServiceModalOpen(false);
    setEditingService(undefined);
  };

  const handleEditAppointment = (appointment: Appointment) => {
    setEditingAppointment(appointment);
    setIsAppointmentModalOpen(true);
  };

  const handleCloseAppointmentModal = () => {
    setIsAppointmentModalOpen(false);
    setEditingAppointment(undefined);
  };

  const handleOpenNewAppointment = () => {
    setEditingAppointment(undefined);
    setIsAppointmentModalOpen(true);
  };

  // Quem pode agendar: o admin (em qualquer cliente) e a conta de um cliente
  // associado (nos compromissos dela). Em modo demo ninguém escreve.
  const canManageAppointments = !demoMode && (isAdmin || displayClients.some(c => c.user_id === user?.id));

  const handleOpenNewClient = () => {
    setEditingClient(undefined);
    setIsClientModalOpen(true);
  };

  const handleEditClient = (client: Client) => {
    setEditingClient(client);
    setIsClientModalOpen(true);
  };

  const handleArchiveClient = async (client: Client) => {
    const confirmed = await confirm({
      title: t('clients.archivePrefix'),
      message: `${t('clients.archivePrefix')} ${client.name}?`,
      variant: 'warning',
      confirmText: t('clients.archivePrefix'),
    });
    if (!confirmed) return;
    const result = await archiveClient(client.id);
    if (result.success) {
      success(t('toast.clientArchived'));
    } else {
      error(t('toast.error'));
    }
  };

  // Associa/desassocia o cliente a uma conta registada. Em caso de sucesso
  // fecha o modal e recarrega os serviços (mudaram de dono no banco).
  const handleLinkAccount = async (clientId: string, accountId: string | null) => {
    const result = await linkClientAccount(clientId, accountId);
    if (result.success) {
      success(accountId ? t('link.linked') : t('link.unlinked'));
      setLinkingClient(null);
      await refreshServices();
    } else {
      error(result.error ?? t('link.errorGeneric'));
    }
    return result;
  };

  if (loading) {
    return <Loading fullScreen size="lg" text={t('app.loading')} />;
  }

  if (!user) {
    return <Login />;
  }

  return (
    <div className="container animate-fade-in">
      <header className="page-header" style={{ padding: '24px 0', marginBottom: '12px' }}>
        <div>
          <h1 style={{ fontSize: '1.85rem', color: '#2F4F4F', letterSpacing: '-0.02em' }}>Domestik</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
            {t('app.welcomePrefix')} <strong>{user.email?.split('@')[0]}</strong>!
            {demoMode && (
              <span style={{
                marginLeft: '8px',
                padding: '2px 8px',
                background: '#F59E0B',
                color: 'white',
                borderRadius: '4px',
                fontSize: '0.75rem',
                fontWeight: 600
              }}>
                DEMO
              </span>
            )}
          </p>
        </div>
        <div className="page-header-actions">
          <button
            onClick={() => setLanguage(language === 'pt' ? 'en' : 'pt')}
            style={{
              background: 'var(--white)',
              border: '1px solid #E5E7EB',
              color: 'var(--text-main)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '0.9rem',
              fontWeight: 500,
              padding: '10px 16px',
              borderRadius: '12px',
              boxShadow: 'var(--shadow-soft)'
            }}
            aria-label={language === 'pt' ? 'Mudar para inglês' : 'Switch to Portuguese'}
          >
            {language === 'pt' ? 'EN' : 'PT'}
          </button>
          <button
            onClick={() => {
              const next = !demoMode;
              setDemoMode(next);
              // Em modo demo não existe Users nem âmbito - repor o estado
              if (next) {
                setActivePage('dashboard');
                setScopeUserId(null);
              }
            }}
            style={{
              background: demoMode ? '#F59E0B' : 'var(--white)',
              border: '1px solid #E5E7EB',
              color: demoMode ? 'white' : 'var(--text-main)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '0.9rem',
              fontWeight: 500,
              padding: '10px 16px',
              borderRadius: '12px',
              boxShadow: 'var(--shadow-soft)'
            }}
            title={demoMode ? 'Sair do modo demo' : 'Ativar modo demo'}
          >
            {demoMode ? <Square size={18} /> : <Play size={18} />}
            <span style={{ marginLeft: '6px' }}>Demo</span>
          </button>
          <button
            onClick={() => signOut()}
            style={{
              background: 'var(--white)',
              border: '1px solid #E5E7EB',
              color: 'var(--text-main)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '0.9rem',
              fontWeight: 500,
              padding: '10px 16px',
              borderRadius: '12px',
              boxShadow: 'var(--shadow-soft)'
            }}
          >
            <LogOut size={18} style={{ marginRight: '8px' }} />
            {t('header.signOut')}
          </button>
        </div>
      </header>

      <>
          <div className="desktop-tabs">
            <button
              onClick={() => setActivePage('dashboard')}
              style={{
                flex: 1,
                padding: '10px 0',
                borderRadius: '999px',
                border: '1px solid #E5E7EB',
                background: activePage === 'dashboard' ? 'var(--text-main)' : 'var(--white)',
                color: activePage === 'dashboard' ? 'white' : 'var(--text-main)',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              {t('nav.overview')}
            </button>
            <button
              onClick={() => setActivePage('clients')}
              style={{
                flex: 1,
                padding: '10px 0',
                borderRadius: '999px',
                border: '1px solid #E5E7EB',
                background: activePage === 'clients' ? 'var(--text-main)' : 'var(--white)',
                color: activePage === 'clients' ? 'white' : 'var(--text-main)',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              {t('nav.clients')}
            </button>
            <button
              onClick={() => setActivePage('charts')}
              style={{
                flex: 1,
                padding: '10px 0',
                borderRadius: '999px',
                border: '1px solid #E5E7EB',
                background: activePage === 'charts' ? 'var(--text-main)' : 'var(--white)',
                color: activePage === 'charts' ? 'white' : 'var(--text-main)',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              {t('nav.charts')}
            </button>
            <button
              onClick={() => setActivePage('appointments')}
              style={{
                flex: 1,
                padding: '10px 0',
                borderRadius: '999px',
                border: '1px solid #E5E7EB',
                background: activePage === 'appointments' ? 'var(--text-main)' : 'var(--white)',
                color: activePage === 'appointments' ? 'white' : 'var(--text-main)',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              {t('nav.appointments')}
            </button>
            {isAdmin && !demoMode && (
            <button
              onClick={() => setActivePage('users')}
              style={{
                flex: 1,
                padding: '10px 0',
                borderRadius: '999px',
                border: '1px solid #E5E7EB',
                background: activePage === 'users' ? 'var(--text-main)' : 'var(--white)',
                color: activePage === 'users' ? 'white' : 'var(--text-main)',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              {t('nav.users')}
            </button>
            )}
          </div>

          <div className="bottom-nav">
            <button
              className={`bottom-nav-item ${activePage === 'dashboard' ? 'active' : ''}`}
              onClick={() => setActivePage('dashboard')}
            >
              <LayoutDashboard size={24} />
              <span>{t('nav.overview')}</span>
            </button>
            <button
              className={`bottom-nav-item ${activePage === 'clients' ? 'active' : ''}`}
              onClick={() => setActivePage('clients')}
            >
              <Users size={24} />
              <span>{t('nav.clients')}</span>
            </button>
            <button
              className={`bottom-nav-item ${activePage === 'charts' ? 'active' : ''}`}
              onClick={() => setActivePage('charts')}
            >
              <BarChart3 size={24} />
              <span>{t('nav.charts')}</span>
            </button>
            <button
              className={`bottom-nav-item ${activePage === 'appointments' ? 'active' : ''}`}
              onClick={() => setActivePage('appointments')}
            >
              <CalendarClock size={24} />
              <span>{t('nav.appointments')}</span>
            </button>
            {isAdmin && !demoMode && (
            <button
              className={`bottom-nav-item ${activePage === 'users' ? 'active' : ''}`}
              onClick={() => setActivePage('users')}
            >
              <UserCog size={24} />
              <span>{t('nav.users')}</span>
            </button>
            )}
          </div>
      </>

      <MonthSelector selectedDate={selectedDate} onChange={setSelectedDate} />

      {showScope && (
        <div style={{ marginBottom: '16px' }}>
          <ScopeSelector
            profiles={profiles}
            value={scopeUserId}
            onChange={setScopeUserId}
          />
        </div>
      )}

      {activePage === 'dashboard' && (
        <>
          {displayLoading ? <DashboardSkeleton /> : <Dashboard services={displayServices} />}

          {!isAdmin && !hasOwnClient && (
        <div className="card" style={{ marginBottom: '24px', background: '#F0F9FF', border: '1px solid #BAE6FD', display: 'flex', gap: '12px', alignItems: 'center' }}>
          <div style={{ padding: '10px', background: '#7DD3FC', borderRadius: '10px', color: 'white' }}>
            <Users size={20} />
          </div>
          <div>
            <p style={{ fontWeight: 600, color: '#0369A1', fontSize: '0.95rem' }}>{t('viewOnly.title')}</p>
            <p style={{ color: '#075985', fontSize: '0.85rem' }}>{t('viewOnly.description')}</p>
          </div>
        </div>
          )}

          {isAdmin && !demoMode && (
        <div style={{ marginBottom: '24px', display: 'flex', gap: '12px' }}>
          <button
            onClick={handleOpenNewClient}
            className="card"
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              padding: '16px',
              background: 'var(--white)',
              color: 'var(--text-main)',
              fontWeight: 600,
              cursor: 'pointer',
              border: '2px dashed var(--secondary-sky)'
            }}
          >
            <Users size={22} color="var(--primary-indigo)" />
            {t('dashboard.addNewClient')}
          </button>
        </div>
          )}

          <ServiceHistory
            services={displayServices}
            clients={displayClients}
            onDelete={isAdmin && !demoMode ? deleteService : undefined}
            onEdit={isAdmin && !demoMode ? handleEditService : undefined}
            onAdd={isAdmin && !demoMode ? () => setIsServiceModalOpen(true) : undefined}
            selectedDate={selectedDate}
            timeRange={historyTimeRange}
            onTimeRangeChange={setHistoryTimeRange}
          />
        </>
      )}

      {activePage === 'clients' && (
        <div className="card" style={{ marginBottom: '24px' }}>
          <div className="page-header" style={{ marginBottom: '16px' }}>
            <div>
              <h2 style={{ fontSize: '1.1rem' }}>{t('clients.title')}</h2>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{t('clients.subtitle')}</p>
            </div>
            {!demoMode && isAdmin && (
            <button
              onClick={handleOpenNewClient}
              style={{
                padding: '8px 12px',
                borderRadius: '999px',
                border: '1px solid #E5E7EB',
                background: 'var(--white)',
                cursor: 'pointer',
                fontSize: '0.85rem',
                fontWeight: 500
              }}
            >
              {t('clients.addButton')}
            </button>
            )}
          </div>
          {displayLoading ? (
            <CardSkeleton count={5} />
          ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {displayClients.map((client) => {
              const stats = displayServices.reduce(
                (acc, s) => s.client_id === client.id
                  ? {
                      total: acc.total + s.total,
                      hours: acc.hours + s.time_worked,
                      count: acc.count + 1
                    }
                  : acc,
                { total: 0, hours: 0, count: 0 }
              );

              return (
                <div key={client.id} className="card" style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                  <div style={{ width: '32px', height: '32px', borderRadius: '999px', background: client.color, flexShrink: 0 }} />
                  <div style={{ flex: '1 1 180px', minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', gap: '8px' }}>
                      <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>{client.name}</span>
                      <span style={{ fontWeight: 700, flexShrink: 0 }}>
                        {currencySymbol}
                        {stats.total.toFixed(2)}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      <span>
                        {stats.count} {t('clients.stats.servicesSuffix')}
                      </span>
                      <span>
                        {stats.hours}
                        {t('clients.stats.hoursSuffix')}
                      </span>
                    </div>
                  </div>
                  {!demoMode && isAdmin && (
                    <div style={{ display: 'flex', gap: '6px', marginLeft: 'auto', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      <button
                        onClick={() => setLinkingClient(client)}
                        title={t('link.title')}
                        style={{ padding: '6px 10px', fontSize: '0.8rem', borderRadius: '999px', border: '1px solid #BAE6FD', background: '#F0F9FF', color: '#0369A1', cursor: 'pointer' }}
                      >
                        {t('link.button')}
                      </button>
                      <button
                        onClick={() => handleEditClient(client)}
                        style={{ padding: '6px 10px', fontSize: '0.8rem', borderRadius: '999px', border: '1px solid #E5E7EB', background: 'var(--white)', cursor: 'pointer' }}
                      >
                        {t('clients.editButton')}
                      </button>
                      <button
                        onClick={() => handleArchiveClient(client)}
                        style={{ padding: '6px 10px', fontSize: '0.8rem', borderRadius: '999px', border: '1px solid #FCA5A5', background: '#FEF2F2', color: '#B91C1C', cursor: 'pointer' }}
                      >
                        {t('clients.archiveButton')}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
            {displayClients.length === 0 && (
              <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                {t('clients.empty')}
              </div>
            )}
          </div>
          )}
        </div>
      )}

      {activePage === 'charts' && (
        <div style={{ marginBottom: '24px' }}>
          {displayLoading ? <DashboardSkeleton /> : <DashboardAdvanced services={displayServices} year={selectedDate.getFullYear()} />}
        </div>
      )}

      {activePage === 'appointments' && (
        <div style={{ marginBottom: '24px' }}>
          {/* Em modo demo não há query - os dados são gerados localmente */}
          {!demoMode && appointmentsLoading ? (
            <DashboardSkeleton />
          ) : (
            <Appointments
              appointments={displayAppointments}
              clients={displayClients}
              onAdd={canManageAppointments ? handleOpenNewAppointment : undefined}
              onEdit={canManageAppointments ? handleEditAppointment : undefined}
              onDelete={canManageAppointments ? ((appointment) => deleteAppointment(appointment.id)) : undefined}
              onStatusChange={isAdmin && !demoMode ? ((appointment, status: AppointmentStatus) => updateAppointment(appointment.id, { status })) : undefined}
            />
          )}
        </div>
      )}

      {activePage === 'users' && isAdmin && !demoMode && (
        <UsersAdmin />
      )}

      {/* Modals */}
      <Modal
        isOpen={isServiceModalOpen}
        onClose={handleCloseServiceModal}
        title={editingService ? t('modal.service.editTitle') : t('modal.service.newTitle')}
      >
        <ServiceForm
          clients={displayClients}
          initialData={editingService}
          onSave={async (s) => {
            // O serviço pertence à conta dona do cliente escolhido - assim
            // cai sempre na conta certa, com ou sem âmbito selecionado
            const owner = clientOwner(displayClients, s.client_id) ?? scopeUserId ?? undefined;
            const result = editingService
              ? await updateService(editingService.id, s)
              : await addService(s, owner);

            if (!result.success) {
              throw new Error(result.error);
            }
          }}
          onClose={handleCloseServiceModal}
        />
      </Modal>

      <Modal
        isOpen={isAppointmentModalOpen}
        onClose={handleCloseAppointmentModal}
        title={editingAppointment ? t('modal.appointment.editTitle') : t('modal.appointment.newTitle')}
      >
        <AppointmentForm
          clients={displayClients}
          initialData={editingAppointment}
          isAdmin={isAdmin && !demoMode}
          onSave={async (a) => {
            // O compromisso pertence à conta dona do cliente escolhido - assim
            // o cliente associado vê logo o compromisso como seu
            const owner = clientOwner(displayClients, a.client_id) ?? scopeUserId ?? undefined;
            const result = editingAppointment
              ? await updateAppointment(editingAppointment.id, a)
              : await addAppointment(a, owner);

            if (!result.success) {
              throw new Error(result.error);
            }
          }}
          onClose={handleCloseAppointmentModal}
        />
      </Modal>

      <Modal
        isOpen={isClientModalOpen}
        onClose={() => setIsClientModalOpen(false)}
        title={editingClient ? t('modal.client.editTitle') : t('modal.client.newTitle')}
      >
        <ClientForm
          initialClient={editingClient}
          onSave={async (n, c) => {
            if (editingClient) {
              const result = await updateClient(editingClient.id, { name: n, color: c });
              if (!result.success) {
                throw new Error(result.error);
              }
            } else {
              // Com um utilizador no âmbito, o cliente fica dessa conta
              const result = await addClient(n, c, scopeUserId ?? undefined);
              if (!result.success) {
                throw new Error(result.error);
              }
            }
          }}
          onClose={() => setIsClientModalOpen(false)}
        />
      </Modal>

      <ConfirmModal />

      <LinkAccountModal
        isOpen={linkingClient !== null}
        onClose={() => setLinkingClient(null)}
        client={linkingClient}
        profiles={profiles}
        clients={clients}
        currentUserId={user.id}
        onLink={handleLinkAccount}
      />

      {/* Footer */}
      <footer style={{
        marginTop: '40px',
        padding: '24px 0',
        borderTop: '1px solid #E5E7EB',
        textAlign: 'center',
        color: '#6B7280',
        fontSize: '0.875rem'
      }}>
        <p style={{ margin: '0 0 8px 0' }}>
          © {new Date().getFullYear()} IterioTech by Jorge Vagarinho. All rights reserved.
        </p>
        <p style={{ margin: '0 0 8px 0', fontStyle: 'italic' }}>
          Building the future of application development, one iteration at a time.
        </p>
        <a 
          href="https://iteriotech.com" 
          target="_blank" 
          rel="noopener noreferrer"
          style={{
            color: '#3B82F6',
            textDecoration: 'none',
            fontWeight: 500
          }}
        >
          iteriotech.com
        </a>
      </footer>
    </div>
  );
}

function RootApp() {
  const { t } = useI18n();

  if (!isSupabaseConfigured) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#f9f9f9'
        }}
      >
        <div
          style={{
            background: 'white',
            padding: '32px',
            borderRadius: '16px',
            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
            maxWidth: '500px',
            width: '90%'
          }}
        >
          <h1 style={{ color: '#ef4444', marginBottom: '16px', fontSize: '1.5rem' }}>{t('config.missingTitle')}</h1>
          <p style={{ color: '#4b5563', marginBottom: '16px', lineHeight: 1.5 }}>
            {t('config.missingBody')}
          </p>
          <div
            style={{
              background: '#f3f4f6',
              padding: '16px',
              borderRadius: '8px',
              marginBottom: '24px',
              fontFamily: 'monospace',
              fontSize: '0.9rem',
              overflowX: 'auto'
            }}
          >
            VITE_SUPABASE_URL=...<br />
            VITE_SUPABASE_ANON_KEY=...
          </div>
          <p style={{ color: '#6b7280', fontSize: '0.9rem' }}>
            {t('config.missingFooter')}
          </p>
        </div>
      </div>
    );
  }

  return (
    <ToastProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ToastProvider>
  );
}

function App() {
  return (
    <I18nProvider>
      <RootApp />
    </I18nProvider>
  );
}

export default App;

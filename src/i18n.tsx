import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
// Exportado para os testes garantirem paridade EN/PT (ver i18n.test.ts)
export const translations = {
  en: {
    'app.loading': 'Initializing Domestik...',
    'app.welcomePrefix': 'Welcome back,',
    'nav.overview': 'Overview',
    'nav.clients': 'Clients',
    'nav.charts': 'Charts',
    'nav.users': 'Users',
    'viewOnly.title': 'View-Only Mode',
    'viewOnly.description': 'Read-only access: you can view your own services and clients. Ask the administrator to make changes.',
    'scope.label': 'User:',
    'scope.all': 'All users',
    'users.title': 'User Accounts',
    'users.subtitle': 'Approve or revoke admin access for each account',
    'users.admin': 'Admin',
    'users.viewer': 'Viewer',
    'users.you': 'You',
    'users.promote': 'Promote',
    'users.demote': 'Demote',
    'users.empty': 'No accounts found.',
    'users.loadError': 'Could not load accounts.',
    'users.updateError': 'Could not update permissions.',
    'users.updated': 'Permissions updated.',
    'users.confirmDemoteTitle': 'Remove admin access?',
    'users.confirmDemoteBody': 'This account will switch to view-only mode.',
    'users.confirmDemote': 'Remove access',
    'link.button': 'Associate',
    'link.title': 'Associate account',
    'link.description': 'Link this client to an account that has already registered in the app. The client and their services become visible to that account.',
    'link.current': 'Currently associated:',
    'link.notAssociated': 'Not associated',
    'link.selectPlaceholder': 'Choose an account...',
    'link.noAccounts': 'No registered accounts available to associate.',
    'link.unlink': 'Disassociate',
    'link.linked': 'Account associated.',
    'link.unlinked': 'Account disassociated.',
    'link.errorTaken': 'That account is already associated with another client.',
    'link.errorGeneric': 'Could not update the association.',
    'dashboard.addNewClient': 'Add New Client',
    'dashboard.monthlyEarnings': 'MONTHLY EARNINGS',
    'dashboard.totalHours': 'TOTAL HOURS',
    'dashboard.services': 'SERVICES',
    'fab.registerNewDay': 'Register New Day',
    'clients.title': 'Clients',
    'clients.subtitle': 'Totals for the selected month',
    'clients.addButton': '+ Add Client',
    'clients.stats.servicesSuffix': 'services',
    'clients.stats.hoursSuffix': 'h this month',
    'clients.empty': 'No clients yet. Add your first client to get started.',
    'clients.archivePrefix': 'Archive',
    'clients.archiveButton': 'Archive',
    'clients.editButton': 'Edit',
    'modal.service.editTitle': 'Edit Service',
    'modal.service.newTitle': 'Register New Day',
    'modal.client.editTitle': 'Edit Client',
    'modal.client.newTitle': 'Add New Client',
    'config.missingTitle': 'Configuration Missing',
    'config.missingBody':
      'The application is missing Supabase credentials. This usually means the .env file is missing or empty.',
    'config.missingFooter': 'Please verify your setup.',
    'login.title': 'Welcome Back',
    'signup.title': 'Create Account',
    'login.subtitle': 'Enter your credentials to continue',
    'signup.subtitle': 'Join Domestik to start managing your business',
    'login.emailLabel': 'Email Address',
    'login.emailPlaceholder': 'you@example.com',
    'login.passwordLabel': 'Password',
    'login.processing': 'Processing...',
    'login.signIn': 'Sign In',
    'login.signUp': 'Sign Up',
    'login.noAccount': "Don't have an account?",
    'login.haveAccount': 'Already have an account?',
    'login.createOne': 'Create one now',
    'login.signInInstead': 'Sign in instead',
    'login.signupSuccess': 'Registration successful! Please sign in.',
    'login.forgotPassword': 'Forgot your password?',
    'login.resetTitle': 'Reset Password',
    'login.resetSubtitle': 'Enter your email and we will send you a recovery link',
    'login.resetSend': 'Send recovery link',
    'login.resetSent': 'Recovery link sent! Check your email inbox.',
    'login.newPasswordLabel': 'New Password',
    'login.updatePassword': 'Update Password',
    'login.passwordUpdated': 'Password updated successfully. Please sign in.',
    'login.backToSignIn': 'Back to sign in',
    'auth.invalidCredentials': 'Incorrect email or password. Please try again.',
    'auth.emailNotConfirmed': 'Please confirm your email address before signing in.',
    'auth.weakPassword': 'Password must be at least 6 characters.',
    'auth.userExists': 'An account with this email already exists.',
    'auth.rateLimit': 'Too many attempts. Please wait a moment and try again.',
    'auth.generic': 'Authentication failed. Please try again.',
    'clientForm.nameLabel': 'Client Name',
    'clientForm.namePlaceholder': 'e.g. Maria Silva',
    'clientForm.colorLabel': 'Identify with Color',
    'clientForm.saveChanges': 'Save Changes',
    'clientForm.addClient': 'Add Client',
    'clientForm.saving': 'Saving...',
    'history.unknownClient': 'Unknown Client',
    'validation.name.min': 'Name must be at least 2 characters',
    'validation.name.max': 'Name must be less than 100 characters',
    'validation.color.format': 'Invalid color format',
    'validation.service.date': 'Invalid date format (YYYY-MM-DD)',
    'validation.service.client': 'Please select a client',
    'validation.service.hours.min': 'Minimum 0.5 hours',
    'validation.service.hours.max': 'Maximum 24 hours per day',
    'validation.service.rate.min': 'Rate must be greater than 0',
    'validation.service.rate.max': 'Rate seems too high',
    'validation.service.total': 'Total must be positive',
    'serviceForm.selectClientAlert': 'Please select a client',
    'serviceForm.dateLabel': 'Date',
    'serviceForm.clientLabel': 'Client',
    'serviceForm.clientPlaceholder': 'Select a client',
    'serviceForm.hoursLabel': 'Hours',
    'serviceForm.rateLabel': 'Rate ($/hr)',
    'serviceForm.totalLabel': 'Total for the Day',
    'serviceForm.save': 'Save Service',
    'serviceForm.saving': 'Saving...',
    'history.title': 'History',
    'history.allClients': 'All Clients',
    'history.empty': 'Ready to start the day?',
    'history.confirmDelete': 'Are you sure you want to delete this entry?',
    'history.filters': 'Filters',
    'history.filterClient': 'Client',
    'history.fromDate': 'From',
    'history.toDate': 'To',
    'history.minValue': 'Min Value',
    'history.maxValue': 'Max Value',
    'history.sortBy': 'Sort By',
    'history.sortDate': 'Date',
    'history.sortValue': 'Value',
    'history.sortClient': 'Client Name',
    'history.order': 'Order',
    'history.ascending': 'Ascending',
    'history.descending': 'Descending',
    'history.clearFilters': 'Clear All Filters',
    'month.prev': 'Previous Month',
    'month.next': 'Next Month',
    'header.signOut': 'Sign Out',
    'export.button': 'Export',
    'export.title': 'Export Report',
    'export.description': 'Choose a format to export your data',
    'export.excel': 'Excel Spreadsheet (CSV)',
    'export.excelDesc': 'Compatible with Excel, Numbers, and Google Sheets',
    'export.pdf': 'PDF Document',
    'export.pdfDesc': 'Opens the print dialog - choose "Save as PDF"',
    'toast.clientAdded': 'Client added successfully',
    'toast.clientUpdated': 'Client updated successfully',
    'toast.clientArchived': 'Client archived successfully',
    'toast.serviceAdded': 'Service added successfully',
    'toast.serviceUpdated': 'Service updated successfully',
    'toast.serviceDeleted': 'Service deleted successfully',
    'toast.error': 'An error occurred. Please try again.',
    'confirmModal.cancel': 'Cancel',
    'confirmModal.confirm': 'Confirm'
  },
  pt: {
    'app.loading': 'Iniciando o Domestik...',
    'app.welcomePrefix': 'Bem-vindo(a),',
    'nav.overview': 'Visão geral',
    'nav.clients': 'Clientes',
    'nav.charts': 'Gráficos',
    'nav.users': 'Utilizadores',
    'viewOnly.title': 'Modo somente leitura',
    'viewOnly.description': 'Acesso de apenas leitura: pode consultar os seus serviços e clientes. Peça alterações ao administrador.',
    'scope.label': 'Utilizador:',
    'scope.all': 'Todos os utilizadores',
    'users.title': 'Contas de utilizador',
    'users.subtitle': 'Aprove ou revogue o acesso de administrador de cada conta',
    'users.admin': 'Administrador',
    'users.viewer': 'Leitor',
    'users.you': 'Você',
    'users.promote': 'Promover',
    'users.demote': 'Rebaixar',
    'users.empty': 'Nenhuma conta encontrada.',
    'users.loadError': 'Não foi possível carregar as contas.',
    'users.updateError': 'Não foi possível atualizar as permissões.',
    'users.updated': 'Permissões atualizadas.',
    'users.confirmDemoteTitle': 'Remover acesso de administrador?',
    'users.confirmDemoteBody': 'Esta conta passará para o modo somente leitura.',
    'users.confirmDemote': 'Remover acesso',
    'link.button': 'Associar',
    'link.title': 'Associar conta',
    'link.description': 'Ligue este cliente a uma conta que já se registou na app. O cliente e os serviços dele passam a ficar visíveis para essa conta.',
    'link.current': 'Associado atualmente:',
    'link.notAssociated': 'Não associado',
    'link.selectPlaceholder': 'Escolher uma conta...',
    'link.noAccounts': 'Não há contas registadas disponíveis para associar.',
    'link.unlink': 'Desassociar',
    'link.linked': 'Conta associada.',
    'link.unlinked': 'Conta desassociada.',
    'link.errorTaken': 'Essa conta já está associada a outro cliente.',
    'link.errorGeneric': 'Não foi possível atualizar a associação.',
    'dashboard.addNewClient': 'Adicionar cliente',
    'dashboard.monthlyEarnings': 'TOTAL MENSAL',
    'dashboard.totalHours': 'HORAS TOTAIS',
    'dashboard.services': 'SERVIÇOS',
    'fab.registerNewDay': 'Registrar novo dia',
    'clients.title': 'Clientes',
    'clients.subtitle': 'Totais do mês selecionado',
    'clients.addButton': '+ Adicionar cliente',
    'clients.stats.servicesSuffix': 'serviços',
    'clients.stats.hoursSuffix': 'h neste mês',
    'clients.empty': 'Nenhum cliente ainda. Adicione o primeiro para começar.',
    'clients.archivePrefix': 'Arquivar',
    'modal.service.editTitle': 'Editar serviço',
    'modal.service.newTitle': 'Registrar novo dia',
    'modal.client.editTitle': 'Editar cliente',
    'modal.client.newTitle': 'Adicionar novo cliente',
    'config.missingTitle': 'Configuração ausente',
    'config.missingBody':
      'O aplicativo está sem as credenciais do Supabase. Normalmente isso significa que o arquivo .env está ausente ou incompleto.',
    'config.missingFooter': 'Verifique sua configuração.',
    'login.title': 'Bem-vindo de volta',
    'signup.title': 'Criar conta',
    'login.subtitle': 'Informe suas credenciais para continuar',
    'signup.subtitle': 'Use o Domestik para organizar o seu trabalho',
    'login.emailLabel': 'Endereço de e-mail',
    'login.emailPlaceholder': 'voce@exemplo.com',
    'login.passwordLabel': 'Senha',
    'login.processing': 'Processando...',
    'login.signIn': 'Entrar',
    'login.signUp': 'Cadastrar',
    'login.noAccount': 'Ainda não tem uma conta?',
    'login.haveAccount': 'Já tem uma conta?',
    'login.createOne': 'Criar agora',
    'login.signInInstead': 'Entrar em vez disso',
    'login.signupSuccess': 'Cadastro realizado com sucesso! Faça login.',
    'login.forgotPassword': 'Esqueceu a palavra-passe?',
    'login.resetTitle': 'Recuperar palavra-passe',
    'login.resetSubtitle': 'Informe seu e-mail e enviaremos um link de recuperação',
    'login.resetSend': 'Enviar link de recuperação',
    'login.resetSent': 'Link de recuperação enviado! Verifique sua caixa de entrada.',
    'login.newPasswordLabel': 'Nova palavra-passe',
    'login.updatePassword': 'Atualizar palavra-passe',
    'login.passwordUpdated': 'Palavra-passe atualizada com sucesso. Faça login.',
    'login.backToSignIn': 'Voltar ao login',
    'auth.invalidCredentials': 'E-mail ou palavra-passe incorretos. Tente novamente.',
    'auth.emailNotConfirmed': 'Confirme seu endereço de e-mail antes de entrar.',
    'auth.weakPassword': 'A palavra-passe deve ter pelo menos 6 caracteres.',
    'auth.userExists': 'Já existe uma conta com este e-mail.',
    'auth.rateLimit': 'Muitas tentativas. Aguarde um momento e tente novamente.',
    'auth.generic': 'Falha na autenticação. Tente novamente.',
    'clientForm.nameLabel': 'Nome do cliente',
    'clientForm.namePlaceholder': 'ex.: Maria Silva',
    'clientForm.colorLabel': 'Identificar com cor',
    'clientForm.saveChanges': 'Salvar alterações',
    'clientForm.addClient': 'Adicionar cliente',
    'clientForm.saving': 'Salvando...',
    'history.unknownClient': 'Cliente desconhecido',
    'validation.name.min': 'O nome deve ter pelo menos 2 caracteres',
    'validation.name.max': 'O nome deve ter menos de 100 caracteres',
    'validation.color.format': 'Formato de cor inválido',
    'validation.service.date': 'Formato de data inválido (AAAA-MM-DD)',
    'validation.service.client': 'Selecione um cliente',
    'validation.service.hours.min': 'Mínimo de 0,5 horas',
    'validation.service.hours.max': 'Máximo de 24 horas por dia',
    'validation.service.rate.min': 'A taxa deve ser maior que 0',
    'validation.service.rate.max': 'A taxa parece elevada demais',
    'validation.service.total': 'O total deve ser positivo',
    'serviceForm.selectClientAlert': 'Selecione um cliente',
    'serviceForm.dateLabel': 'Data',
    'serviceForm.clientLabel': 'Cliente',
    'serviceForm.clientPlaceholder': 'Selecione um cliente',
    'serviceForm.hoursLabel': 'Horas',
    'serviceForm.rateLabel': 'Valor (€/h)',
    'serviceForm.totalLabel': 'Total do dia',
    'serviceForm.save': 'Salvar serviço',
    'serviceForm.saving': 'Salvando...',
    'history.title': 'Histórico',
    'history.allClients': 'Todos os clientes',
    'history.empty': 'Pronto para começar o dia?',
    'history.confirmDelete': 'Tem certeza de que deseja excluir este registro?',
    'history.filters': 'Filtros',
    'history.filterClient': 'Cliente',
    'history.fromDate': 'De',
    'history.toDate': 'Até',
    'history.minValue': 'Valor Mín.',
    'history.maxValue': 'Valor Máx.',
    'history.sortBy': 'Ordenar Por',
    'history.sortDate': 'Data',
    'history.sortValue': 'Valor',
    'history.sortClient': 'Nome do Cliente',
    'history.order': 'Ordem',
    'history.ascending': 'Crescente',
    'history.descending': 'Decrescente',
    'history.clearFilters': 'Limpar Filtros',
    'clients.archiveButton': 'Arquivar', 
    'clients.editButton': 'Editar',
    'month.prev': 'Mês anterior',
    'month.next': 'Próximo mês',
    'header.signOut': 'Sair',
    'export.button': 'Exportar',
    'export.title': 'Exportar Relatório',
    'export.description': 'Escolha um formato para exportar seus dados',
    'export.excel': 'Planilha Excel (CSV)',
    'export.excelDesc': 'Compatível com Excel, Numbers e Google Sheets',
    'export.pdf': 'Documento PDF',
    'export.pdfDesc': 'Abre o diálogo de impressão - escolha "Guardar como PDF"',
    'toast.clientAdded': 'Cliente adicionado com sucesso',
    'toast.clientUpdated': 'Cliente atualizado com sucesso',
    'toast.clientArchived': 'Cliente arquivado com sucesso',
    'toast.serviceAdded': 'Serviço adicionado com sucesso',
    'toast.serviceUpdated': 'Serviço atualizado com sucesso',
    'toast.serviceDeleted': 'Serviço eliminado com sucesso',
    'toast.error': 'Ocorreu um erro. Tente novamente.',
    'confirmModal.cancel': 'Cancelar',
    'confirmModal.confirm': 'Confirmar'
  }
} as const;

type Language = 'en' | 'pt';
type TranslationKey = keyof typeof translations.en;

interface I18nContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: TranslationKey) => string;
}

const I18nContext = createContext<I18nContextValue | undefined>(undefined);

// Idioma guardado > idioma do navegador (pt-PT, pt-BR, ...) > inglês
function detectLanguage(): Language {
  if (typeof window === 'undefined') return 'en';
  const stored = window.localStorage.getItem('domestik_lang');
  if (stored === 'en' || stored === 'pt') return stored;
  return navigator.language?.toLowerCase().startsWith('pt') ? 'pt' : 'en';
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>(detectLanguage);

  // Mantém o atributo <html lang> sincronizado (acessibilidade e SEO)
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('domestik_lang', lang);
    }
  }, []);

  // Memoizado para que a identidade de `t` só mude quando o idioma mudar -
  // é essencial para poder usá-lo nas dependências de useCallback/useEffect
  const t = useCallback((key: TranslationKey) => {
    const table = translations[language];
    return table[key] ?? translations.en[key];
  }, [language]);

  const value = useMemo(
    () => ({ language, setLanguage, t }),
    [language, setLanguage, t]
  );

  return (
    <I18nContext.Provider value={value}>
      {children}
    </I18nContext.Provider>
  );
}

// Traduz um código de erro de validação (ver src/lib/validation.ts).
// Se o código não tiver tradução, devolve o próprio código.
export function translateValidation(code: string, t: (key: TranslationKey) => string): string {
  return t(`validation.${code}` as TranslationKey) || code;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return ctx;
}

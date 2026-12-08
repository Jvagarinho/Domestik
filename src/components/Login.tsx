import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { LogIn, Lock, Mail, Loader2, UserPlus, KeyRound, ArrowLeft, RefreshCw } from 'lucide-react';
import { useI18n } from '../i18n';

type Mode = 'login' | 'signup' | 'reset' | 'update';

export function Login() {
    const [mode, setMode] = useState<Mode>('login');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);
    const { t } = useI18n();

    // O Supabase emite este evento quando o utilizador clica no link
    // de recuperação enviado por e-mail - nesse caso tem de definir nova palavra-passe
    useEffect(() => {
        const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
            if (event === 'PASSWORD_RECOVERY') {
                setMode('update');
                setError(null);
                setSuccess(null);
            }
        });
        return () => subscription.unsubscribe();
    }, []);

    // Traduz as mensagens mais comuns do Supabase para o idioma ativo
    const mapAuthError = (message: string): string => {
        const m = message.toLowerCase();
        if (m.includes('invalid login credentials')) return t('auth.invalidCredentials');
        if (m.includes('email not confirmed')) return t('auth.emailNotConfirmed');
        if (m.includes('password should be at least') || m.includes('password is too short')) return t('auth.weakPassword');
        if (m.includes('already registered')) return t('auth.userExists');
        if (m.includes('rate limit') || m.includes('too many')) return t('auth.rateLimit');
        return message || t('auth.generic');
    };

    const resetFeedback = () => {
        setError(null);
        setSuccess(null);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        resetFeedback();

        try {
            if (mode === 'reset') {
                const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
                    redirectTo: window.location.origin,
                });
                if (resetError) {
                    setError(mapAuthError(resetError.message));
                } else {
                    setSuccess(t('login.resetSent'));
                }
                return;
            }

            if (mode === 'update') {
                const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
                if (updateError) {
                    setError(mapAuthError(updateError.message));
                } else {
                    setSuccess(t('login.passwordUpdated'));
                    setNewPassword('');
                    setMode('login');
                }
                return;
            }

            const { error: authError } = mode === 'login'
                ? await supabase.auth.signInWithPassword({ email, password })
                : await supabase.auth.signUp({ email, password });

            if (authError) {
                setError(mapAuthError(authError.message));
            } else if (mode === 'signup') {
                setSuccess(t('login.signupSuccess'));
                setMode('login');
            }
        } finally {
            setLoading(false);
        }
    };

    const switchMode = (next: Mode) => {
        setMode(next);
        resetFeedback();
    };

    const showEmail = mode !== 'update';
    const showPassword = mode === 'login' || mode === 'signup';
    const showNewPassword = mode === 'update';

    const titles: Record<Mode, string> = {
        login: t('login.title'),
        signup: t('signup.title'),
        reset: t('login.resetTitle'),
        update: t('login.resetTitle'),
    };
    const subtitles: Record<Mode, string> = {
        login: t('login.subtitle'),
        signup: t('signup.subtitle'),
        reset: t('login.resetSubtitle'),
        update: t('login.newPasswordLabel'),
    };
    const submitLabels: Record<Mode, string> = {
        login: t('login.signIn'),
        signup: t('login.signUp'),
        reset: t('login.resetSend'),
        update: t('login.updatePassword'),
    };

    return (
        <div style={{
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            background: 'var(--bg-main)',
        }}>
            <div className="card animate-fade-in" style={{
                width: '100%',
                maxWidth: '430px',
                padding: '40px',
                display: 'flex',
                flexDirection: 'column',
                gap: '28px',
                boxShadow: 'var(--shadow-lg)'
            }}>
                <div style={{ textAlign: 'center' }}>
                    <img 
                        src="/logo.png" 
                        alt="Domestik Logo" 
                        style={{
                            width: '100px',
                            height: 'auto',
                            margin: '0 auto 20px',
                            display: 'block'
                        }}
                    />
                    <h1 style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '8px' }}>
                        {titles[mode]}
                    </h1>
                    <p style={{ color: 'var(--text-muted)', fontSize: '1rem' }}>
                        {subtitles[mode]}
                    </p>
                </div>

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    {showEmail && (
                        <div>
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-muted)', marginBottom: '8px' }}>{t('login.emailLabel')}</label>
                            <div style={{ position: 'relative' }}>
                                <Mail size={20} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                                <input
                                    type="email"
                                    placeholder={t('login.emailPlaceholder')}
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    required
                                    style={{
                                        width: '100%',
                                        padding: '14px 16px 14px 48px',
                                        fontSize: '1rem',
                                    }}
                                />
                            </div>
                        </div>
                    )}

                    {showPassword && (
                        <div>
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-muted)', marginBottom: '8px' }}>{t('login.passwordLabel')}</label>
                            <div style={{ position: 'relative' }}>
                                <Lock size={20} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                                <input
                                    type="password"
                                    placeholder="••••••••"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    required
                                    style={{
                                        width: '100%',
                                        padding: '14px 16px 14px 48px',
                                        fontSize: '1rem',
                                    }}
                                />
                            </div>
                            {mode === 'login' && (
                                <button
                                    type="button"
                                    onClick={() => switchMode('reset')}
                                    style={{
                                        background: 'none',
                                        border: 'none',
                                        color: 'var(--primary-emerald)',
                                        fontSize: '0.85rem',
                                        fontWeight: 500,
                                        cursor: 'pointer',
                                        padding: '8px 0 0',
                                        textAlign: 'left'
                                    }}
                                >
                                    {t('login.forgotPassword')}
                                </button>
                            )}
                        </div>
                    )}

                    {showNewPassword && (
                        <div>
                            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-muted)', marginBottom: '8px' }}>{t('login.newPasswordLabel')}</label>
                            <div style={{ position: 'relative' }}>
                                <KeyRound size={20} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                                <input
                                    type="password"
                                    placeholder="••••••••"
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    minLength={6}
                                    required
                                    style={{
                                        width: '100%',
                                        padding: '14px 16px 14px 48px',
                                        fontSize: '1rem',
                                    }}
                                />
                            </div>
                        </div>
                    )}

                    {error && (
                        <div style={{
                            padding: '12px 16px',
                            background: '#FEF2F2',
                            border: '1px solid #FECACA',
                            borderRadius: '12px',
                            color: '#B91C1C',
                            fontSize: '0.875rem',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px'
                        }}>
                            {error}
                        </div>
                    )}

                    {success && (
                        <div style={{
                            padding: '12px 16px',
                            background: '#ECFDF5',
                            border: '1px solid #A7F3D0',
                            borderRadius: '12px',
                            color: '#065F46',
                            fontSize: '0.875rem'
                        }}>
                            {success}
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className="btn-primary"
                        style={{
                            background: mode === 'login' ? 'var(--primary-emerald)' : 'var(--primary-indigo)',
                            color: 'white',
                            width: '100%',
                            padding: '16px',
                            fontSize: '1.1rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '10px',
                            marginTop: '10px'
                        }}
                    >
                        {loading
                            ? <Loader2 className="animate-spin" size={24} />
                            : mode === 'login' ? <LogIn size={24} />
                                : mode === 'signup' ? <UserPlus size={24} />
                                    : mode === 'reset' ? <RefreshCw size={24} />
                                        : <KeyRound size={24} />}
                        {loading ? t('login.processing') : submitLabels[mode]}
                    </button>
                </form>

                <div style={{ textAlign: 'center', marginTop: '8px' }}>
                    {mode === 'login' || mode === 'signup' ? (
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
                            {mode === 'login' ? t('login.noAccount') : t('login.haveAccount')}
                            {' '}
                            <button
                                onClick={() => switchMode(mode === 'login' ? 'signup' : 'login')}
                                style={{
                                    background: 'none',
                                    color: mode === 'login' ? 'var(--primary-emerald)' : 'var(--primary-indigo)',
                                    fontWeight: 600,
                                    fontSize: '0.95rem',
                                    padding: '4px'
                                }}
                            >
                                {mode === 'login' ? t('login.createOne') : t('login.signInInstead')}
                            </button>
                        </p>
                    ) : (
                        <button
                            onClick={() => switchMode('login')}
                            style={{
                                background: 'none',
                                color: 'var(--primary-emerald)',
                                fontWeight: 600,
                                fontSize: '0.95rem',
                                padding: '4px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                cursor: 'pointer'
                            }}
                        >
                            <ArrowLeft size={16} />
                            {t('login.backToSignIn')}
                        </button>
                    )}
                </div>
            </div>

            <p style={{
                marginTop: '24px',
                color: 'var(--text-muted)',
                fontSize: '0.8rem',
                textAlign: 'center',
            }}>
                © {new Date().getFullYear()} IterioTech by Jorge Vagarinho. All rights reserved.
            </p>
        </div>
    );
}

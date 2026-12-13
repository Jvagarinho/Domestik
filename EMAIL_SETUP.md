# E-mails de autenticação via Resend (Supabase Auth)

O plano gratuito do Supabase envia os e-mails de autenticação (confirmação de registo, recuperação de palavra-passe, convites, magic link, alteração de e-mail) através de um serviço de teste: só entrega para endereços da equipa do projeto e com limite de ~2/hora. Para usar em produção é preciso um **SMTP personalizado** — aqui usamos o [Resend](https://resend.com).

**Não é preciso mexer no código da app nem instalar pacotes**: o Supabase Auth passa a falar SMTP com o Resend, e os templates personalizados em português ficam em [`email-templates/`](./email-templates).

> ⚠️ A API key do Resend é um segredo. Só deve existir no campo "Password" do SMTP no painel do Supabase (ou em variáveis de servidor). **Nunca** em variáveis `VITE_*`, no frontend ou neste repositório.

## Porque não usar só o Cloudflare?

Ter o domínio no Cloudflare (plano gratuito) não dispensa um serviço de envio como o Resend:

- **Email Routing** (grátis) só **recebe e reencaminha** correio de entrada para a vossa caixa — não envia e-mails transacionais.
- O **Email Sending** da Cloudflare (beta, também com SMTP em `smtp.mx.cloudflare.net:465`) no plano gratuito só envia para **endereços de destino verificados na vossa conta** (ou seja, para vós próprios). Para enviar para endereços arbitrários — que é o caso dos registos e recuperações de clientes no Domestik — é preciso o **Workers Paid**.
- O plano gratuito do Resend já permite enviar para qualquer destinatário (100/dia, 3.000/mês) a partir do vosso domínio verificado.

O Cloudflare continua útil nesta configuração: é lá que ficam os registos DNS (SPF/DKIM/DMARC) do domínio de envio, e o Email Routing pode tratar do correio de entrada do domínio.

## 1. Conta Resend e domínio verificado

1. Criar conta em <https://resend.com> (plano gratuito: 100 e-mails/dia, 3.000/mês, até 3 domínios).
2. Em **Domains → Add Domain**, adicionar um subdomínio dedicado aos e-mails de autenticação — no nosso caso `auth.domestik.iteriotech.com` (recomendado em vez do domínio raiz, para isolar a reputação de envio) — e escolher a região **Ireland (`eu-west-1`)**. Opções avançadas por defeito (return-path automático `send.…`, sending ativado, receiving/tracking desativados).
3. Adicionar no vosso DNS (registos MX/SPF/DKIM que o Resend mostrar) e clicar em **Verify** até ficar *Verified*. Tipicamente demora minutos.
4. (Recomendado) Adicionar um registo DMARC (`TXT _dmarc` → `v=DMARC1; p=none;`) e, no domínio do Resend, desativar *link/open tracking* (tracking de links pode corromper os links de confirmação do Supabase).

## 2. API key no Resend

1. **API Keys → Create API Key** (permissão *Sending access* chega).
2. Guardar a chave (`re_…`) — é mostrada uma única vez. É ela a password do SMTP.

Alternativa guiada: em <https://resend.com/settings/integrations> → **Connect to Supabase** — o Resend cria a API key e preenche o SMTP do projeto por si. Os passos seguintes são o equivalente manual.

## 3. SMTP personalizado no Supabase

Painel do projeto → **Authentication → Email → SMTP Settings** → ativar *Custom SMTP*:

| Campo | Valor |
|---|---|
| Sender email | `no-reply@auth.domestik.iteriotech.com` (tem de estar no domínio verificado) |
| Sender name | `Domestik` |
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | API key do Resend (`re_…`) |

Guardar. A partir daqui todos os e-mails de Auth (confirmação, recuperação, convite, magic link, alteração de e-mail) saem pelo Resend, para qualquer endereço — o limite inicial do Supabase é de 30/hora, ajustável em **Authentication → Rate Limits**.

Equivalente via Management API (token em *Account settings → Access Tokens*):

```bash
curl -X PATCH "https://api.supabase.com/v1/projects/$PROJECT_REF/config/auth" \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "smtp_admin_email": "no-reply@auth.domestik.iteriotech.com",
    "smtp_host": "smtp.resend.com",
    "smtp_port": "465",
    "smtp_user": "resend",
    "smtp_pass": "re_...",
    "smtp_sender_name": "Domestik"
  }'
```

## 4. Templates personalizados (PT)

Em **Authentication → Email Templates**, colar o conteúdo de cada ficheiro de [`email-templates/`](./email-templates) no template correspondente e ajustar o *Subject* indicado no topo de cada ficheiro:

| Template no Supabase | Ficheiro | Assunto |
|---|---|---|
| Confirm signup | `email-templates/confirm-signup.html` | Confirme o seu registo no Domestik |
| Reset password | `email-templates/reset-password.html` | Repor a sua palavra-passe no Domestik |
| Change email address | `email-templates/change-email.html` | Confirme a alteração do seu e-mail no Domestik |
| Invite user | `email-templates/invite.html` | Foi convidado(a) para o Domestik |
| Magic link | `email-templates/magic-link.html` | O seu link de acesso ao Domestik |

As variáveis (`{{ .ConfirmationURL }}`, `{{ .Email }}`, `{{ .NewEmail }}`) são substituídas pelo Supabase no envio — não as alterar. Em **Authentication → URL Configuration**, confirmar que *Site URL* e redirect URLs apontam para o domínio público da app (Vercel), para os links dos e-mails aterrarem na app certa.

## 5. Testar

1. Registar uma conta nova com um e-mail fora da equipa do projeto (ou pedir recuperação de palavra-passe na app).
2. O e-mail deve chegar em segundos e aparecer em **Resend → Emails** com estado *Delivered*.
3. Confirmar a conta / repor a palavra-passe a partir do e-mail e verificar que a sessão inicia na app.

Problemas típicos:

| Sintoma | Causa provável |
|---|---|
| *"Email address not authorized"* | SMTP personalizado ainda desativado no Supabase |
| *"Domain is not verified"* no Resend | `Sender email` fora do domínio verificado |
| Nada aparece no Resend | Credenciais SMTP erradas (reintroduzir a password) |
| E-mail no spam | SPF/DKIM por propagar ou em falta; verificar DMARC |
| *"email rate limit exceeded"* no Supabase | Limite horário em **Authentication → Rate Limits** |

## Notas

- Isto cobre apenas os e-mails do **Supabase Auth**, que são os únicos que a app envia hoje (registo, login, recuperação de palavra-passe em `src/components/Login.tsx`).
- E-mails transacionais futuros enviados pela app (notificações, etc.) fariam-se via API do Resend a partir de código **server-side** (Edge Function do Supabase), nunca do frontend — com a chave guardada como segredo da função.
- Referências: [Supabase — custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) · [Resend — Send with Supabase SMTP](https://resend.com/docs/send-with-supabase-smtp) · [Resend + Supabase](https://resend.com/docs/knowledge-base/getting-started-with-resend-and-supabase)

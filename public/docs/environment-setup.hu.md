# Környezet beállítása

## Kötelező környezeti változók

Hozz létre egy `.env.local` fájlt a projekt gyökerében ezekkel a változókkal:

```bash
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
# Server-only key for Secrets Vault encryption (64-char hex, 32 bytes)
SECRETS_ENCRYPTION_KEY=your-64-char-hex-key
# Application URL (for production)
NEXT_PUBLIC_APP_URL=https://apbks.com
# Optional audit compliance (all off / keep-forever by default)
# AUDIT_RETENTION_DAYS=365
# AUDIT_CRON_SECRET=replace-me
# AUDIT_SYSLOG_URL=udp://loghost:514
# AUDIT_SIEM_WEBHOOK_URL=https://siem.example/hooks/audit
# High-entropy HMAC key, >=32 bytes — not a human password:
# AUDIT_SIEM_WEBHOOK_SECRET=$(openssl rand -base64 32)

# Self-hosted secret-client mTLS only. Leave unset (cloudflare) in hosted production.
# MTLS_MODE=proxy
# MTLS_PROXY_FINGERPRINT_HEADER=X-SSL-Client-Fingerprint
# MTLS_PROXY_VERIFY_HEADER=X-SSL-Client-Verify
# MTLS_PROXY_SHARED_SECRET=<private random token from openssl rand -hex 32>
# MTLS_TRUSTED_PROXIES=172.28.0.10/32
```

## OAuth-konfiguráció (KRITIKUS)

Az OAuth átirányítási URL-eket **a Supabase Dashboardon kell beállítani**, nem a kódban.

### Supabase Dashboard beállítások

1. Nyisd meg: **Supabase Dashboard** → **Authentication** → **URL Configuration**

2. Állítsd a **Site URL** értékét az éles domainedre:
   ```
   https://apbks.com
   ```

3. Add hozzá a **Redirect URLs** értékeket az éles és a fejlesztői környezethez is:
   ```
   https://apbks.com/**
   http://localhost:3000/**
   ```

### GitHub OAuth beállítása

1. Nyisd meg a [GitHub Developer Settings](https://github.com/settings/developers) oldalt → **OAuth Apps**

2. Hozz létre új OAuth Appot, vagy szerkessz egy meglévőt:
   - **Application name**: AgentPlaybooks
   - **Homepage URL**: `https://apbks.com`
   - **Authorization callback URL**: `https://<YOUR-PROJECT>.supabase.co/auth/v1/callback`

3. Másold át a **Client ID** és a **Client Secret** értékét a Supabase-be:
   - Supabase Dashboard → Authentication → Providers → GitHub

### Google OAuth beállítása

1. Nyisd meg a [Google Cloud Console](https://console.cloud.google.com/) felületét → **Credentials**

2. Hozz létre OAuth 2.0 Client ID-t:
   - **Application type**: Web application
   - **Authorized JavaScript origins**: 
     - `https://apbks.com`
     - `http://localhost:3000`
   - **Authorized redirect URIs**: 
     - `https://<YOUR-PROJECT>.supabase.co/auth/v1/callback`

3. Másold át a hitelesítő adatokat a Supabase-be:
   - Supabase Dashboard → Authentication → Providers → Google

### LinkedIn OAuth beállítása

1. Nyisd meg a [LinkedIn Developer Portal](https://www.linkedin.com/developers/apps) oldalt

2. Hozz létre új alkalmazást, és állítsd be:
   - **Authorized redirect URLs**: `https://<YOUR-PROJECT>.supabase.co/auth/v1/callback`

3. Másold át a hitelesítő adatokat a Supabase-be:
   - Supabase Dashboard → Authentication → Providers → LinkedIn (OIDC)

## Telepítés Cloudflare Pagesre

Cloudflare Pagesre telepítéskor állítsd be ezeket a környezeti változókat:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SECRETS_ENCRYPTION_KEY=your-64-char-hex-key
NEXT_PUBLIC_APP_URL=https://apbks.com
```

## Gyakori problémák

### Az OAuth éles környezetben localhostra irányít át

**Ok**: A Supabase „Site URL” értéke localhost, vagy hiányzik.

**Megoldás**: Állítsd a Site URL értékét `https://apbks.com` címre a Supabase Dashboard → Authentication → URL Configuration oldalon.

### 404-es hiba az OAuth callbacknél

**Ok**: A GitHub/Google OAuth callback URL helytelen.

**Megoldás**: Győződj meg róla, hogy a callback URL `https://<YOUR-PROJECT>.supabase.co/auth/v1/callback` (NEM az alkalmazásod domainje).

### A titkok létrehozása „Internal Server Error” hibával elbukik

**Ok**: A `SECRETS_ENCRYPTION_KEY` hiányzik vagy érvénytelen a futtatókörnyezetedben.

**Megoldás**:
1. Generálj egy kulcsot:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
2. Állítsd be `SECRETS_ENCRYPTION_KEY` néven a telepítési környezetedben.
3. Telepítsd újra / indítsd újra az alkalmazást.



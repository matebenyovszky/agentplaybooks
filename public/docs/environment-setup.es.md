# Guía de configuración del entorno

## Variables de entorno obligatorias

Crea un archivo `.env.local` en la raíz del proyecto con estas variables:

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

## Configuración de OAuth (CRÍTICO)

Las URLs de redirección de OAuth **deben configurarse en el Supabase Dashboard**, no en el código.

### Ajustes del Supabase Dashboard

1. Ve a **Supabase Dashboard** → **Authentication** → **URL Configuration**

2. Establece **Site URL** con tu dominio de producción:
   ```
   https://apbks.com
   ```

3. Añade **Redirect URLs** tanto para producción como para desarrollo:
   ```
   https://apbks.com/**
   http://localhost:3000/**
   ```

### Configuración de GitHub OAuth

1. Ve a [GitHub Developer Settings](https://github.com/settings/developers) → **OAuth Apps**

2. Crea una nueva OAuth App o edita una existente:
   - **Application name**: AgentPlaybooks
   - **Homepage URL**: `https://apbks.com`
   - **Authorization callback URL**: `https://<YOUR-PROJECT>.supabase.co/auth/v1/callback`

3. Copia el **Client ID** y el **Client Secret** en Supabase:
   - Supabase Dashboard → Authentication → Providers → GitHub

### Configuración de Google OAuth

1. Ve a [Google Cloud Console](https://console.cloud.google.com/) → **Credentials**

2. Crea un OAuth 2.0 Client ID:
   - **Application type**: Web application
   - **Authorized JavaScript origins**: 
     - `https://apbks.com`
     - `http://localhost:3000`
   - **Authorized redirect URIs**: 
     - `https://<YOUR-PROJECT>.supabase.co/auth/v1/callback`

3. Copia las credenciales en Supabase:
   - Supabase Dashboard → Authentication → Providers → Google

### Configuración de LinkedIn OAuth

1. Ve a [LinkedIn Developer Portal](https://www.linkedin.com/developers/apps)

2. Crea una nueva app y configúrala:
   - **Authorized redirect URLs**: `https://<YOUR-PROJECT>.supabase.co/auth/v1/callback`

3. Copia las credenciales en Supabase:
   - Supabase Dashboard → Authentication → Providers → LinkedIn (OIDC)

## Despliegue en Cloudflare Pages

Al desplegar en Cloudflare Pages, establece estas variables de entorno:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SECRETS_ENCRYPTION_KEY=your-64-char-hex-key
NEXT_PUBLIC_APP_URL=https://apbks.com
```

## Problemas comunes

### OAuth redirige a localhost en producción

**Causa**: el "Site URL" de Supabase está configurado como localhost o no está definido.

**Solución**: establece Site URL en `https://apbks.com` en Supabase Dashboard → Authentication → URL Configuration.

### 404 en el callback de OAuth

**Causa**: la URL de callback de OAuth de GitHub/Google es incorrecta.

**Solución**: asegúrate de que la URL de callback sea `https://<YOUR-PROJECT>.supabase.co/auth/v1/callback` (NO el dominio de tu aplicación).

### La creación de secretos falla con "Internal Server Error"

**Causa**: `SECRETS_ENCRYPTION_KEY` falta o no es válida en tu entorno de ejecución.

**Solución**:
1. Genera una clave:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
2. Establécela como `SECRETS_ENCRYPTION_KEY` en tu entorno de despliegue.
3. Vuelve a desplegar/reinicia la aplicación.

# Leitfaden zur Einrichtung der Umgebung

## Erforderliche Umgebungsvariablen

Erstellen Sie im Projektstammverzeichnis eine Datei `.env.local` mit diesen Variablen:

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

## OAuth-Konfiguration (KRITISCH)

OAuth-Redirect-URLs **müssen im Supabase Dashboard konfiguriert werden**, nicht im Code.

### Einstellungen im Supabase Dashboard

1. Gehen Sie zu **Supabase Dashboard** → **Authentication** → **URL Configuration**

2. Setzen Sie **Site URL** auf Ihre Produktionsdomain:
   ```
   https://apbks.com
   ```

3. Fügen Sie **Redirect URLs** für Produktion und Entwicklung hinzu:
   ```
   https://apbks.com/**
   http://localhost:3000/**
   ```

### GitHub-OAuth einrichten

1. Gehen Sie zu den [GitHub Developer Settings](https://github.com/settings/developers) → **OAuth Apps**

2. Erstellen Sie eine neue OAuth App oder bearbeiten Sie eine bestehende:
   - **Application name**: AgentPlaybooks
   - **Homepage URL**: `https://apbks.com`
   - **Authorization callback URL**: `https://<YOUR-PROJECT>.supabase.co/auth/v1/callback`

3. Kopieren Sie **Client ID** und **Client Secret** nach Supabase:
   - Supabase Dashboard → Authentication → Providers → GitHub

### Google-OAuth einrichten

1. Gehen Sie zur [Google Cloud Console](https://console.cloud.google.com/) → **Credentials**

2. Erstellen Sie eine OAuth-2.0-Client-ID:
   - **Application type**: Web application
   - **Authorized JavaScript origins**: 
     - `https://apbks.com`
     - `http://localhost:3000`
   - **Authorized redirect URIs**: 
     - `https://<YOUR-PROJECT>.supabase.co/auth/v1/callback`

3. Kopieren Sie die Anmeldedaten nach Supabase:
   - Supabase Dashboard → Authentication → Providers → Google

### LinkedIn-OAuth einrichten

1. Gehen Sie zum [LinkedIn Developer Portal](https://www.linkedin.com/developers/apps)

2. Erstellen Sie eine neue App und konfigurieren Sie:
   - **Authorized redirect URLs**: `https://<YOUR-PROJECT>.supabase.co/auth/v1/callback`

3. Kopieren Sie die Anmeldedaten nach Supabase:
   - Supabase Dashboard → Authentication → Providers → LinkedIn (OIDC)

## Deployment auf Cloudflare Pages

Setzen Sie beim Deployment auf Cloudflare Pages diese Umgebungsvariablen:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SECRETS_ENCRYPTION_KEY=your-64-char-hex-key
NEXT_PUBLIC_APP_URL=https://apbks.com
```

## Häufige Probleme

### OAuth leitet in der Produktion auf localhost um

**Ursache**: Die „Site URL“ in Supabase ist auf localhost gesetzt oder fehlt.

**Lösung**: Setzen Sie die Site URL im Supabase Dashboard → Authentication → URL Configuration auf `https://apbks.com`.

### 404 beim OAuth-Callback

**Ursache**: Die Callback-URL für GitHub-/Google-OAuth ist falsch.

**Lösung**: Stellen Sie sicher, dass die Callback-URL `https://<YOUR-PROJECT>.supabase.co/auth/v1/callback` lautet (NICHT Ihre App-Domain).

### Das Anlegen von Secrets schlägt mit „Internal Server Error“ fehl

**Ursache**: `SECRETS_ENCRYPTION_KEY` fehlt in Ihrer Laufzeitumgebung oder ist ungültig.

**Lösung**:
1. Erzeugen Sie einen Schlüssel:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
2. Setzen Sie ihn in Ihrer Deployment-Umgebung als `SECRETS_ENCRYPTION_KEY`.
3. Deployen Sie die App neu bzw. starten Sie sie neu.



# Paquete de documentación de seguridad

Paquete de evaluación de proveedores y de clasificación EIR para AgentPlaybooks autoalojado (artículo 21, apartado 2, letras a), d) y g) de NIS2; 7/2024. (VI. 24.) MK rendelet asignado a las familias de NIST SP 800-53 rev. 5).

**El húngaro es el idioma de referencia.** El texto completo está en el repositorio (no solo en esta página):

- [docs/security/README.hu.md](https://github.com/matebenyovszky/agentplaybooks/blob/main/docs/security/README.hu.md) — índice
- [Whitepaper (HU)](https://github.com/matebenyovszky/agentplaybooks/blob/main/docs/security/whitepaper.hu.md) · [EN](https://github.com/matebenyovszky/agentplaybooks/blob/main/docs/security/whitepaper.md)
- [Inventario de activos (HU)](https://github.com/matebenyovszky/agentplaybooks/blob/main/docs/security/asset-inventory.hu.md) · [EN](https://github.com/matebenyovszky/agentplaybooks/blob/main/docs/security/asset-inventory.md)
- [Plantilla de evaluación de riesgos (HU)](https://github.com/matebenyovszky/agentplaybooks/blob/main/docs/security/risk-assessment.hu.md) · [CSV](https://github.com/matebenyovszky/agentplaybooks/blob/main/docs/security/risk-assessment.csv)

En un clon de este árbol, los mismos archivos están en `docs/security/`.

> **jogi ellenőrzés szükséges.** Esta página no es asesoramiento jurídico, ni una certificación, ni una clasificación EIR. El IBF y los asesores jurídicos del cliente deben aprobar toda interpretación legal antes del uso en producción.

## Lo que hace realmente el código (resumen)

Verificado en el código fuente; los detalles y los enlaces a los archivos están en el whitepaper.

| Área | Presente | No presente |
|------|---------|-------------|
| Criptografía | AES-256-GCM, claves por usuario con HKDF-SHA-256, texto cifrado v2 vinculado a AAD | KMS/HSM, rotación con recifrado |
| TLS / mTLS | TLS de la plataforma en Cloudflare alojado; mTLS alojado mediante `cf.tlsClientAuth`; autoalojado con `MTLS_MODE=proxy` detrás de un terminador de confianza. **Hecho en `main`:** [#201](https://github.com/matebenyovszky/agentplaybooks/pull/201) | Node no termina TLS; sin un terminador, la autenticación por certificado permanece cerrada ante fallos (fail-closed) |
| AuthN / AuthZ | Supabase Auth; OIDC opcional con Entra/Google/GitHub/LinkedIn; roles de propietario, editor y auditor de solo lectura; API keys con ámbito, incluidas las de proponente y auditor; modo de instancia privada opcional y obligatorio | MFA a nivel de aplicación; SAML |
| Auditoría | Eventos del vault y de federación; escrituras de configuración y de memoria/canvas; cadenas de hash SHA-256 protegidas; lectura, verificación y exportación JSONL/CSV para propietario/auditor; webhook SIEM firmado o syslog de Node opcionales; retención programada con puntos de control. Consulta [Registros de auditoría](./audit-logs.md) | Eventos de inicio de sesión y de lectura de auditoría; reenvío de eventos escritos por triggers; outbox SIEM duradero; firmas digitales en la cadena |
| Caducidad | Caducidad de secretos aplicada; caducidad de API keys; revocación de clientes mTLS; retención de auditoría configurable mediante un endpoint de purga programado por el operador | Eliminación automática de secretos caducados |
| Autoalojamiento | `app` de Docker en el puerto 3000; se requiere un stack de Supabase separado; Geist woff2 local (`next/font/local`); CI aislada sin salida de red para el flujo de secretos (`deploy/airgap/`). **Hecho en `main`:** fuentes [#200](https://github.com/matebenyovszky/agentplaybooks/pull/200); CI [#204](https://github.com/matebenyovszky/agentplaybooks/pull/204) | El compose de producción sigue siendo solo de la aplicación; `npm ci` / las imágenes base se descargan antes del aislamiento; salida de red de `use_secret` salvo que los destinos estén fijados |
| SDLC | Dependabot, `npm audit:production` en CI, procedencia npm de la CLI, CodeQL, SBOM CycloneDX, cosign de los blobs SBOM, `SECURITY.md`, runbook de incidentes, notificación privada de vulnerabilidades de GitHub (sin correo de seguridad), copia de seguridad/restauración on-prem cifrada + simulacro en máquina vacía. **Hecho en `main`:** [#205](https://github.com/matebenyovszky/agentplaybooks/pull/205), [#207](https://github.com/matebenyovszky/agentplaybooks/pull/207), [#203](https://github.com/matebenyovszky/agentplaybooks/pull/203) | Publicación firmada en un registro de contenedores |

Lista de comprobación de operaciones: [Autoalojamiento](./self-hosting.md). Arquitectura: [Arquitectura](./architecture.md).

Mantén actualizado el inventario en vivo:

```bash
npm run inventory:self-host
npm run docs:check
```

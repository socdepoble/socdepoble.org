# Política de Seguretat — Sóc de Poble

## Notificació responsable (Divulgació coordinada)

Si trobes una vulnerabilitat de seguretat en **Sóc de Poble** (`https://socdepoble.org`), al component incrustable `<soc-de-poble>`, al connector oficial de WordPress (`wordpress-plugin/`) o al node pilot `https://socdepoble.cat`, agraïm que ens la comuniques de manera privada abans de fer-la pública:

- **Correu de contacte de seguretat:** `socdepoble@socdepoble.org`
- **Fitxer RFC 9116:** `https://socdepoble.org/.well-known/security.txt`
- **Llengües ateses a la bústia:** Valencià (`ca`), castellà (`es`), anglés (`en`), basc (`eu`) i gallec (`gl`). *(Esta política es publica en valencià amb resum operatiu en anglés, i atenem qualsevol avís en les cinc llengües del sistema.)*
- **Canal i xifratge de transport (RFC 9116 `Encryption`):** Les comunicacions es reben per correu electrònic sobre TLS a `socdepoble@socdepoble.org`. Actualment no publiquem clau OpenPGP a `security.txt` per evitar claus caducades o sense custòdia activa; si una troballa requerix un canal d'intercanvi addicional, es coordina en la primera resposta.
- **Informació útil a l'informe:** URL o ruta afectada, passos reproduïbles sense danyar dades de tercers, impacte estimat i capçaleres o traces anonimitzades si escau.

## Abast i arquitectura real verificable

- **Frontal web i Web Component (Model B):** El codi font es publica sota llicència **GNU AGPL-3.0-or-later** (`LICENSE`), separat de les dades mitjançant el port neutral `src/data/backendPort.js`. El contingut comunitari té llicència **CC BY-NC-SA 4.0**.
- **Capçaleres HTTP de seguretat (CSP) i aïllament RLS:** Producció servix capçaleres HTTP amb `Content-Security-Policy` (`script-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `frame-ancestors` acotat als dominis autoritzats i `connect-src 'self' data: https: wss:` sense orígens locals ni HTTP en clar) i aplica regles **RLS** (Row-Level Security) al backend PostgreSQL / Supabase.
- **Estat real del xifratge al Xat (honestedat criptogràfica):** La base tècnica de xifratge extrem a extrem (`sdp-xat-v1`) existix al codi font amb proves unitàries, però **continua desactivada en producció** per bandera compilada mentre es completen les proves en dispositius reals, la recuperació segura de claus per a la gent major i les fronteres del mode incrustat.

## Fora d'abast i condicions

- Sóc de Poble és una infraestructura digital comunitària i sense ànim de lucre comercial: **actualment no manté cap programa de recompenses econòmiques (`bug bounty`)**.
- Evita proves destructives, atacs de denegació de servei (DoS), enumeració massiva o accés a dades d'altres persones. Limita les proves de concepte al mínim indispensable amb un compte propi o en entorn local.

---

## English Summary (Reports accepted in `ca`, `es`, `en`, `eu`, `gl`)

To report a security vulnerability in **Sóc de Poble** (`socdepoble.org`, the `<soc-de-poble>` Web Component, `wordpress-plugin/`, or pilot node `socdepoble.cat`), please email `socdepoble@socdepoble.org` (preferred languages: `ca, es, en, eu, gl`; canonical RFC 9116 metadata at `https://socdepoble.org/.well-known/security.txt`). No OpenPGP key is currently advertised in `security.txt`; initial reports are received over TLS email and any dedicated channel is arranged upon triage.

- Open source codebase licensed under **GNU AGPL-3.0-or-later** (community content under **CC BY-NC-SA 4.0**).
- Production serves HTTP security headers with CSP (`script-src 'self'`, `object-src 'none'`, `base-uri 'self'`, restricted `frame-ancestors`, and `connect-src 'self' data: https: wss:` without plaintext HTTP or local origins) and PostgreSQL RLS policies. Note that chat end-to-end encryption (`sdp-xat-v1`) remains feature-flagged off in production until real-device verification, key-recovery UX for older adults, and embedded-frame boundaries are resolved.
- Please refrain from destructive testing, DoS, or accessing other users' data. No monetary bug bounty program is currently offered.

---
title: Sicurezza
description: Policy del browser, regole per gli admin, registro delle attività e cosa è cifrato.
group: In produzione
translated_from: security.md
source_checksum: 851c7077e9f6
---

# Sicurezza

Cosa protegge il kit da solo, e i pochi punti in cui una tua modifica può annullarlo.

## Content-Security-Policy

Ogni pagina viene inviata con una policy che dice al browser quali script può eseguire: quelli che portano un valore casuale (un nonce) creato per quella richiesta. Uno script iniettato attraverso un bug non ce l'ha, quindi non parte. La policy è in `src/lib/csp.ts`, e la aggiunge `src/proxy.ts`.

| Aggiungi | Cosa fare |
|---|---|
| Uno script con `next/script` | Niente: il nonce lo mette Next |
| Un tuo `<script>` inline | Dagli `nonce={(await headers()).get("x-nonce") ?? undefined}` |
| Un video o un widget in un iframe | Aggiungi il suo host a una riga `frame-src` |
| Una chiamata dal browser a un altro dominio | Aggiungi l'host a `connect-src` |
| Un altro provider per accesso o pagamenti | Aggiungi il suo host a `form-action` |

Quando la policy blocca qualcosa, la console del browser dice cosa e per quale riga. **Per questo le pagine vengono generate a ogni richiesta**: una pagina costruita una volta e servita a tutti non può portare un valore che cambia ogni volta. Non mettere in cache l'HTML nemmeno in una CDN.

## Il pannello di amministrazione

- **La verifica in due passaggi è obbligatoria** in produzione. Un admin che non ce l'ha viene mandato nelle impostazioni ad attivarla. Serve una password sull'account, quindi chi accede solo con Google o GitHub ne imposta prima una.
- **Il ruolo viene letto dal database a ogni pagina**, quindi un admin a cui viene tolto il ruolo è fuori subito.
- **All'ultimo admin non si può togliere il ruolo**, e non può cancellare il suo account.
- **Il registro delle attività**, su `/admin/log`, annota i cambi di ruolo e le esportazioni della lista d'attesa: chi, quando e da quale IP. Per annotare una tua azione, aggiungi il suo nome ad `ADMIN_ACTIONS` in `src/lib/admin-log.ts` e chiama `recordAdminAction`.

L'accesso con Google o GitHub non chiede il codice, qui come ovunque ([perché](./two-factor.md)): attiva la verifica in due passaggi anche lì. Il registro conserva indirizzi email e IP, quindi citalo nella tua informativa sulla privacy.

## Cosa è cifrato

Le password hanno un hash bcrypt. I segreti a due fattori, i codici di riserva e i token di accesso di Google e GitHub sono cifrati con `AUTH_SECRET`. Cambiare quella variabile disconnette tutti e li rende illeggibili.

## Altrove

- [Limitazione delle richieste](./rate-limiting.md): quanti tentativi, per IP e per indirizzo.
- [Autenticazione](./authentication.md): confermare un indirizzo prima del primo accesso.
- [Backup](./backups.md): copiare il database, e dimostrare che la copia funziona.

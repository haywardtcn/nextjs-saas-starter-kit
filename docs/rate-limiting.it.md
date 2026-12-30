---
title: Limitazione delle richieste
description: Cosa proteggono i limiti, e come condividerli fra le istanze.
group: Autenticazione
translated_from: rate-limiting.md
source_checksum: a05f0f97d5d8
---

# Limitazione delle richieste

Accesso, registrazione, magic link e richieste di reset passano da un piccolo limitatore a finestra fissa (`src/lib/rate-limit.ts`). Di default i contatori vivono nella memoria di ogni istanza, il che su serverless significa che una richiesta finita su un'altra istanza riparte da zero: consideralo un dosso e non un muro, con il costo di bcrypt come freno vero contro la forza bruta.

## Un archivio condiviso

| Variabile | Note |
|---|---|
| `UPSTASH_REDIS_REST_URL` | Facoltativa. Se non impostata, i limiti vivono nella memoria di ogni istanza: su serverless una richiesta che atterra altrove riparte da zero. |
| `UPSTASH_REDIS_REST_TOKEN` | Facoltativa. Impostandole entrambe gli stessi contatori si spostano su Upstash Redis, condivisi da ogni istanza e regione. |

Dalla v2.2 il muro dista due variabili d'ambiente. Imposta `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN` e gli stessi contatori si spostano su Upstash Redis, condivisi fra tutte le istanze e tutte le regioni. Sono entrambe facoltative per scelta, perché una variabile obbligatoria avrebbe reso questa release una major per chiunque avesse già clonato il kit, e non cambia nient'altro: nessuna libreria client installata, sono due comandi in una sola `fetch`.

Se l'archivio condiviso è configurato ma irraggiungibile, il limitatore ricade sul contatore in memoria invece di fallire in una delle due direzioni. Rifiutare tutti porterebbe giù il sito insieme al Redis; lasciar passare tutti toglierebbe la protezione proprio quando qualcosa è già rotto.

## I limiti

Ogni numero vale per quindici minuti. Una richiesta deve stare sotto entrambi.

| Cosa | Per IP | Per indirizzo o account |
|---|---|---|
| Accesso con password | 20 | 5 |
| Registrazione, magic link, reset della password, nuovo link di verifica | 20 | 3 |
| Codice a due fattori all'accesso | 10 | la libreria blocca l'account dopo ripetuti errori |
| Form dei contatti | 5 | - |
| Form della newsletter | 5 | 3 |
| Checkout, portale dei pagamenti | - | 20 |
| Creare e modificare progetti | - | 60 |
| Esportazione della newsletter (admin) | - | 10 |

I numeri di accesso ed email sono in `src/lib/auth-limits.ts`. Contano allo stesso modo sia per le richieste dai form sia per quelle mandate direttamente a `/api/auth`. Tutto ciò che sta sotto `/api/auth` ha anche il limite per IP di Better Auth, in produzione.

Il webhook di Stripe non ne ha, di proposito: la firma viene controllata prima di tutto, e un evento rifiutato sarebbe un pagamento di cui non sai niente. Per limitare una tua route, chiama `apiRateLimit("nome", user.id, 20)` e restituisci quello che ti dà.

## Dietro un proxy

L'IP viene letto da `x-forwarded-for`. Ogni proxy aggiunge in fondo a quell'header l'indirizzo che ha visto, e un client può scrivere qualsiasi cosa davanti, quindi il kit conta da destra: `TRUSTED_PROXY_COUNT` dice quanti proxy usi.

| La tua configurazione | `TRUSTED_PROXY_COUNT` |
|---|---|
| Vercel, o un solo nginx, Caddy o load balancer | lasciala vuota (1) |
| Due proxy, per esempio Cloudflare davanti a nginx | `2` |
| Nessun proxy, l'app risponde direttamente a internet | `0` |

**Un numero troppo alto permette a un visitatore di inventarsi un indirizzo** e non incontrare mai i limiti per IP. Senza un indirizzo da leggere, tutti i visitatori condividono un solo conteggio, quindi su un host nudo un'ora affollata può bloccare i form per tutti: metti davanti un proxy che imposti l'header.

---
title: Backup
description: Copiare il database, e dimostrare che la copia si ripristina.
group: In produzione
translated_from: backups.md
source_checksum: 75b065feefc2
---

# Backup

Un backup che non hai mai ripristinato è una speranza. Questa guida copre entrambe le metà: fare la copia, e dimostrare che funziona.

## Cosa fa già il tuo provider

Neon, Supabase e quasi tutti i database gestiti conservano uno storico a cui tornare, per un periodo che dipende dal tuo piano. Cerca quel periodo adesso, non il giorno in cui ti serve. Copre una migrazione sbagliata o un `DELETE` di troppo.

Non copre la perdita dell'account stesso: un account chiuso, un accesso rubato, un progetto cancellato. Per quello serve una copia da un'altra parte.

## Fare una copia

Servono gli strumenti client di PostgreSQL, recenti almeno quanto il tuo server: `brew install libpq` su Mac, `apt install postgresql-client` su Debian o Ubuntu.

```bash
DATABASE_URL="postgresql://..." npm run db:backup
```

Usa la stringa di connessione diretta, che su Neon è l'host senza `-pooler`. Il file va in `backups/`, che git ignora. **Contiene tutti gli account dei tuoi utenti**: tienilo cifrato, lontano dal repository, e cancella quelli vecchi.

Una volta a settimana è un buon inizio, e sempre prima di una migrazione che cambia o toglie qualcosa.

## Dimostrare che si ripristina

Crea un database nuovo e vuoto (su Neon, un nuovo database nello stesso progetto), poi:

```bash
RESTORE_DATABASE_URL="postgresql://.../restore_test" npm run db:restore -- backups/<file>.dump
```

Stampa quante righe ha ogni tabella. Confrontale con la produzione, poi cancella il database di prova. Il comando non legge mai `DATABASE_URL` e rifiuta un database che ha già tabelle, quindi non può sovrascrivere quello in uso.

Fallo una volta adesso, e di nuovo ogni qualche mese.

## L'altra metà è `AUTH_SECRET`

I segreti a due fattori, i codici di riserva e i token di Google e GitHub sono cifrati con quella variabile. **Ripristinando senza lo stesso `AUTH_SECRET`, chi usa la verifica in due passaggi non può accedere.** Tienilo in un gestore di password, non accanto al backup.

## Se ti serve davvero

1. Ripristina in un database nuovo, come sopra, e controlla i numeri.
2. Punta `DATABASE_URL` a quello e rifai il deploy.
3. In Stripe, rimanda gli eventi webhook successivi all'ora del backup (Developers → Webhooks): i pagamenti fatti dopo la copia non ci sono.

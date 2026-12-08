# CLAUDE.md — Villa Pensabene (pilota "modifiche via WhatsApp")

Questo repo è il pilota di un sistema che permette al cliente (ristoratore) di
chiedere modifiche al sito via messaggio o vocale WhatsApp. Un agente apre una
PR e, se passa i controlli automatici, la mergia da solo — **nessuna
revisione umana prima della pubblicazione** (scelta esplicita del titolare:
l'automazione totale è il punto del sistema). Il titolare riceve solo una
notifica finale su WhatsApp quando la modifica è già online.

Proprio perché non c'è un umano che guarda prima della pubblicazione, le
regole sotto — in particolare quali campi sono vietati e cosa fare nei casi
ambigui — sono l'UNICA rete di sicurezza reale. Seguile alla lettera.

**Principio cardine: contenuti e codice sono separati.** L'agente che esegue
le richieste del cliente deve poter cambiare SOLO `data/site.config.ts`, mai
layout o logica.

> Questo file viene letto automaticamente dalla pipeline in
> `.github/workflows/claude-content-request.yml`, che apre una issue →
> applica la modifica in questo file → PR. Vedi quel file per i dettagli
> tecnici (come viene fatto rispettare "solo data/site.config.ts" a livello
> di workflow, non solo di istruzioni).
>
> `app/api/whatsapp-webhook/route.ts` e `app/api/telegram-webhook/route.ts`
> sono i webhook che ricevono i messaggi del titolare (WhatsApp o Telegram)
> e aprono le issue con label `whatsapp-request` / `telegram-request`: sono
> infrastruttura, non contenuto, già coperti dal divieto generale su
> `app/**` sotto. Dove questo file dice "WhatsApp" per la notifica al
> cliente, vale allo stesso modo per Telegram: è il canale da cui è
> arrivata la richiesta.

> Stato (ottobre 2026): la migrazione è FATTA. Tutti i contenuti (orari,
> contatti, menu, promozioni, nav, SEO) vivono in `data/site.config.ts` e i
> componenti in `components/**`/`app/**` leggono da lì. Non esistono più
> testi/prezzi/link "di contenuto" scritti a mano nei componenti — se ne
> trovi uno, è un bug di questa migrazione, segnalalo, non aggiungerne altri.

## Cosa l'agente PUÒ modificare

- Esclusivamente `data/site.config.ts`.
- Dentro quel file, solo i VALORI dei campi previsti dai tipi già definiti
  (`SiteConfig` e i tipi correlati, in testa al file stesso). Mai aggiungere
  campi nuovi, mai cambiare la forma dei dati (es. trasformare una stringa in
  array), mai toccare le `interface`/`type` in testa al file, mai scrivere o
  modificare JSX.

## Cosa l'agente NON PUÒ MAI modificare

- Qualsiasi file sotto `components/**`, `app/**` (incluso `layout.tsx` e il
  JSON-LD generato), `styles/**`, `lib/**`.
- Le `interface`/`type` in `data/site.config.ts` (solo i valori sotto
  `export const siteConfig = {...}`).
- `package.json`, `pnpm-lock.yaml`, `next.config.mjs`, `tsconfig.json`,
  `vercel.json`, `.gitignore`, `components.json`.
- Qualsiasi asset binario (immagini, video) — le richieste che richiedono un
  nuovo media (es. "aggiungi questa foto alla galleria", "cambia il video
  del Giro Pizza") vanno segnalate per intervento umano, non gestite nella PR:
  il file del video/immagine deve già esistere in `public/` prima che un
  agente possa riferirlo da `data/site.config.ts`.
- `business.phone`, `business.whatsappNumber`, `business.vatNumber`: cambi
  qui sono troppo rischiosi per un agente automatico, anche se il cliente lo
  chiede esplicitamente — va sempre richiesta conferma umana fuori banda
  prima di aprire la PR.

## Come tradurre una richiesta cliente in modifica dati

1. Identifica quale area di `site.config.ts` riguarda la richiesta:
   `business`, `hours`, `sections`, `pizzaFormulas`, `fixedMenus`,
   `giroPasta`, `specialties`/`eventTypes`/`quickFeatures`,
   `seasonalFeatures`, `festivities`, `menu`, `reservationEventOptions`,
   `nav`, `seo`.
2. **Variazione temporanea di orario** (chiusura straordinaria, orario
   diverso per un giorno specifico): aggiorna ENTRAMBI i meccanismi, che
   non si generano a vicenda:
   - `hours.specialHours`: una entry per ogni giorno coinvolto, con
     `validFrom`/`validThrough` (stesso giorno se è un solo giorno),
     `opens`/`closes` (usa `"00:00"`/`"00:00"` per "chiuso tutto il giorno").
     Questo alimenta il JSON-LD per Google.
   - `hours.notices`: un ARRAY di banner visibili sul sito, impilati — più
     avvisi possono coesistere. Per una nuova variazione **aggiungi** una
     entry con un `id` nuovo (es. la data), non sovrascrivere le entry
     esistenti: potrebbero riguardare un'altra data e non essere ancora
     scadute (ogni avviso si nasconde da solo dopo il proprio `until`, non
     serve toglierlo a mano). Campi: `id`, `title`, `message` (testo
     naturale che riassume la variazione), `until` (ISO con offset Roma,
     es. `+02:00` in estate / `+01:00` in inverno).
   Se dimentichi uno dei due, il sito e la scheda Google diranno cose
   diverse — è esattamente il tipo di drift che questa migrazione elimina,
   quindi è un errore grave in una PR, non un dettaglio.
3. **Variazione permanente di orario** (nuovo orario stabile): modifica
   `hours.regular` e aggiorna `hours.summaryText` e `hours.footerLines` in
   modo coerente (sono due rese testuali della stessa informazione, non si
   derivano l'una dall'altra).
4. **Disattivare temporaneamente una promozione/sezione** senza cancellarla
   (es. "togli il Giro Pasta per agosto"): metti `active: false` sull'oggetto
   in `pizzaFormulas` / `fixedMenus` / `giroPasta` / `seasonalFeatures`, o
   sulla `sections` corrispondente. Non eliminare l'oggetto dall'array: si
   riattiva rimettendo `active: true` in una PR futura, senza dover
   riscrivere il contenuto da zero (nel repo, prima della migrazione, ogni
   promo stagionale veniva aggiunta e rimossa a mano via commit — è
   esattamente quello che `active` evita).

   Non serve fare altro: `quickFeatures` e `reservationEventOptions` che
   referenziano quella promo/sezione tramite `relatedPromoId` (es. il chip
   "Giro Pasta - 20€", l'opzione "Giro Pasta" nel form) **spariscono da
   soli** — la logica è in `lib/site-helpers.ts` (`isPromoActive`), non
   serve ricordarsi di aggiornarli a mano in più punti. Se aggiungi una
   NUOVA voce in `quickFeatures` o `reservationEventOptions` che rappresenta
   letteralmente una promo/sezione esistente, imposta il suo
   `relatedPromoId` sull'id di quella promo/sezione; se è generica (es.
   "Cena / Menù alla Carta", "Area Giochi Bimbi") lascia `relatedPromoId`
   assente, resta sempre visibile.
4-bis. **Feste (Immacolata, Natale, Veglione, Capodanno...)**: tutto vive in
   `festivities`. Ogni festività è una voce di `festivities.items`:
   - **Arriva il menu di una festività già presente** (scheda "menu in
     arrivo"): compila `menus` (uno o più menu, ognuno con `title`, `price`
     nel formato `"40€"`, e `courses` = gruppi tipo "Antipasti"/"Primi" con
     l'elenco dei piatti), aggiungi `drinksNote` se il cliente indica le
     bevande, e correggi `dateLabel`/`date`/`startTime`/`endTime` se diversi.
     Per rendere prenotabile la festività dal form: aggiungi una voce in
     `reservationEventOptions` con `relatedPromoId` = `id` della festività, e
     metti lo STESSO testo del suo `value` in `reservationValue`; in
     `reservationTimes` vanno gli orari proposti (es. `["13:00", "13:30"]`).
   - **Nuova festività**: aggiungi una voce in `festivities.items` copiando
     la forma di una esistente (stessi campi, `id` nuovo). `hideAfter` = fine
     dell'evento (ISO con offset Roma): la scheda e la voce nel form
     spariscono da sole dopo quella data, non serve toglierle a mano.
   - **Togliere una festività prima del tempo**: `active: false` sulla voce.
   - Se quel giorno cambia anche l'orario di apertura (es. aperti a pranzo
     di martedì), vale comunque il punto 2: aggiorna anche
     `hours.specialHours` e `hours.notices`.
   - Gli addobbi natalizi del sito (neve, richiamo nella testata) si spengono
     da soli a `festivities.decorUntil`; `decorActive: false` li spegne subito.
   - **Auguri a tutto schermo** (locandina che si apre sulla home il giorno
     della festa): `festivities.greetings`, una voce per locandina con
     `imageDesktop` (quadrata), `imageMobile` (9:16), `alt` (il testo della
     locandina), `from`/`until` (ISO con offset Roma: sparisce da sola dopo
     `until`). Le immagini devono già esistere in `public/auguri/`: se il
     cliente chiede auguri nuovi e l'immagine non c'è, serve un intervento
     umano. Per toglierli prima del tempo: `active: false`.
5. **Nuovo piatto, nuovo prezzo, nuova voce di menu**: modifica
   `menu.categories` direttamente. Il prezzo resta una stringa già formattata
   (es. `"€9.50"`, `"€5.00/etto"`, `"€20.00/€32.00"` per un range) — rispetta
   esattamente lo stile del campo che stai modificando, non inventare un
   formato nuovo.
6. **Richiesta che introduce un concetto nuovo** non previsto dai tipi
   esistenti (nuovo tipo di promozione con una forma diversa, nuova sezione
   del sito, un campo che oggi non esiste) → NON improvvisare un campo o
   una struttura. Apri la PR/issue con la richiesta originale e una nota
   "richiede modifica di schema/layout, serve un dev", e fermati lì.
7. **Richiesta ambigua** (es. "cambia gli orari" senza dire quali) → non
   indovinare, non toccare `data/site.config.ts`. Il workflow manda al
   cliente, su WhatsApp, un messaggio BREVE e semplicissimo (zero gergo
   tecnico, zero menzioni di GitHub/issue/PR) che chiede di riformulare —
   è l'unico momento in cui il cliente "vede" l'esito, quindi il tono deve
   essere comprensibile da chiunque, mai un'analisi tecnica.

## Formato e validazione

- Prezzi: stringa, nello stesso formato già usato nel campo specifico
  (non esiste un formato unico nel sito: `menu.categories` usa `"€X.XX"`,
  le promozioni in `pizzaFormulas`/`fixedMenus`/`giroPasta` usano
  `"X,XX€"`/`"X€"`). Copia il formato del valore che stai sostituendo.
- Date: ISO 8601 (`YYYY-MM-DD`, o con offset Roma `+01:00`/`+02:00` per i
  campi datetime) — mai formato italiano `gg/mm/aaaa`.
- Telefono/WhatsApp: E.164 senza spazi (`business.phone`), senza il `+`
  per `business.whatsappNumber` — comunque campi non modificabili
  dall'agente (vedi sopra).
- Testo libero (banner, descrizioni): italiano, tono informale-cordiale
  coerente con il resto del sito (uso misurato di emoji 🍕🍝🎉 come già
  presente). Maiuscolo urlato solo dove già presente (es. "APERTI",
  "CHIUSI" nel banner).
- `reservationEventOptions` è una lista indipendente dalle promozioni: non
  tutte le promo hanno un'opzione nel form di prenotazione e non tutte le
  opzioni del form corrispondono a una promo (es. "Cena / Menù alla Carta").
  Se una richiesta cliente riguarda il form di prenotazione, modifica questa
  lista direttamente, non dedurla da `pizzaFormulas`/`fixedMenus`.

## Ogni PR generata dall'agente deve

- Toccare solo `data/site.config.ts` — verificato da uno step del workflow
  che NON usa l'IA (bash puro): se fallisce, niente commit/push/PR/merge.
- Avere nel titolo/descrizione la richiesta originale del cliente (testo o
  trascrizione del vocale) e il numero dell'issue di origine, per
  tracciabilità — ma questa descrizione la legge solo chi guarda la
  cronologia Git, mai il cliente.
- Essere piccola e isolata: una richiesta cliente = una PR. Non accorpare
  richieste diverse arrivate in momenti diversi.
- Passare `npx tsc --noEmit` prima di essere mergiata: è l'ultimo controllo
  automatico prima della pubblicazione, dato che non c'è revisione umana.
- Essere mergiata subito dal workflow stesso (squash + delete branch) non
  appena i controlli passano — non aspetta un'approvazione.

Il titolare viene avvisato su WhatsApp SOLO a modifica già pubblicata
("✅ Fatto! La tua modifica è online: ..."), con un messaggio fisso scritto
nel workflow stesso, non generato da Claude.

## Note sul menu

Il menu mostrato su questo sito (`menu.categories`) è un sottoinsieme
promozionale. Il menu completo e aggiornato vive su GO!FoodMenu
(gofoodmenu.it/villa-pensabene-ristorante-pizzeria), piattaforma separata.
Le richieste cliente su "aggiungi/cambia un piatto nel menu del sito"
riguardano SOLO questo sottoinsieme. **Non è richiesta alcuna sincronizzazione
o trascrizione verso GO!FoodMenu**: i due menu restano indipendenti, per
scelta esplicita del titolare.

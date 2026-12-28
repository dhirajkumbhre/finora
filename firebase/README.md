# Firebase configuration

Finora uses Firebase for **Authentication** and **Cloud Firestore**. The browser only talks to
Firebase Auth. All Firestore access happens in the backend through the Firebase Admin SDK.

## Data model

```
users/{uid}                                   profile (email, displayName, photoURL, onboarded, timestamps)
users/{uid}/transactions/{id}                 amountMinor (integer paise), date "YYYY-MM-DD", type, categoryId, accountId ...
users/{uid}/categories/{id}                   custom categories only (system categories live in code)
users/{uid}/accounts/{id}                     opening balance; current balance is computed, never stored
users/{uid}/budgets/{id}                      month "YYYY-MM", categoryId (null = overall), amountMinor
users/{uid}/goals/{id}                        target/current amount, status, last 50 contributions
users/{uid}/recurringTransactions/{id}        schedule, runCount, nextRunDate, status
users/{uid}/notifications/{id}                deterministic ids so the same alert is never created twice
users/{uid}/settings/preferences              currency, time zone, date format, theme, notification prefs
```

Isolation is structural: every backend query is rooted at `users/{uid}` where `uid` comes from the
verified ID token. A document id supplied by a client can only ever address that user's own subtree.
Generated recurring transactions use the id `rec_{recurringId}_{date}`, which makes generation idempotent.

## Security rules

`firestore.rules` denies **all** client reads and writes. The Admin SDK bypasses rules, so the app
works unchanged, while nobody can bypass the API's validation by calling Firestore from a browser.

Deploy:

```powershell
npm install -g firebase-tools
firebase login
cd firebase
firebase use --add            # choose your project
firebase deploy --only firestore:rules,firestore:indexes
```

## Required indexes (`firestore.indexes.json`)

| Collection | Fields | Used by |
|---|---|---|
| transactions | type ASC, date DESC | transaction list filtered by type |
| transactions | type ASC, date ASC | budget spend + month queries (`type == expense` and a date range) |
| transactions | categoryId ASC, date DESC | transaction list filtered by category |
| transactions | accountId ASC, date DESC | transaction list filtered by account |

All other queries use single-field indexes, which Firestore creates automatically. If you ever see a
`FAILED_PRECONDITION: The query requires an index` error in the backend logs, the message contains a
one-click link to create the missing index.

## Emulator (optional local testing)

```powershell
cd firebase
firebase emulators:start --only auth,firestore
```

The automated backend tests do **not** need the emulator: they run against an in-memory store that
implements the same interface as the Firestore store. Use the emulator for manual end-to-end runs.
Point the backend at it with `FIRESTORE_EMULATOR_HOST=127.0.0.1:8081` and
`FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099` (the Admin SDK honours both), and use
`connectAuthEmulator` in the frontend if you want to avoid creating real users.

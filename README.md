# Verbatim

A record of proceedings that keeps every word in the language it was said. A witness answers in Yorùbá, Hausa, Igbo or Pidgin, the interpreter gives the court an English version, and Verbatim puts both on the record, checks the interpreter's English against what the witness actually said, and reads the statement back to the witness in their own language before it is signed.

Try it at **[plotweaver-verbatim.vercel.app](https://plotweaver-verbatim.vercel.app)**. The sample hearing runs without a microphone.

![How Verbatim works](docs/architecture.png)

## Why it exists

Nigerian courts keep the record in English, but a lot of evidence is given in other languages through an interpreter, and what the interpreter said often never reaches the record. Appeals keep coming back to it. In [Ajayi Julande v. Zaria Native Authority](https://nigerialii.org/akn/ng/judgment/ngsc/1963/45/eng@1963-03-25) (1963), two Yorùbá speakers tried in Hausa complained that their interpreter gave only a summary of the prosecution evidence, and the Supreme Court said that without a record of the proceedings as interpreted, it is almost impossible for an accused person to prove what was lost. In [Olanrewaju v. State](https://lawcarenigeria.com/olanrewaju-v-state-2020/) (2020) and [Olatayo v. State](https://lawcarenigeria.com/olatayo-v-state-2022/) (2022), appellants argued that the record did not name the interpreter, or did not show that one was in court at all, and the court presumed the trials were regular.

Verbatim makes that part of the record. Each turn is kept as it was spoken, with an English translation beside it, and every interpreter turn is compared with the witness turn it renders, so anyone reading the record can see what was left out or changed.

![The Verbatim landing page](docs/landing.png)

## What it does

- **Who is speaking.** The clerk taps Judge, Counsel, Witness, Interpreter or Officer (or presses 1 to 5) and records the turn. Space starts and stops it.
- **Every line in its own language.** [PlotWeaver](https://go.plotweaver.app/l/verbatim-github) transcribes the turn with timed segments and marks the language of each one, so an answer that moves from English into Pidgin keeps both. Each segment is translated to English from its own language.
- **The interpreter, checked.** When an interpreter turn comes in, Claude compares it with the witness turn before it and lists what was left out, added or changed. Third person ("he says he was at his shop") and style are not counted as faults. The witness's own words win over the machine translation when the two disagree.
- **Read back before signing.** Any witness turn, or the whole statement, can be read back in a native PlotWeaver voice in the language it was given in.
- **A record that shows edits.** The record downloads as plain text that ends with a SHA-256 fingerprint of everything above it. Change one character and the fingerprint no longer matches.
- **Sample hearings.** Four short hearings, voiced by PlotWeaver and then sent through the same steps as a real recording, so you can see it work without a microphone.

Without a sign-in, the record lives in the browser tab and the server stores nothing. A signed-in clerk's record is saved to their court after every turn.

![The tenancy sample in Verbatim: the witness answers in Pidgin with Igbo in the same sentence, the interpreter tells the court she paid ₦150,000, and the check flags it](docs/record.png)

In the tenancy sample, the witness says she paid ₦250,000 and the interpreter tells the court ₦150,000. The check lists the changed amount and the parts of her answer that were left out. When the interpreter renders an answer in full, the check says so:

![A faithful check on the next interpreter turn](docs/check-faithful.png)

## How it works

| Step | Where | What happens |
| --- | --- | --- |
| Record a turn | Browser | The microphone is tapped as raw samples and written as 16 kHz WAV, which PlotWeaver's transcription accepts. |
| Transcribe | `POST /api/turn` | `POST /v1/transcriptions` with `timestamps=segment`. Names and places typed into the session go in as `keyterms`. |
| Translate | `POST /api/turn` | Every non-English segment goes to `POST /v1/translations` from its own language. |
| Check | `POST /api/check` | Claude gets the witness's words as spoken, the machine translation and the interpreter's English, and returns a verdict with what was left out, added or changed. |
| Read back | `POST /api/speak` | `POST /v1/speech` in the witness's language. |

PlotWeaver's documentation does not describe telling speakers apart, so Verbatim does not guess who spoke: the clerk says so by tapping the speaker, which is also how a court record names each speaker.

## Run it

You need Node 22 or later, a PlotWeaver API key and an Anthropic API key.

```bash
npm install
cp .env.example .env.local
```

Put your keys in `.env.local`, then:

```bash
npm run dev
```

Open http://localhost:3000 and press **Open Verbatim**. To hear it work without a microphone, open **Sample hearings** in the app. There are four: a criminal trial, a tenancy case, a police statement and a land dispute, with witnesses who move between Pidgin, Yorùbá, Igbo, Hausa and English in the same answer.

## The court admin

Set `ADMIN_PASSWORD` and open `/admin`. The registrar adds courtrooms and clerks there. A clerk signs in at `/signin`, and from then on every record they take is saved to their court after each turn. The registrar can:

- search every record by case number, title, court, type, or whether the interpreter was flagged
- open a record, read it turn by turn with its checks, and download it with its fingerprint
- paste a record that comes back on appeal into **Check a record** to see whether a word has changed since it was downloaded
- see who signed in, and who opened, closed, viewed or downloaded each record, in the audit log

When a clerk closes a record, it can be read and exported but never changed. Records are encrypted at rest with AES-256-GCM when `RECORD_KEY` is set.

![A saved record in the court admin, with its fingerprint and the flagged check](docs/admin-record.png)

![Check a record: a downloaded record matched to the saved one](docs/check-a-record.png)

## Usage

Set `OWNER_PASSWORD` and open `/owner` to see what people do with your copy of Verbatim: visits and where they came from (a `?ref=` on the link counts as the source), samples played, turns heard by language, minutes of speech, interpreter checks and how many were flagged, read-backs, downloads and errors. It keeps counts only. No words, no audio and no IP addresses are stored, and browsers that send Do Not Track are not counted as visits. Without `OWNER_PASSWORD` nothing is counted.

## Run it in a court

A court can run Verbatim on a machine in its own building, so records never leave it:

```bash
cp .env.example .env
# fill in the keys, ADMIN_PASSWORD, SESSION_SECRET, RECORD_KEY and POSTGRES_PASSWORD
docker compose up -d
```

That starts Verbatim and its own Postgres on the same machine, with `REQUIRE_SIGN_IN` on so only the court's clerks can record. Several courts can share one install: each courtroom is a court in the admin, and each clerk belongs to one. Without Docker, `npm run build` then `npm start` with `DATA_DIR` set runs it on an embedded Postgres kept in that folder.

What stays in the building and what does not:

| Part | Where it runs |
| --- | --- |
| The app, the saved records, the admin and the audit log | The court's machine |
| Speech to text, translation and read-back | PlotWeaver's API. The audio of each turn is sent to it. Set `PLOTWEAVER_BASE_URL` if PlotWeaver runs a copy for you elsewhere |
| The interpreter check | Anthropic by default. Set `CHECK_PROVIDER=openai-compatible` and `CHECK_BASE_URL` to run it on a model inside the building instead |

## Settings

| Variable | What it is for |
| --- | --- |
| `PLOTWEAVER_API_KEY` | Transcription, translation and read-back |
| `PLOTWEAVER_BASE_URL` | Another address for the PlotWeaver API |
| `ANTHROPIC_API_KEY` | Checking the interpreter against the witness |
| `CHECK_PROVIDER`, `CHECK_BASE_URL`, `CHECK_MODEL`, `CHECK_API_KEY` | Running the check on your own model |
| `ADMIN_PASSWORD` | The registrar's password for `/admin` |
| `SESSION_SECRET` | Signs sign-in cookies |
| `RECORD_KEY` | Encrypts saved records |
| `REQUIRE_SIGN_IN` | Only signed-in clerks can record |
| `OWNER_PASSWORD` | Turns on usage counting and the `/owner` page |
| `DATABASE_URL` | Your own Postgres. Without it, an embedded one is kept in `DATA_DIR` |

## Checks

```bash
npm test
npm run typecheck
npm run lint
```

# ClearNext

> Confusing documents in. Clear next steps out.

ClearNext is a small, privacy-conscious hackathon prototype that turns notices, bills, and official documents into an actionable checklist. It identifies required actions, deadlines, key details, questions to ask, and uncertainties—then links each important conclusion to a short quote from the document.

## Why it exists

Important information is often buried in formal language. This is especially difficult for older adults, non-native speakers, and anyone unfamiliar with official terminology. ClearNext focuses on the question a normal summary often misses: **what should I do next?**

## Features

- Upload PDF, PNG, JPG, or WebP documents
- Plain-language Chinese or English explanations
- Structured actions, dates, details, questions, and uncertainties
- Short source quotes for important conclusions
- Demo mode works without an API key
- No database, accounts, or permanent file storage

## Run locally

Requires Node.js 20 or newer.

```bash
git clone <your-repository-url>
cd clearnext
cp .env.example .env
```

Add your API key to `.env`:

```env
OPENAI_API_KEY=your_key_here
OPENAI_MODEL=gpt-5-mini
```

Then start the app:

```bash
npm start
```

Open [http://localhost:3000](http://localhost:3000). If no API key is configured, the full interface remains usable with an example result.

## How it works

1. The browser reads the selected file as a data URL.
2. The Node server sends the document to the OpenAI Responses API.
3. A strict JSON schema keeps the analysis predictable for the interface.
4. The server returns only the structured result; the uploaded file is not written to disk.

## Safety and privacy

ClearNext is an information-organizing prototype, not a source of medical, legal, or financial advice. Users should confirm important details with the organization that issued the document. Uploaded files are processed in memory and are not stored by this application.

## Test

```bash
npm test
```

## Hackathon scope

This MVP deliberately avoids authentication, a database, and third-party integrations. The goal is to demonstrate one complete and meaningful workflow that a solo builder can finish, explain, and improve.

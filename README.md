# Vista Sepehr — Diagnosis-first Field Service Platform

[![CI](https://github.com/sina-amel/vista-sepehr-demo/actions/workflows/ci.yml/badge.svg)](https://github.com/sina-amel/vista-sepehr-demo/actions/workflows/ci.yml)

**A production platform for a Xerox printer service company: an agent at customer sites reads printer diagnostics remotely, an explainable rule engine finds the most likely cause, and the technician gets the fix — with manual pages and parts to bring — on their phone before leaving the shop.**

**▶ Live demo: https://sina-amel.github.io/vista-sepehr-demo/**

This repository is a **public, self-contained demo** of the platform's core: the technician's diagnosis workspace and an "Ask the manual" assistant. It runs on bundled sample data — no database, no real customer data.

| Technician workspace | Report re-ranked from an on-site observation |
|---|---|
| ![Workspace](docs/screenshots/1-workspace.png) | ![After observation](docs/screenshots/3-after-observation.png) |

| Ask the manual (retrieval + optional LLM) | Mobile |
|---|---|
| ![Ask the manual](docs/screenshots/4-ask.png) | <img src="docs/screenshots/5-mobile.png" width="260" alt="Mobile view"> |

---

## International portfolio — English / Deutsch

**Start here for employers:** [guided interactive demonstration](https://sina-amel.github.io/vista-sepehr-demo/international/). Switch between EN and DE. No sign-in or device connection is required. The original Persian workspace remains available separately.

1. Review the historical July 2026 B8155 workshop readout: meter 182, toner 36%, drum 100%, five tray warnings and one cloud-connectivity warning. The saved readings establish telemetry capture, not dispatch or a live low-toner notification.
2. Run the independent, fully synthetic WorkCentre 5855 scenario. The existing deterministic engine ranks a chronic CRUM fault first, then promotes a current jam when the technician reports there is no visible paper. A sensor observation adds evidence.
3. Review the resulting service decision and why it changed. Rule scores are not probabilities; the demo sends no device commands and does not prove a completed repair.

The language-specific presentation uses original text and does not include service-manual pages or customer records. The guided route shares the production-style ranking engine, not a live production connection. Automated tests cover the synthetic ranking changes and telemetry classification.

## The problem

Vista Sepehr maintains hundreds of office printers at schools, hospitals and companies. Before this platform:

- a technician drove to the customer **to find out** what was wrong, then often drove back for the right part;
- fault codes had to be looked up by hand in **thousands of pages of PDF service manuals**;
- the workshop's hard-won lessons ("this jam is caused by a duplex unit from the wrong speed class") lived only in people's heads;
- invoices and customers lived in a **legacy FoxPro accounting system** nothing else could talk to.

## How it works

```mermaid
flowchart LR
    D[Printer at customer site] -- SNMP / embedded web server --> A[Vista Agent<br/>Windows service]
    A -- alerts, counters,<br/>diagnostic screens --> S[Web platform<br/>Next.js + PostgreSQL]
    S --> E[Fault engine<br/>rules + evidence]
    K[(Knowledge<br/>RAP library · status codes ·<br/>shop Q&A lessons)] --> E
    E --> R[Report: cause · why ·<br/>checklist · parts · manual pages]
    R --> T[Technician<br/>panel + Telegram]
    T -- "on-site observation:<br/>'no paper in area 2A'" --> E
```

1. A printer raises an alert. The platform opens a **fault case**.
2. With consent, the **agent** puts the printer into diagnostic mode remotely and captures fault counters and fault history (dC120 / dC122 / dC135).
3. The **fault engine** ranks likely causes with explicit evidence, builds an on-site checklist (including sensor tests), lists parts, and links the exact manual pages of the repair procedure (RAP).
4. The technician replies with what they see — free text in Persian or a one-tap chip. The engine **re-ranks the report** and shows what changed: new top cause, new first step, "false jam".
5. Closing a case with the real root cause turns it into knowledge for the next similar case.

## What's in this demo

| Path | What it shows |
|---|---|
| `/` | English overview and a 2-minute guided tour |
| `/demo` | The production workspace (Persian, right-to-left) on 5 sample cases: consent flow, live agent progress, reports, observations that re-rank the diagnosis, knowledge library, device profiles |
| `/ask` | **Ask the manual** — retrieval over 140 repair procedures, 120 status codes and the shop Q&A library; with an API key, an LLM answers **only from the retrieved sources** and cites them |

### The fault engine (`src/lib/fault-report.ts`, `src/lib/field-knowledge.ts`)

Deterministic and explainable — every finding carries its evidence. It combines:
- active alerts and their priority,
- fault counters (chronic vs. recent, weighted by recency in the fault history),
- the manual's status-code → repair-procedure table,
- technician observations parsed from free text (`src/lib/fault-observations.ts`),
- a **Q&A library of workshop lessons** that asks the technician the questions the manual doesn't — and, when confirmed, becomes the diagnosis.

### Ask the manual (`src/lib/ask/`)

A small retrieval-augmented generation pipeline:
- **Retrieve:** builds an index from repair procedures, status codes and workshop notes; exact fault-code matches (including Persian digits typed on a phone) are boosted over keyword matches.
- **Generate:** with `ANTHROPIC_API_KEY` set, sends only the retrieved passages to Claude with instructions to answer from them and cite source ids. Without a key, or if the API fails, it falls back to a deterministic retrieval answer — the demo always works.

## The full production system (not in this repo)

| | |
|---|---|
| **Scale** | ~80k lines of TypeScript, 120+ API routes, 60+ PostgreSQL migrations |
| **Vista Agent** | Windows service installed at customer sites: SNMP and embedded-web-server reading, remote diagnostic capture, OCR of diagnostic screens, remote panel lock, self-update, with its own test suite |
| **Legacy accounting bridge** | Two-way link to a FoxPro (DBF) accounting system: customers, invoices, receivables, parts catalog |
| **Email ingestion** | IMAP pipeline parsing device meter emails into structured snapshots with de-duplication |
| **Business apps** | Customer portal, service ledger, contracts, CRM, shop, Telegram/Bale bots, staff accounts |
| **Data** | 285+ customer organizations migrated from the legacy system, 726-item parts catalog, fault codes extracted from service-manual PDFs |
| **Ops** | Linux VPS, nginx, pm2, scripted deploys with pre-deploy backups and type checks |

## Run it

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # 16 tests: fault-code parsing, engine re-ranking, retrieval, LLM fallback
```

With Docker:

```bash
docker compose up --build    # http://localhost:3000
```

Static build (what the live demo on GitHub Pages runs — see `.github/workflows/pages.yml`): `/ask` then answers with in-browser retrieval only.

Optional — enable LLM answers in `/ask` (server deployment):

```bash
cp .env.example .env         # then set ANTHROPIC_API_KEY
```

## Tech stack

Next.js 14 (App Router) · React 18 · TypeScript (strict) · Vitest · GitHub Actions · Docker
Production also uses: PostgreSQL · Node.js services · Python (PDF extraction) · nginx · pm2

## Data and privacy

- All customer names, phone numbers and device serials are **fictitious**. Diagnostic screenshots come from the company's own workshop devices, with identifiers masked.
- Xerox service-manual page images are copyrighted, so the demo shows generated placeholders instead.

## Roadmap

- [ ] Embedding-based retrieval (pgvector) over the full manual text
- [ ] Evaluation set: 20 real technician questions, scored on whether the answer cites the correct manual page
- [ ] English UI for the workspace (i18n)

## About

Designed, built and operated by **Sina Amelasli** — technical lead at Vista Sepehr. I use AI coding tools as part of my daily workflow, and I'm interested in AI engineering for real-world industrial and service businesses.

📫 [sina.amelasl@gmail.com](mailto:sina.amelasl@gmail.com) · [LinkedIn](https://www.linkedin.com/in/sina-amelasli-torogh) · [Profile (EN/DE)](https://xeroxprime.ir/en/profile)

## License

© 2026 Sina Amelasli. **All rights reserved.** This code is published for viewing and evaluation only; no permission is granted to copy, modify, deploy or reuse it. See [LICENSE](LICENSE). Permission requests: sina.amelasl@gmail.com

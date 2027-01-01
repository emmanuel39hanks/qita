# Qita

Click a piece of land in Dubai and see which building would leave the highest land value, and why. Qita is a demo built in January 2027. The name comes from the Arabic for plot.

![Dubai map with price pills, a chart of plots by best use, and the most valuable plots](docs/screenshots/explore.png)

**Real:** plot shapes and metro stations, from OpenStreetMap contributors (ODbL).
**Sample:** prices, build costs and planning rules. They are not market data, official zoning or advice, and the shapes are not land registry plots.

## What it does

| | |
|---|---|
| ![A plot with its best use and a 3D building](docs/screenshots/plot.png) **Open a plot.** Compare four uses, see the money, move the sliders. The numbers and the 3D building change at once. | ![Three report covers in the user's own colour](docs/screenshots/report.png) **Create a branded PDF.** A best use study, a bank pack, a one-page summary or a land shortlist, with your name, colour and logo. |
| ![Three glass folders with a saved plot's card below](docs/screenshots/saved.png) **Save your work.** Folders hold plots, drawings and whole map views. Saved plots can be compared side by side. | ![85 plots found from a typed request](docs/screenshots/ask.png) **Ask in plain words.** A request becomes a checked filter. A question is answered from notes, with sources. |
| ![Drawing a plot by clicking its corners](docs/screenshots/draw.png) **Draw a plot**, or open a GeoJSON file. PostGIS measures it the same way as the stored ones. | <img src="docs/screenshots/phone.png" alt="A plot open on a phone" width="220"> **Use it on a phone.** The card becomes a bottom sheet. |

The map also has zoom, 2D and 3D, north and full screen controls, a distance tool, and layers for best use, land value and metro distance.

![Five pages from a best use study](docs/screenshots/pages.png)

## Set it up

You need [Node](https://nodejs.org) 22.9 or newer, [pnpm](https://pnpm.io/installation), and [Docker](https://docs.docker.com/get-started/get-docker/) for the database.

```bash
git clone https://github.com/emmanuel39hanks/qita.git
cd qita
pnpm install
cp .env.example .env.local   # already points at the local database
pnpm db:up                   # Postgres with PostGIS and pgvector
pnpm db:seed                 # loads 686 plots, the metro stations and the districts
pnpm dev                     # http://localhost:3000
```

That is the whole app except questions. No map key or account is needed.

### Turn on questions (optional)
Questions use Gemini through Google Cloud, which charges for use. You need a project with billing and the [gcloud CLI](https://cloud.google.com/sdk/docs/install).

```bash
gcloud auth application-default login
gcloud services enable aiplatform.googleapis.com --project YOUR_PROJECT
# put GOOGLE_CLOUD_PROJECT=YOUR_PROJECT in .env.local, then:
pnpm db:notes                # stores the planning notes with their embeddings
```

### Settings
| In `.env.local` | Needed | What it is |
|---|---|---|
| `DATABASE_URL` | Yes | Any Postgres with PostGIS and pgvector. To skip Docker, make a free [Neon](https://neon.com) database and paste its direct (not pooled) address, ending in `?sslmode=verify-full`. |
| `GOOGLE_CLOUD_PROJECT` | No | Turns on questions. |
| `GOOGLE_ACCESS_TOKEN` | No | Used instead of the gcloud sign-in, for example in a container. It lasts an hour. |
| `GEMINI_MODEL`, `EMBEDDING_MODEL` | No | Other Gemini models. After changing the second one, run `pnpm db:notes` again. |
| `TRUSTED_PROXIES` | No | How many of your own proxies stand in front of the app. Request limits need it to tell visitors apart. |

### Commands
| Command | What it does |
|---|---|
| `pnpm check` | Formatting, types, lint and tests |
| `pnpm build`, then `pnpm start` | The production app |
| `pnpm eval` | Scores the assistant with the real model. Needs questions turned on |
| `pnpm db:down` | Stops the local database and keeps its data |
| `docker build -t qita .` | One image for any container host |

### Make it yours
- **Prices, costs and rules per district:** [`districts.ts`](src/domain/planning/districts.ts).
- **Building costs, rents and margins for all plots:** [`assumptions.ts`](src/domain/feasibility/assumptions.ts).
- **Another city:** replace the two files in [`data/`](data), the districts, the metre-based coordinate system (32640) in [`schema.sql`](db/schema.sql) and [`plot.repository.ts`](src/server/plots/plot.repository.ts), and the map's first view in [`map-controller.ts`](src/features/map/map-controller.ts).

Run `pnpm db:seed` after any of these, because each plot is stored with its best use.

## How the parts fit

```mermaid
flowchart LR
  subgraph Browser
    UI[React screens] --> MC[MapController] --> ML[MapLibre]
    UI --> D1[domain: land value]
  end
  subgraph Next.js server
    R[API routes] --> S[Services] --> Repo[Repositories]
    S --> D2[domain: same code]
    S --> AI[LanguageModel]
    S --> PDF[Report pages]
  end
  ML -- vector tiles --> R
  UI -- JSON checked with Zod --> R
  Repo --> PG[(Postgres: PostGIS + pgvector)]
  AI --> G[Gemini]
```

## Architecture decisions

### MapLibre: drawing the map
- **One class owns the map.** React passes plots and the open plot to [`MapController`](src/features/map/map-controller.ts) and never calls MapLibre itself. The map library can change without touching the screens.
- **Two sources for the same plots.** Shapes come as vector tiles, because there are many corners and only some are on screen. Price pills come from a small GeoJSON list of points, because clusters must count every plot, including those off screen.
- **Filters run on the map.** A filter changes which plot ids a layer shows. No tile is fetched again.
- **3D from data.** The building is one `fill-extrusion` slab per floor, made from the buildable shape that PostGIS returned.
- **No map key.** The base map is OpenFreeMap, recoloured in [`base-style.ts`](src/features/map/base-style.ts), with open terrain data for relief.

### PostGIS: measuring the land
- **Two coordinate systems, on purpose.** Shapes are stored in degrees (EPSG:4326), which is what GeoJSON uses. Areas, setbacks and distances are measured in metres in UTM zone 40N (EPSG:32640). Measuring in degrees would give wrong areas.
- **One function measures everything.** [`site_facts()`](db/schema.sql) returns area, buildable shape after a 5 m setback, district and nearest metro. Stored, drawn and uploaded plots all use it, so they cannot disagree.
- **Nearest metro in two steps.** A GiST index finds the five closest stations quickly, in degrees. The exact distance in metres then picks one.
- **The database checks shapes.** Crossed edges, shapes outside Dubai, and plots that are too small or too big are refused with a clear message.

### Vector tiles: sending the shapes
- **PostGIS makes the tiles.** `ST_TileEnvelope` gives the tile's bounds, `ST_AsMVTGeom` clips each shape and fits it to the tile, and `ST_AsMVT` packs the result. There is no separate tile server to run.
- **The index is used.** The tile's bounds are converted to degrees to match the stored shapes. Converting every shape instead would skip the index.
- **Small tiles.** Each shape carries only its id, best use, value per m² and metro distance, which the layers need for their colours. Everything else is loaded when a plot is opened. Tiles are cached for an hour.

### Vector search: finding the right note
- **pgvector, in the same database.** Each planning note is stored with a 768-number embedding, and `<=>` (cosine distance) finds the six closest to a question. There is no second database to keep in step.
- **No vector index yet.** With 11 notes, checking all of them is exact and instant. An HNSW index starts to pay off with many thousands.
- **`gemini-embedding-2`.** Compared with `gemini-embedding-001` on 22 questions written for these notes:

  | | 001 | 2 |
  |---|---|---|
  | Right note first | 20 | 20 |
  | Right note in the top 4 | 22 | 21 |
  | Typical time for one question | 1,732 ms | 488 ms |

  It is about 3.5 times faster, with similar quality. The one note it missed came sixth, so six are sent. It uses the same Google sign-in as the chat model, so there is no extra key.
- **Changing the model means storing the notes again.** Vectors from two models cannot be compared. Run `pnpm db:notes`.

### The AI never does the maths
- It sorts a request into a filter or a question, and writes a short answer. It never writes SQL.
- A filter must match a strict Zod schema, or it is dropped.
- If an answer contains a number that is not in the facts we sent, the answer is thrown away and our own note is shown.
- `pnpm eval` scores it with the real model. Latest result: 12 of 12, twice.

### One calculator, two places
The land value code is plain TypeScript with no framework. The server uses it to rank every plot. The browser uses the same code for the sliders, so they respond without a request.

### Reports: made on the server, from the same numbers
- **The server works out every number again.** The browser sends a plot, a use and the slider changes, never results. A report cannot show a figure the calculator did not produce.
- **PDF pages are React components.** `@react-pdf/renderer` needs no browser on the server, so a report takes about half a second on a Mac. Charts are drawn as shapes, so they stay sharp in print.
- **The appraisal is its own module.** [`domain/appraisal`](src/domain/appraisal) works out quarterly cash flow, loan, IRR, NPV, a price and cost grid, and how far prices can fall before the land is worth nothing. It has its own tests.
- **Every page says it uses sample prices and is not a valuation.**

### The interface: light glass, native parts
- **One modal, with contents that change.** It is the browser's own `<dialog>`, which brings focus handling, Escape and the top layer. Going from saved plots to their report keeps the same window.
- **Blur without slow maps.** Panning stays at 60 frames a second with the glass cards on screen, measured in Chrome on a Mac.
- **Saved items stay in the browser.** There are no accounts. Stored data is checked when it is read, so an old or broken entry is dropped and the rest still loads.

### Safe with the public
- **Limits on every costly route**, counted per caller. Reports are made one at a time, and a long queue is refused.
- **Strict input.** Bodies are read up to a limit, then checked with Zod. Logos must be real PNG or JPEG files of a sensible size. SQL always uses parameters.
- **Locked-down pages.** A content security policy allows only the map's own hosts.

### Neon for the database
It is ordinary Postgres with PostGIS and pgvector, and its free plan fits a 17 MB demo. It sleeps when idle, so the first visit after a break is slower. The app only needs a `DATABASE_URL`, so any Postgres with both extensions works.

## Structure
```
src/
  domain/      Rules and maths. No framework, no network.
  contracts/   Request and response shapes, checked with Zod.
  server/      Errors and limits > services > repositories (the SQL), report pages, the AI provider
  features/    map, plot, overview, assistant, reports, saved, and explorer, which connects them
  shared/      UI parts, hooks, formatting, API client
  app/         Thin pages and routes
db/            Schema and site_facts()
scripts/       Load data, store notes, score the assistant
```
Imports only point inward, towards `domain`. `pnpm lint` fails on any import that breaks this.

## Known limits
- The setback is the same on every side, because the data does not say which side faces the road.
- Metro distance is a straight line, not a walking route.
- Limits are counted in memory, so each running copy of the app keeps its own count.
- Saved items live in one browser. They do not follow you to another device.
- The appraisal uses simple sample terms for the loan, sales and building time.

## Contributing
Issues and pull requests are welcome. Run `pnpm check` first. The same checks run on GitHub, along with the setup steps above.

## Licence
The code is under the [MIT licence](LICENSE). The map data is from OpenStreetMap contributors under the [ODbL](data/README.md). The report fonts, Inter and Noto Sans Arabic, are under the [Open Font License](src/server/reports/fonts).

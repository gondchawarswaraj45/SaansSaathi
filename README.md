# SaansSaathi
### *Breathe Better. Live Smarter.*

**Urban Air Quality Monitoring, Household Protection Planning & AI Environmental Guidance for Winter Smog Mitigation**

[![GitHub Repository](https://img.shields.io/badge/GitHub-SaansSaathi-10b981?style=for-the-badge&logo=github)](https://github.com/gondchawarswaraj45/SaansSaathi.git)
[![Backend CI](https://github.com/gondchawarswaraj45/SaansSaathi/actions/workflows/backend-ci.yml/badge.svg)](https://github.com/gondchawarswaraj45/SaansSaathi/actions/workflows/backend-ci.yml)
[![Frontend CI](https://github.com/gondchawarswaraj45/SaansSaathi/actions/workflows/frontend-ci.yml/badge.svg)](https://github.com/gondchawarswaraj45/SaansSaathi/actions/workflows/frontend-ci.yml)
[![Backend](https://img.shields.io/badge/Backend-Spring%20Boot%203.3.5%20%7C%20Java%2017-f97316?style=for-the-badge&logo=springboot)](https://spring.io/projects/spring-boot)
[![Frontend](https://img.shields.io/badge/Frontend-React%2019%20%7C%20TypeScript-38bdf8?style=for-the-badge&logo=react)](https://react.dev)
[![Database](https://img.shields.io/badge/Database-SQLite%203%20%7C%20MySQL%208.0-0284c7?style=for-the-badge&logo=sqlite)](https://www.sqlite.org/)
[![Styling](https://img.shields.io/badge/Styling-Tailwind%20CSS%20v3-06b6d4?style=for-the-badge&logo=tailwindcss)](https://tailwindcss.com)

---

## Live Deployments & Quick Links

| Resource | Link / Target | Description |
|:---|:---|:---|
| **Frontend Web App (Vercel)** | [saans-saathi-seven.vercel.app](https://saans-saathi-seven.vercel.app) | React + Vite SPA with edge rewrites and HTTP security headers |
| **Backend REST API (Render)** | [saanssaathi.onrender.com](https://saanssaathi.onrender.com) | Dockerized Spring Boot 3 service |
| **API Health Probe** | [`/api/health`](https://saanssaathi.onrender.com/api/health) | Service liveness and database readiness endpoint |
| **OpenAPI / Swagger UI (Dev)** | [`/swagger-ui.html`](http://localhost:8080/swagger-ui.html) | Interactive API documentation (enabled in dev, disabled in `prod`) |
| **System Architecture Guide** | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Technical architecture and telemetry pipeline |
| **Database Specification & ERD** | [docs/DATABASE.md](docs/DATABASE.md) | Schema, relationships ([docs/er-diagram.md](docs/er-diagram.md)), SQLite & MySQL mapping |
| **REST API Reference** | [docs/API.md](docs/API.md) | Endpoint documentation & schemas |
| **Design System & UI/UX** | [docs/DESIGN.md](docs/DESIGN.md) | CPCB 6-tier color scales, typography, and UX patterns |
| **Postman API Collection** | [docs/postman-collection.json](docs/postman-collection.json) | Importable API collection |
| **Deployment Playbook** | [suggestions/09_production_deployment_playbook.txt](suggestions/09_production_deployment_playbook.txt) | Cloud setup reference notes |
| **Pitch & Showcase Notes** | [suggestions/10_documentation_and_submission_showcase.txt](suggestions/10_documentation_and_submission_showcase.txt) | Hackathon presentation and overview notes |

---

## Overview & Problem Context

During North Indian winter months, **atmospheric temperature inversion** traps cold surface air beneath warmer air aloft, causing vehicular exhaust, road dust, and smoke particulates to accumulate near breathing height—especially during early mornings (`06:00 AM – 10:00 AM`) and late evenings.

Single city-wide AQI numbers leave families guessing what action to take for an elderly asthma patient, a school-aged child, or indoor cooking exposure. **SaansSaathi** (*सांस साथी — "Your Breath Companion"*) pairs **homepage-first live public AQI monitoring** with personalized household protection workflows:

- **Zero-Friction Public Preview (`/`)**: Anyone can immediately check live AQI, pollutants ($PM_{2.5}$, $PM_{10}$, $NO_2$, $SO_2$, $CO$, $O_3$), weather, smog timing windows, and practical protection guides via city selector, search, or browser GPS—without logging in first.
- **No Fake Demo Data**: Starts with clean reference catalogs (cities, CPCB pollutants, clean-air challenges, and monitoring station coordinates) and **zero predefined user accounts** or hardcoded default readings. Every enrolled user supplies their own location, household members, and home assessment.

---

## System Architecture

```mermaid
flowchart TD
    subgraph Client ["Frontend (React 19 + TypeScript + Vite)"]
        Landing["Public Landing & Live AQI Check (/)"]
        Shell["App Shell (Collapsible Sidebar, ProfileMenu, Footer, Dark/Light Theme)"]
        Dashboard["Dashboard & 24h Curve (Recharts)"]
        MapView["Interactive Station Map (Leaflet + OpenStreetMap)"]
        Family["Family Protection Matrix (/family)"]
        Indoor["Indoor Guide & Clean Air Room (/indoor)"]
        Planner["Diurnal Routine Planner (/planner)"]
        Assistant["SaansSaathi Air Assistant (/chat)"]
        Profile["Profile, Locations, Password & Account Delete (/profile)"]
        Store["Zustand Auth & Theme Stores + Axios JWT Interceptors"]
    end

    subgraph Backend ["Backend (Java 17 + Spring Boot 3.3.5)"]
        Security["Spring Security (Stateless JWT HS256 + 401 Entry Point)"]
        Controllers["REST Controllers (/api/*)"]

        subgraph CoreServices ["Core Services Layer"]
            AQIService["AirQualityService + CPCB Piecewise Linear Engine"]
            MapService["MapDataController (Live Station Aggregation)"]
            RecEngine["Family Recommendation Engine"]
            IndoorSvc["IndoorAirService"]
            PlannerSvc["RoutinePlannerService"]
            ChatSvc["Air Assistant Service (Medical Guardrails + Multi-Tier Fallback)"]
            NotifSvc["Notification & Challenge Services"]
            Scheduler["AqiAlertJob (30-min Threshold Scheduler)"]
        end

        JPA["Spring Data JPA Repositories"]
    end

    subgraph ExternalAndData ["Database & External Telemetry / AI"]
        DB[("Embedded SQLite 3 (Default) / MySQL 8.0")]
        OpenMeteo[("Open-Meteo Air Quality, Geocoding & Weather APIs")]
        ChatAPI[("OpenAI-Compatible Chat API (e.g. Groq) + Gemini Fallback")]
    end

    Landing --> Store
    Shell --> Store
    Dashboard --> Store
    MapView --> Store
    Family --> Store
    Indoor --> Store
    Planner --> Store
    Assistant --> Store
    Profile --> Store

    Store --> Security
    Security --> Controllers
    Controllers --> CoreServices
    CoreServices --> JPA
    JPA --> DB
    AQIService -.-> OpenMeteo
    MapService -.-> OpenMeteo
    ChatSvc -.-> ChatAPI
    Scheduler --> NotifSvc
```

*For deeper architectural details, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).*

---

## Core Features & Routes

### 1. Public Landing & Live Location Check (`/`, `/about`, `/privacy`, `/terms`)
- Live outdoor air quality lookup by dropdown city, search query, or browser geolocation (`Use My Location`), powered by Open-Meteo telemetry and CPCB sub-index calculations.
- Visual guides explaining morning temperature inversion windows (`06:00 AM – 10:00 AM` peak vs. `01:00 PM – 03:30 PM` ventilation window), Clean Air Room preparation, Household Care, N95 protection, and FAQs.

### 2. Live Dashboard & Diurnal Analytics (`/dashboard`)
- Displays dominant CPCB AQI sub-index calculated via piecewise linear interpolation:
  $$\text{AQI} = \frac{I_{\text{high}} - I_{\text{low}}}{B_{\text{high}} - B_{\text{low}}} \times (C - B_{\text{low}}) + I_{\text{low}}$$
- Tracks $PM_{2.5}$, $PM_{10}$, $NO_2$, $SO_2$, $CO$, and $O_3$ alongside live temperature, humidity, wind speed, a 24-hour diurnal curve (`Recharts`), location switching/saving, and tailored household guidance.

### 3. Interactive Geospatial Pollution Map (`/map`)
- Leaflet + OpenStreetMap view plotting reference monitoring stations across India with CPCB color-coded AQI badges.
- Region filter, severity filter, station search, GPS locate-me, station drill-down popup (PM2.5, PM10, timestamp, advisory), and one-click `Set Location` integration.

### 4. Personalized Family Protection Matrix (`/family`)
- Enroll real household members by age group (`INFANT`, `CHILD`, `ADULT`, `SENIOR`), sensitivity profile (e.g., asthma/respiratory, cardiac, pregnancy), and daily outdoor exposure hours.
- Evaluates personalized risk tiers against current local AQI and outputs targeted daily precautions.

### 5. Indoor Air Quality & Clean Air Room (`/indoor`)
- 3-step residential assessment (room count, kitchen fuel, exhaust ventilation, air purifier availability, incense/coil use, budget) and Outdoor vs. Indoor differential view.
- Interactive **5-Step Clean Air Room Blueprint** checklist plus a low-cost **DIY Box Fan + MERV-13 / HEPA** purifier build guide.

### 6. Smart Daily Routine Planner (`/planner`)
- Synchronizes daily routines (commute, exercise, errands, ventilation) with winter inversion hours and surfaces optimal low-exposure outdoor windows.

### 7. SaansSaathi Air Assistant (`/chat`)
- Enriches each query with the user's enrolled family profile, latest home assessment, and current city AQI.
- Enforces strict medical safety guardrails (never diagnoses or alters medications; includes emergency guidance and precautionary disclaimer).
- **3-tier resilient execution**:
  1. Primary OpenAI-compatible Chat Completion API (`CHAT_API_KEY` / `CHAT_API_URL`, default Groq `openai/gpt-oss-120b`).
  2. Secondary Google Gemini API fallback (`GEMINI_API_KEY`, default `gemini-1.5-flash`).
  3. Built-in offline rule-based environmental guidance engine when external API keys or connectivity are absent.

### 8. Notifications, Challenges, Profile & Preferences (`/notifications`, `/challenges`, `/profile`, `/settings`, `/admin`)
- Automated background threshold alert checks (`AqiAlertJob`), 10 structured clean-air habits challenges, bidirectional Dark/Light theme persistence (`saanssaathi_theme`), saved locations manager, password updates, and full cascading account deletion (`DELETE /api/auth/me`).

---

## CPCB Air Quality Index Standard

| AQI Band | Category | Color Code | Primary Guidance |
|:---:|:---:|:---:|:---|
| **0 – 50** | **Good** | `#55A630` | Minimal impact; safe for outdoor activity and natural ventilation. |
| **51 – 100** | **Satisfactory** | `#80B918` | Minor breathing discomfort to sensitive individuals. |
| **101 – 200** | **Moderate** | `#FFB703` | Discomfort for people with asthma, lung, or heart conditions, children, and seniors. |
| **201 – 300** | **Poor** | `#FB8500` | Discomfort on prolonged exposure; avoid morning outdoor workouts. |
| **301 – 400** | **Very Poor** | `#D90429` | Respiratory illness on prolonged exposure; seal rooms and use N95/N99 masks outdoors. |
| **401 – 500+** | **Severe** | `#6B0504` | Health risk even for healthy individuals; stay indoors inside a Clean Air Room. |

---

## Environment Variables Reference

Template files are provided at [`.env.example`](.env.example), [`backend/.env.example`](backend/.env.example), and [`frontend/.env.example`](frontend/.env.example).

### Backend (`backend/.env` or Cloud Service Environment)

| Variable | Required | Default (`application.yml` / `prod`) | Description |
|:---|:---:|:---|:---|
| `SPRING_PROFILES_ACTIVE` | No | `dev` (use `prod` in Docker/cloud) | Active Spring profile (`dev`, `prod`, or `test`) |
| `PORT` | No | `8080` | HTTP port bound by Spring Boot |
| `DB_URL` | No | `jdbc:sqlite:saanssaathi.db` (`jdbc:sqlite:/data/saanssaathi.db` in `prod`) | JDBC URL (SQLite file path or MySQL connection string) |
| `DB_DRIVER` | No | `org.sqlite.JDBC` | JDBC driver class (`com.mysql.cj.jdbc.Driver` for MySQL) |
| `DB_PLATFORM` | No | `org.hibernate.community.dialect.SQLiteDialect` | Hibernate SQL dialect |
| `HIBERNATE_DIALECT` | No | `org.hibernate.community.dialect.SQLiteDialect` | Explicit Hibernate dialect override |
| `FLYWAY_ENABLED` | No | `false` | Toggle Flyway migrations |
| `SPRING_DATASOURCE_USERNAME` | MySQL only | *(none)* | Database username when using MySQL |
| `SPRING_DATASOURCE_PASSWORD` | MySQL only | *(none)* | Database password when using MySQL |
| `JWT_SECRET` | **Yes (`prod`)** | Dev-only fallback string | Random 32+ character HMAC-SHA256 signing secret |
| `FRONTEND_URL` | Yes (`prod`) | `http://localhost:5173` | Comma-separated allowed CORS origins or wildcard patterns (e.g. `https://saans-saathi-seven.vercel.app`) |
| `CHAT_API_KEY` | Recommended | *(Fallback)* | API key for primary OpenAI-compatible Chat API (Groq) |
| `CHAT_API_URL` | No | `https://api.groq.com/openai/v1/chat/completions` | Chat completions endpoint URL |
| `CHAT_API_MODEL` | No | `openai/gpt-oss-120b` | Model identifier for Chat API |
| `GEMINI_API_KEY` | Optional | *(Fallback)* | Optional Google Gemini fallback API key |
| `OPENAQ_API_KEY` | Optional | *(Unauthenticated Open-Meteo)* | Optional key for extended OpenAQ v3 usage |

### Frontend (`frontend/.env.local` or Hosting Provider Environment)

| Variable | Required | Example | Description |
|:---|:---:|:---|:---|
| `VITE_API_BASE_URL` | Yes (for separate origin deploy) | `http://localhost:8080/api` (dev) or `https://saanssaathi.onrender.com/api` (prod) | Full backend API base URL including `/api` (or `/api` behind Nginx reverse proxy) |

---

## Quick Start

### Prerequisites
- **Java**: OpenJDK 17+
- **Maven**: 3.8+
- **Node.js**: v20+ recommended

### Option 1: Local Development (Zero-Setup SQLite)

1. **Clone & configure environment (optional for local dev)**:
   ```bash
   git clone https://github.com/gondchawarswaraj45/SaansSaathi.git
   cd saansSaathi
   ```
   Optionally copy `backend/.env.example` to `backend/.env` and add your `CHAT_API_KEY` (the backend reads `backend/.env` automatically via `spring.config.import`).

2. **Start the Backend**:
   ```bash
   cd backend
   mvn spring-boot:run
   ```
   - API runs at `http://localhost:8080` (`GET /api/health`)
   - Embedded SQLite database initializes at `backend/saanssaathi.db` with 30 reference cities, 8 criteria pollutants, 10 clean-air challenges, 8 monitoring station coordinates, and **zero predefined users**.

3. **Start the Frontend**:
   ```bash
   cd ../frontend
   npm install
   npm run dev
   ```
   - Opens at `http://localhost:5173`
   - Explore the live public AQI preview right on `/`, then click **Create Account** (`/register`) to enroll your own household.

### Option 2: Docker Compose (MySQL + Spring Boot + Nginx Frontend)

```bash
cp .env.example .env
# Edit .env to set strong JWT_SECRET, database passwords, and optional CHAT_API_KEY
docker compose up --build -d
```
- Frontend (Nginx): `http://localhost:3000`
- Backend API: `http://localhost:8080/api/health`

---

## Cloud Deployment

- **Backend (Render Docker)**: Configured via [`render.yaml`](render.yaml) and [`backend/Dockerfile`](backend/Dockerfile). Set Root Directory to `backend`, configure `SPRING_PROFILES_ACTIVE=prod`, `DB_URL=jdbc:sqlite:/tmp/saanssaathi.db` (free tier) or `/data/saanssaathi.db` (with persistent disk), `JWT_SECRET`, `CHAT_API_KEY`, and `FRONTEND_URL`.
- **Frontend (Vercel)**: Connect the repository with Root Directory set to `frontend`, Vite preset, and `VITE_API_BASE_URL=https://saanssaathi.onrender.com/api`. Client-side routing rewrites and security headers are defined in [`frontend/vercel.json`](frontend/vercel.json).

---

## Automated Tests & Verification

```bash
# 1. Backend JUnit 5 & Integration Tests (36 tests across 12 test suites)
cd backend
mvn test

# 2. Frontend Type-Check, Lint, Vitest Suite (15 tests across 5 files) & Build
cd ../frontend
npm run type-check
npm run lint
npm test
npm run build
```

Both pipelines run automatically via GitHub Actions on push/PR ([Backend CI](.github/workflows/backend-ci.yml) & [Frontend CI](.github/workflows/frontend-ci.yml)).

---

## Repository Layout

```text
saansSaathi/
├── .github/workflows/     # Backend & Frontend GitHub Actions CI workflows
├── backend/               # Java 17 + Spring Boot 3 REST API, Dockerfile, .env.example
├── frontend/              # React 19 + TypeScript + Vite SPA, Dockerfile, nginx.conf, vercel.json
├── docs/                  # Architecture, Database, API, Design System, ERD & Postman collection
├── suggestions/           # Design, deployment, and pitch reference notes
├── docker-compose.yml     # Full-stack Docker setup (MySQL + Spring Boot + Nginx)
├── render.yaml            # Render blueprint deployment definition
├── .env.example           # Root Docker Compose environment template
└── README.md
```

---

## Attribution

- **Author & Maintainer**: **Swaraj Gondchawar** ([@gondchawarswaraj45](https://github.com/gondchawarswaraj45))
- **Open Data & Standards**:
  - Central Pollution Control Board (CPCB) National Air Quality Index guidelines
  - Open-Meteo Air Quality, Geocoding & Weather APIs
  - OpenStreetMap & CartoDB / Leaflet map tiles

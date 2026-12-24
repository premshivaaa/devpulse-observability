**Live Demo:** https://devpulse-observability.vercel.app

# DevPulse — Cloud Microservices & Log Observability Dashboard

DevPulse is a full-stack observability demo for monitoring microservices through a single dashboard. It brings service health, structured application logs, request latency, error rates, and threshold-based alerts together so a developer or operator can quickly spot changes in service behavior.

## 1. Project Overview & Executive Pitch

Cloud applications are made up of services whose health is difficult to assess from isolated logs and metrics. DevPulse provides a lightweight workflow for registering services, ingesting their telemetry, and exploring the resulting operational signals in one place.

The dashboard combines near-real-time service telemetry and centralized log ingestion with hourly latency and log-volume analytics. Error-rate thresholds surface services whose recent failures need attention, while a traffic simulator makes the experience easy to explore without connecting a real application. DevPulse is a practical demonstration of cloud and DevOps observability patterns—not a replacement for a production-grade monitoring platform.

## 2. Key Capabilities

- **JWT Authentication and tenant isolation:** Register or sign in with an email and password. The API issues a JWT, and the client attaches it to authenticated requests. Services are associated with their owning user, and service and log endpoints restrict access to that user's services.
- **Service Telemetry Registry:** Register services by name and environment; review their health, uptime, and configured error-rate threshold.
- **Centralized Log Ingestion Engine:** Submit structured `INFO`, `WARN`, `ERROR`, and `FATAL` entries with timestamps, response times, stack traces, and metadata. Browse and filter ingested logs.
- **Interactive Recharts Analytics:** Explore summary metrics, hourly log volume by severity, error distribution, and average response latency.
- **Alert Threshold Engine:** Configure an error-rate threshold for each service. Recent error rates are compared with that threshold and exceeded thresholds appear as dashboard alerts; incoming logs also update service health.
- **Live Traffic Simulator:** Generate sample log traffic across registered services to populate charts and exercise the dashboard.

## 3. Architecture & Technology Stack

DevPulse uses a three-tier MERN data flow:

1. **Presentation — React, Vite, Tailwind CSS, Recharts:** The single-page client renders the dashboard, service views, log table, and charts. It requests metrics and logs from the API on a five-second polling interval.
2. **API and application logic — Express 5 (ES modules), Zod, Winston, Morgan, Helmet:** Express exposes authentication, service, log, metrics, and health endpoints. Zod validates incoming data; JWT middleware protects API operations; Winston records application logs; Morgan streams HTTP request logs into Winston; Helmet sets security-related HTTP headers.
3. **Persistence — MongoDB and Mongoose:** Mongoose models users, services, and log entries and stores them in the database configured by `MONGO_URI` (for example, a MongoDB Atlas cluster).

### Monorepo layout

```text
client/
  src/
    components/   Reusable dashboard, status, and log-table components
    context/      Authentication context
    hooks/        Metrics polling hook
    pages/        Login, dashboard, and service-detail views
    services/     API client and request configuration
  .env.example    Vite API URL
  package.json    Client scripts and dependencies
server/
  src/
    config/       MongoDB connection
    controllers/  Authentication, service, and log handlers
    middleware/   Authentication and centralized error handling
    models/       User, Service, and LogEntry Mongoose schemas
    routes/       Express API routes
    utils/        AppError, Winston logger, seed script, and API smoke test
    index.js      Express app and server startup
  .env.example    Server and database configuration
  package.json    Server scripts and dependencies
```

The client and server are separate npm packages. Install dependencies and run scripts from the corresponding `client` or `server` directory.

## 4. Step-by-Step Installation & Run Guide

### Prerequisites

- Node.js and npm
- A MongoDB database, such as a MongoDB Atlas cluster, with network access enabled for your machine

### Clone and configure

In PowerShell:

```powershell
git clone https://github.com/premshivaaa/devpulse-observability.git
Set-Location devpulse-observability
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```

Edit `server\.env` and set `MONGO_URI` to your database connection string and `JWT_SECRET` to a strong, private secret. The example file also sets the API port to `5000`, `NODE_ENV` to `development`, and the allowed client origin to `http://localhost:5173`. The client example points `VITE_API_URL` at `http://localhost:5000/api`; change it only if your API uses a different address.

### Install dependencies and seed demo data

From the repository root, install the two packages separately:

```powershell
Set-Location server
npm install
npm run seed
```

In a second PowerShell terminal, from the repository root:

```powershell
Set-Location client
npm install
```

> **Important:** `npm run seed` deletes the existing `LogEntry`, `Service`, and `User` documents in the database named by `MONGO_URI` before creating the demo account, four services, and sample logs. Use a dedicated development/demo database; do not run the seed script against data you need to keep.

### Start the application

In one terminal, from `server`:

```powershell
npm run dev
```

In another terminal, from `client`:

```powershell
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`) and sign in with:

```text
Email:    demo@devpulse.io
Password: DevPulse@123
```

## 5. Code0 (CodeZero) AI Development Log

The following development tasks document implementation and verification details for the repository:

| Activity                                               | Task Assigned to Code0                                                                                                                    | Code0 Assistance & Plan                                                                                                                                                                 | Independent Verification & Refactoring                                                                                                                                                                                                          | Final Outcome                                                                                               |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| **Activity 1 — Log persistence and metrics filtering** | Add the `LogEntry` Mongoose schema, a compound `{ serviceId: 1, timestamp: -1 }` index, and correct service-filtered metrics aggregation. | Added the schema and compound index, then cast `serviceId` to `mongoose.Types.ObjectId` in aggregation `$match` stages because aggregation pipelines do not apply normal query casting. | The API smoke test creates a service and log, then requests metrics filtered by that service ID and checks the returned summary. This exposed the aggregation filter issue; the smoke test was kept as a regression check.                      | Service-filtered metrics use the correct ObjectId type, and log lookups have a compound service/time index. |
| **Activity 2 — Centralized API errors**                | Implement consistent Express 5 async error handling with `AppError` and `errorMiddleware.js`.                                             | Added an operational error type and centralized middleware for validation, casting, duplicate-key, authentication, and unexpected errors.                                               | Checked the middleware's response behavior across error classes and the `NODE_ENV` guard: stack details are included only in development, while production responses suppress internal stack traces and avoid exposing internal error messages. | Errors share a predictable JSON response, with internal details withheld in production.                     |
| **Activity 3 — Safe metrics polling**                  | Implement the custom React `useFetchMetrics` polling hook and clean up timers and requests on unmount.                                    | Added a five-second polling cycle with `AbortController` cancellation and interval cleanup.                                                                                             | Verified cleanup clears the interval and aborts in-flight requests; active-state checks prevent updates after unmount, and starting a new cycle cancels its predecessor to avoid overlapping requests.                                          | Dashboard polling can be paused and cleaned up safely when the component unmounts or its inputs change.     |
| **Activity 4 — Structured server and HTTP logs**       | Configure native ES Module Winston file logging and integrate Morgan request logs.                                                        | Configured Winston's error-level `logs/error.log` and all-level `logs/combined.log` file transports, with a development console transport.                                              | Confirmed Morgan uses its combined request format and streams each request line to Winston; paths are resolved relative to the module and the logs directory is created when needed.                                                            | Application and HTTP request logs are written through one logger to the configured local files.             |

## Demo & Screenshots

![DevPulse dashboard](docs/screenshots/dashboard.png)

![DevPulse charts](docs/screenshots/charts.png)

![DevPulse services](docs/screenshots/services.png)

![DevPulse logs](docs/screenshots/logs.png)

## 6. Testing & Known Limitations

### API smoke tests

The six-step end-to-end API smoke test exercises health, authentication, service creation, log ingestion, metrics aggregation, and service cleanup. Start the backend with its database configured and seeded, then run the test from the `server` directory in another terminal:

```powershell
Set-Location server
npm test
```

The test targets `http://localhost:5000/api`, so keep the backend running on port `5000` while the test runs. It logs in with the demo account, creates a uniquely named test service, ingests a log, checks the filtered metrics summary, and deletes the test service.

### Known limitations

- **HTTP polling, not push updates:** The dashboard refreshes metrics and logs every five seconds using HTTP requests; it does not use WebSockets or Server-Sent Events.
- **Local file logging without rotation:** Winston writes to local `server/logs/error.log` and `server/logs/combined.log`. The application does not configure log rotation or centralized log storage.
- **Demo-grade tenant isolation:** Service and Log endpoints isolate data by the authenticated user's `ownerId`. This application is still a demo, not a production-grade observability service; review authentication, authorization, operational controls, and deployment security before production use.
- **Seed script is destructive:** Seeding clears the configured database's user, service, and log collections before inserting demo data. Keep it confined to a disposable development database.

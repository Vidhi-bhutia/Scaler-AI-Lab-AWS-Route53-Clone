# Amazon Route 53 Console Clone

This project is a functional, pixel-perfect clone of the **Amazon Route 53** web application console. It supports user authentication, Hosted Zone CRUD operations, record set creation (A, AAAA, CNAME, TXT, MX, NS, SRV, CAA), routing policy configurations (Simple, Weighted, Latency, Failover), and importing/exporting records via standard BIND zone files or JSON.

---

## Architecture Overview

The system follows a classic decoupled client-server architecture:

```
┌─────────────────────────────────┐
│       Next.js Frontend          │  (Port 3000)
│    (App Router, TypeScript)     │
│   Styled with Vanilla CSS to    │
│   replicate AWS Console Theme   │
└────────────────┬────────────────┘
                 │
                 │ HTTP / JSON (CORS)
                 ▼
┌─────────────────────────────────┐
│        FastAPI Backend          │  (Port 8000)
│   (Python REST API, SQLAlchemy) │
└────────────────┬────────────────┘
                 │
                 │ SQL Queries
                 ▼
┌─────────────────────────────────┐
│         SQLite Database         │  (route53.db file)
│      Persistent Storage         │
└─────────────────────────────────┘
```

1. **Frontend (Next.js):**
   - Built on Next.js 16 (App Router) and TypeScript.
   - Styled entirely with **Vanilla CSS** (`globals.css`) mimicking the **AWS Cloudscape Design System** (custom dark top bar, service search, sidebar layouts, dense data tables, paginated filters, right drawers, warning modals, and slide-up toast notifications).
   - Mock JWT-like stateless session signing to manage persistent authentication.

2. **Backend (FastAPI):**
   - Built with FastAPI for high-performance endpoints.
   - SQLite for lightweight SQL storage.
   - Robust BIND zone file parser that aggregates duplicate record lines into unified, newline-separated Route 53 record sets.

3. **Database (SQLite):**
   - Stores users, hosted zones, and DNS records.
   - Auto-creates NS and SOA records upon Hosted Zone registration.

---

## Database Schema

The database consists of three primary tables configured in [models.py](file:///c:/Users/LENOVO/OneDrive/Desktop/Projects/Scaler%20AI%20Labs%20Assignment/backend/models.py):

### 1. `users`
Stores credentials for the AWS Sign-in page.
* `id` (INTEGER, PK, Auto-increment)
* `username` (VARCHAR, Unique, Indexed)
* `password_hash` (VARCHAR) - PBKDF2 hashed password
* `email` (VARCHAR, Nullable)

### 2. `hosted_zones`
Represents Route 53 Hosted Zones.
* `id` (VARCHAR, PK) - Custom random string starting with `Z` (e.g. `Z0123456789ABCDEF`)
* `name` (VARCHAR, Indexed) - Domain name (always normalized to end with a dot, e.g. `scaler.com.`)
* `type` (VARCHAR) - `Public` or `Private`
* `comment` (VARCHAR, Nullable) - Short description
* `record_count` (INTEGER) - Automatic record tally synchronization
* `created_at` (DATETIME) - Creation timestamp

### 3. `dns_records`
Stores DNS records associated with a hosted zone.
* `id` (VARCHAR, PK) - UUID string
* `hosted_zone_id` (VARCHAR, FK -> `hosted_zones.id` on delete CASCADE)
* `name` (VARCHAR, Indexed) - Normalized fully-qualified domain name (e.g. `www.scaler.com.`)
* `type` (VARCHAR, Indexed) - `A`, `AAAA`, `CNAME`, `TXT`, `MX`, `NS`, `PTR`, `SRV`, `CAA`
* `value` (TEXT) - Newline-separated list of target IPs/addresses (empty if Alias is true)
* `ttl` (INTEGER, Nullable) - Cache time-to-live in seconds (null if Alias is true)
* `routing_policy` (VARCHAR) - `Simple`, `Weighted`, `Latency`, `Failover`
* `weight` (INTEGER, Nullable) - Weight value (0-255) for Weighted routing
* `set_identifier` (VARCHAR, Nullable) - Route 53 differentiator label
* `alias` (BOOLEAN) - Flag indicating Route 53 alias redirection
* `alias_target` (VARCHAR, Nullable) - Resource record destination (e.g. S3 endpoint)

---

## API Overview

All requests should carry the `Authorization: Bearer <token>` header, except public login/register routes.

### 1. Authentication
* `POST /auth/register` - Create a user account.
* `POST /auth/login` - Authenticate credentials; returns signed token and user profile.
* `GET /auth/me` - Validates session and returns current user details.

### 2. Hosted Zones
* `GET /hosted-zones` - Lists all zones (supports `?search=query` filter).
* `POST /hosted-zones` - Creates a new hosted zone and automatically adds standard SOA and NS records.
* `GET /hosted-zones/{zone_id}` - Detailed hosted zone view with its associated records list.
* `PATCH /hosted-zones/{zone_id}` - Modify comment/description.
* `DELETE /hosted-zones/{zone_id}` - Deletes the hosted zone and cascades deletion of its records.

### 3. DNS Records
* `GET /hosted-zones/{zone_id}/records` - List records within a zone (supports `?search=query` filter).
* `POST /hosted-zones/{zone_id}/records` - Add a new record set (normalizes the domain suffix and validates duplicate name/type/set-id combos).
* `PATCH /hosted-zones/{zone_id}/records/{record_id}` - Update record values, TTL, routing, weight, or alias fields (Record name and type are immutable).
* `DELETE /hosted-zones/{zone_id}/records/{record_id}` - Remove a record set (Default SOA/NS are protected and cannot be deleted).
* `POST /hosted-zones/{zone_id}/records/bulk-delete` - Delete multiple selected records at once.

### 4. BIND Import & Export
* `POST /hosted-zones/{zone_id}/import-bind` - Import a standard BIND zone file (grouping duplicate entries and protecting existing SOA/NS).
* `GET /hosted-zones/{zone_id}/export-bind` - Download standard BIND formatted `.zone` configuration.
* `GET /hosted-zones/{zone_id}/export-json` - Download a complete zone and records dump in JSON format.

---

## Setup & Running Locally

Ensure you have **Node.js (v18+)** and **Python (v3.10+)** installed.

### 1. Start the FastAPI Backend
Open a terminal in the root workspace folder:
```bash
# Navigate to backend
cd backend

# Create a virtual environment
python -m venv .venv

# Activate the virtual environment
# On Windows:
.venv\Scripts\activate
# On macOS/Linux:
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Create and Seed the SQLite Database
python seed.py

# Start the development server
python -m uvicorn main:app --reload --port 8000
```
The API server will run at `http://localhost:8000`. You can explore the interactive documentation (Swagger) at `http://localhost:8000/docs`.

### 2. Start the Next.js Frontend
Open a new terminal window in the root workspace folder:
```bash
# Navigate to frontend
cd frontend

# Install package dependencies
npm install

# Build & Run in development mode
npm run dev
```
Open your browser and navigate to `http://localhost:3000`.

---

## Seeding & Authentication Details
The database seeder `seed.py` creates a default admin user, three hosted zones (`scaler.com.`, `internal.scaler.local.`, `mycoolapp.io.`), and a series of address (A), mapping (CNAME), text (TXT), and alias records.

Use the following credentials to sign in on the portal:
* **Username:** `admin`
* **Password:** `password123`

---

## Verification & Testing
To run the python backend unit tests verifying the BIND parser and exporter:
```bash
cd backend
.venv\Scripts\python -m unittest test_bind.py
```
To verify the frontend TypeScript and build configurations:
```bash
cd frontend
npm run build
```
Both backend unit tests and frontend compilation have been validated.

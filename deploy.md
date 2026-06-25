# Deployment Guide - AWS Route 53 Console Clone

This guide explains how to deploy the frontend and backend of the Route 53 Clone to production cloud environments (Vercel + Render/Railway).

---

## 1. Deployment Strategy: Separate Hosts

Because this application uses an **SQLite database**, we must deploy the frontend and backend on **separate platforms**:

1. **Frontend (Next.js):** Deploy on **Vercel** (which is optimized for Next.js, fast static generation, and edge hosting).
2. **Backend (FastAPI + SQLite):** Deploy on **Render**, **Railway**, or **Fly.io** with a **Persistent Disk Volume**.
   * *Why not Vercel for the backend?* Vercel's serverless functions are stateless, read-only during runtime, and shut down when idle. Any updates to your SQLite database file (`route53.db`) on Vercel will be lost immediately when the function restarts.

---

## 2. Deploying the FastAPI Backend (Render Example)

Render offers a free tier that supports persistent disks and is easy to set up.

### Step-by-Step:
1. Sign up/Log in to **[Render](https://render.com/)**.
2. Click **New +** and select **Web Service**.
3. Connect your GitHub repository containing this project.
4. Configure the Web Service settings:
   - **Name:** `route53-backend` (or custom)
   - **Environment:** `Python`
   - **Root Directory:** `backend`
   - **Build Command:** `pip install -r requirements.txt` (Do **not** run `python seed.py` here, because the persistent volume is not mounted during Render's build phase).
   - **Start Command:** `python -m uvicorn main:app --host 0.0.0.0 --port $PORT` (The seeder will automatically run on startup during the runtime phase, once the persistent disk is fully mounted).
5. **Attach a Persistent Disk:**
   - Scroll down to **Disks** and click **Add Disk**.
   - **Name:** `database-disk`
   - **Mount Path:** `/data`
   - **Size:** `1 GiB`
6. **Set Environment Variables:**
   - Under **Environment Variables**, click **Add Environment Variable**:
     - Key: `DATABASE_URL`
     - Value: `sqlite:////data/route53.db` (this writes the database directly inside the persistent mount path `/data`, ensuring it persists across restarts!).
7. Click **Create Web Service**.

Once deployed, Render will provide you with a backend URL, for example: `https://route53-backend.onrender.com`.

---

## 3. Deploying the Next.js Frontend (Vercel)

Vercel will build and serve your static and dynamic Next.js routes.

### Step-by-Step:
1. Log in to the **[Vercel Dashboard](https://vercel.com/)**.
2. Click **Add New...** and select **Project**.
3. Import your GitHub repository.
4. Configure the Vercel settings:
   - **Root Directory:** Click *Edit* and select the `frontend` folder.
   - **Framework Preset:** `Next.js` (detected automatically).
5. **Set Environment Variables:**
   - Under **Environment Variables**, expand the tab and add:
     - **Key:** `NEXT_PUBLIC_API_URL`
     - **Value:** `https://route53-backend.onrender.com` (use your actual Render backend URL *without* a trailing slash).
6. Click **Deploy**.

Vercel will build your static pages and provide you with a frontend URL like `https://route53-clone.vercel.app`.

---

## 4. CORS Configuration

CORS (Cross-Origin Resource Sharing) is a browser security mechanism that blocks a webpage on one domain from making requests to an API on a different domain.

### How it is configured in this project:
In [backend/main.py](file:///c:/Users/LENOVO/OneDrive/Desktop/Projects/Scaler%20AI%20Labs%20Assignment/backend/main.py), we configured the CORS middleware using `allow_origins=["*"]`:
```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```
Because of `allow_origins=["*"]`, **your API backend will automatically accept requests from your Vercel deployment link** out of the box. No manual CORS adjustments are required to get the connection working.

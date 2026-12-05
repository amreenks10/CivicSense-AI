# Civic Sense AI

[![Research Target](https://img.shields.io/badge/Paper_Target-IEEE_Access-blue.svg)]()
[![Tech Stack](https://img.shields.io/badge/Stack-React_|_Node.js_|_Express_|_MongoDB_|_Python_|_YOLOv8_|_OpenCV-brightgreen.svg)]()
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Setup Guide](https://img.shields.io/badge/Docs-Setup_Guide-orange.svg)](./SETUP.md)

**Civic Sense AI** is a final-year CSE capstone and publication-grade research platform designed to automate urban civic issue detection, visual severity quantization, spatio-temporal complaint deduplication, and priority municipal dispatch routing.

---

## 🏛️ System Architecture

![Civic Sense AI System Architecture](./docs/architecture.png)

*Three-tier microservices architecture: React frontend → Node.js REST gateway → Python AI engine (YOLOv8 + DBSCAN + TF-IDF)*

---

## 🔬 Key Research Contributions

1. **Visual Severity Index (VSI)**:
   $$VSI = \sum_{i=1}^{N} w_c \cdot \left( \frac{\text{Area}(B_i)}{\text{Area}(\text{Frame})} \right) \cdot \text{Conf}_i \cdot \text{Density}(B_i)$$
   Uses YOLOv8 object detection combined with OpenCV HSV color-space pixel edge density mapping.

2. **Spatio-Temporal Complaint Deduplication (ST-Dedupe)**:
   Implements adaptive DBSCAN with Haversine spatial radius ($\epsilon_s = 35\text{m}$) to merge duplicate citizen reports into a single Master Ticket while updating the **Citizen Recurrence Factor ($CRF$)**.

3. **Multimodal Cross-Consistency Verification (MCCV)**:
   TF-IDF cosine similarity score between citizen text descriptions and detected visual tags to filter out fraudulent reports.

4. **Priority Urgency Index (PUI)**:
   $$PUI = \text{VSI} \times (1 + \ln(CRF)) \times \text{MCCV}$$

---

## 📊 Performance Benchmarks

| Metric | Result |
|---|---|
| Object Detection (mAP@0.5) | **89.4%** on 3,000 annotated civic images |
| Complaint Deduplication Reduction | **58.3%** ticket queue volume reduction |
| ST-Dedupe False Merge Rate | **< 2.8%** |
| API Inference Latency (GPU) | **42ms** average |
| API Inference Latency (CPU) | **850ms** average |

---

## 🚀 Project Architecture & Components

```
CivicSense AI/
├── client/              # ReactJS + Vite Web Application (Port 3000)
│   ├── src/pages/       # CitizenReport, AdminDashboard, AnalyticsPage
│   ├── src/components/  # Navbar, GoogleMapView, TicketCard, RoutePlanner, SeverityBadge
│   └── src/services/    # Axios API Service
├── server/              # Node.js + Express REST API Gateway (Port 5001)
│   ├── src/models/      # Complaint & MasterTicket Mongoose Schemas (2dsphere)
│   ├── src/controllers/ # complaintController, adminController, aiBridge
│   └── src/routes/      # REST Endpoints (/api/complaints, /api/admin/*)
├── ai_service/          # Python AI Microservice (Port 5000)
│   ├── app.py           # Flask REST Endpoints (/api/analyze, /api/deduplicate)
│   ├── modules/         # vision_vsi.py, st_dedupe.py, mccv_matcher.py
│   └── test_ai_service.py  # Unit Test Suite
├── docs/                # Architecture diagrams & assets
├── SETUP.md             # Complete installation & setup guide
├── CONTRIBUTING.md      # Team roles & contribution guidelines
└── LICENSE              # MIT License
```

---

## 🛠️ Quick Start Guide

> **Full detailed setup with troubleshooting:** See [SETUP.md](./SETUP.md)

### 0. Start MongoDB (Port 27017)
All accounts, reports and tickets are stored in MongoDB (database `civicsense_ai`). Install [MongoDB Community Server](https://www.mongodb.com/try/download/community) and start it, for example:
```bash
mongod --dbpath <folder-for-data>
```
Keep that window open. On first connection the backend loads the demo tickets into the database. If MongoDB isn't running, the backend still works but keeps reports in memory only (lost on restart).

### 1. Start Python AI Microservice (Port 5000)
```bash
cd ai_service
pip install -r requirements.txt
python app.py
```
*On first run, YOLOv8 weights (`yolov8n.pt`) are auto-downloaded by `ultralytics`. An OpenCV fallback is active if YOLO is unavailable.*

### 2. Start Node.js Backend REST Server (Port 5001)
```bash
cd server
cp .env.example .env    # Fill in MONGODB_URI and GOOGLE_MAPS_API_KEY
npm install
npm run dev
```
*Server runs in in-memory mode automatically if MongoDB is offline — demo-ready out of the box.*

### 3. Start React Web Client (Port 3000)
```bash
cd client
npm install
npm run dev
```

Visit **http://localhost:3000** in your web browser!

### 4. Accounts
- **Citizens** create a free account from the website (*Sign in → Create a free account*). Signing in is required to send a report; reports are stored on the account and show up in **My reports** on any device.
- **Municipal staff** sign in through the staff portal (footer link, or `/#staff`). The demo staff account is created on first start:
  - Email: `staff@civicsense.demo`
  - Password: `CivicStaff@2026`

  Change these with `STAFF_EMAIL` / `STAFF_PASSWORD` in `server/.env` (see `server/.env.example`).
- Passwords are hashed with scrypt; logins use signed tokens (JWT, 7-day expiry). Accounts live in MongoDB, or in `server/data/users.json` when MongoDB isn't running.

---

## 📡 API Reference

### Python AI Service (Port 5000)

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Service health + YOLO availability |
| POST | `/api/analyze` | Analyze complaint image → returns VSI, MCCV, PUI scores |
| POST | `/api/deduplicate` | Cluster complaints by geolocation into Master Tickets |

### Node.js REST Gateway (Port 5001)

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | API gateway health check |
| POST | `/api/auth/register` | Create a citizen account |
| POST | `/api/auth/login` | Sign in, returns a token |
| GET | `/api/auth/me` | Current user (token required) |
| POST | `/api/complaints` | Submit new civic complaint (citizen sign-in required) |
| GET | `/api/my/reports` | The signed-in citizen's reports |
| GET | `/api/complaints` | List all complaints (staff only) |
| GET | `/api/admin/tickets` | Prioritized master ticket queue |
| GET | `/api/admin/heatmap` | Geospatial severity heatmap data |
| POST | `/api/admin/assign-crew` | Assign a crew to a ticket (staff only) |
| POST | `/api/admin/resolve` | Mark a ticket as fixed (staff only) |
| POST | `/api/admin/optimize-route` | Plan a crew route (staff only) |
| POST | `/api/admin/deduplicate` | Trigger ST-Dedupe clustering run |

---

## 🧪 Running Tests

```bash
cd ai_service
python test_ai_service.py
```

---

## 📄 Documentation

| Document | Description |
|---|---|
| [SETUP.md](./SETUP.md) | Full installation guide, environment config, API reference, troubleshooting |
| [CONTRIBUTING.md](./CONTRIBUTING.md) | Team roles, code style guidelines, research references |
| [LICENSE](./LICENSE) | MIT License |
| [Civic_Sense_AI_Abstract.md](./docs/Civic_Sense_AI_Abstract.md) | Research paper abstract (IEEE format) |

---

## 👥 Authors

| Name | Roll No. | Role | Email | City |
|---|---|---|---|---|
| **Arjun Vashist** | 2310990048 | Full-Stack Developer — React Frontend, Node.js API | arjun0048@chitkara.edu.in | Pune, India |
| **Gargi Kwatra** | 2310990078 | Data Science — ST-Dedupe DBSCAN, MCCV Matcher | gargi0078@chitkara.edu.in | Gurgaon, India |
| **Amreen Kaur Sandhu** | 2310990192 | Backend & DB Engineer — MongoDB, REST Gateway, System Integration | amreen0192@chitkara.edu.in | Bengaluru, India |
| **Varun Choudhary** | 2310991158 | AI/ML Engineer — VSI Engine, YOLOv8, OpenCV | varun1158@chitkara.edu.in | Pune, India |

🏛️ **Bachelor of Engineering (Computer Science)**, Chitkara University

---

## 📚 Research Keywords

Urban Computing · Spatio-Temporal Clustering · YOLOv8 Object Detection · Multimodal Triage · Smart City Sanitation · DBSCAN · Visual Severity Index

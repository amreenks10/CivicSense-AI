# Contributing to Civic Sense AI

## Project Overview
Civic Sense AI is a final-year capstone research project developed at the **Department of Computer Science & Engineering, Chitkara University**.

---

## Team Roles & Responsibilities

| Team Member | Roll No. | Role | Modules Owned |
|---|---|---|---|
| **Arjun Vashist** | 2310990048 | Full-Stack Developer | `client/` — React Frontend; `server/src/controllers/complaintController.js` |
| **Gargi Kwatra** | 2310990078 | Data Science Engineer | `ai_service/modules/st_dedupe.py`, `mccv_matcher.py` — DBSCAN Clustering + TF-IDF |
| **Amreen Kaur Sandhu** | 2310990192 | Backend & DB Engineer | `server/` — Node.js REST Gateway, MongoDB Schemas, Admin Controller |
| **Varun Choudhary** | 2310991158 | AI/ML Engineer | `ai_service/modules/vision_vsi.py` — YOLOv8 + OpenCV VSI Engine |

---

## Repository Structure

```
CivicSense AI/
├── client/          # React + Vite frontend (Port 3000)
├── server/          # Node.js + Express REST API (Port 5001)
└── ai_service/      # Python Flask AI microservice (Port 5000)
```

---

## Development Setup

### Prerequisites
- Node.js >= 18.x
- Python >= 3.9
- MongoDB (local) or MongoDB Atlas URI
- Google Maps API Key

### Running Locally

**Step 1 — AI Microservice**
```bash
cd ai_service
pip install -r requirements.txt
python app.py
```

**Step 2 — Node.js API Server**
```bash
cd server
cp .env.example .env        # Fill in your values
npm install
npm run dev
```

**Step 3 — React Client**
```bash
cd client
npm install
npm run dev
```
Visit: `http://localhost:3000`

---

## Code Style Guidelines

### Python (ai_service)
- Follow PEP 8 conventions
- Docstrings on all public methods
- Use type hints wherever possible

### JavaScript / JSX (client & server)
- Use ES6+ syntax (arrow functions, destructuring, async/await)
- Component files: PascalCase (e.g., `TicketCard.jsx`)
- Utility/service files: camelCase (e.g., `apiService.js`)

---

## Testing

### AI Service Unit Tests
```bash
cd ai_service
python test_ai_service.py
```

### API Endpoint Testing
Use the health check endpoints before running full integration:
- Node.js: `GET http://localhost:5001/health`
- Python: `GET http://localhost:5000/health`

---

## Research References

This project implements algorithms described in the companion paper:

> **"Civic Sense AI: Spatio-Temporal Multimodal Framework for Automated Urban Issue Priority Triage"**  
> [Author 1], [Author 2] — Department of CSE, [Institution], 2026.  
> *Target Venue: IEEE Access / Springer Smart Cities*

### Core Algorithms
- **VSI**: Visual Severity Index — YOLOv8 + OpenCV HSV density
- **ST-Dedupe**: DBSCAN with Haversine metric, ε = 35m
- **MCCV**: TF-IDF cosine similarity for text-vision alignment
- **PUI**: Priority Urgency Index = VSI × (1 + ln(CRF)) × MCCV

---

## Contact

For questions, raise a GitHub issue or contact the team:

| Name | Email |
|---|---|
| Arjun Vashist | arjun0048@chitkara.edu.in |
| Gargi Kwatra | gargi0078@chitkara.edu.in |
| Amreen Kaur Sandhu | amreen0192@chitkara.edu.in |
| Varun Choudhary | varun1158@chitkara.edu.in |

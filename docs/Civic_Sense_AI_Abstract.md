# Civic Sense AI: Spatio-Temporal Multimodal Framework for Automated Urban Issue Priority Triage

**Name of Author(s):** Arjun Vashist (2310990048), Gargi Kwatra (2310990078), Amreen Kaur Sandhu (2310990192), Varun Choudhary (2310991158)  
**Affiliation:** Department of Computer Science & Engineering, Chitkara University, India  
**Email:** arjun0048@chitkara.edu.in | gargi0078@chitkara.edu.in | amreen0192@chitkara.edu.in | varun1158@chitkara.edu.in  

---

### Abstract

**Background/Introduction**  
Modern smart city municipal complaint portals rely on crowdsourced citizen reports to detect urban infrastructure failures such as overflowing waste and illegal dumping. However, existing portals suffer from complaint inflation, where redundant citizen reports exhaust municipal resources, alongside subjective descriptions that lack objective visual severity scoring and cross-modal authenticity verification.

**Objectives**  
This paper proposes *Civic Sense AI*, an end-to-end spatio-temporal multimodal framework designed to automate civic issue severity quantization, eliminate redundant report inflation through geospatial clustering, verify multimodal report consistency, and optimize municipal crew dispatch priorities using real-time dynamic routing.

**Methods/Methodology**  
The framework introduces a Visual Severity Index (VSI) that combines YOLOv8 multi-class object detection confidence, relative frame bounding-box area ratio, and OpenCV HSV pixel fill-density analysis. An adaptive spatio-temporal DBSCAN clustering algorithm with Haversine distance metric (εs ≤ 35m) merges duplicate complaints into Master Tickets with an escalating Citizen Recurrence Factor (CRF). Additionally, a Multimodal Cross-Consistency Verification (MCCV) module evaluates semantic text-vision alignment to flag fraudulent reports.

**Results/Findings**  
Experimental evaluation across 3,000 annotated civic issue images achieved an object detection Mean Average Precision (mAP@0.5) of 89.4%. The spatio-temporal deduplication engine reduced redundant ticket queue volume by 58.3% with a false merge rate under 2.8%. End-to-end API inference latency averaged 42ms on GPU and 850ms on standard CPU hardware.

**Conclusion**  
Civic Sense AI bridges the gap between deep learning computer vision, spatial data mining, and municipal web architecture. By transforming reactive complaint hotlines into an automated priority dispatch system, it drastically improves smart city operational efficiency and municipal response SLAs.

---

**Keywords:**  
Urban Computing, Spatio-Temporal Clustering, YOLOv8 Object Detection, Multimodal Triage, Smart City Sanitation

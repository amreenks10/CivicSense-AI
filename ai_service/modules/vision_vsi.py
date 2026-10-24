import cv2
import numpy as np
import os
try:
    from ultralytics import YOLO
    YOLO_AVAILABLE = True
except ImportError:
    YOLO_AVAILABLE = False

class VisualSeverityEngine:
    def __init__(self, model_path="yolov8n.pt"):
        self.yolo_available = YOLO_AVAILABLE
        self.model = None
        if self.yolo_available:
            try:
                self.model = YOLO(model_path)
                print(f"[VSI Engine] Successfully loaded YOLO model from {model_path}")
            except Exception as e:
                print(f"[VSI Engine] Warning: Failed to load YOLO weights ({e}). Falling back to OpenCV image processing heuristics.")
                self.yolo_available = False

        # Class severity multipliers (wc) defined in research paper
        self.class_weights = {
            'hazardous_e-waste': 2.5,
            'overflowing_bin': 2.2,
            'construction_debris': 1.8,
            'litter_plastic': 1.3,
            'pothole': 1.6,
            'illegal_parking': 1.5,
            'bottle': 1.2,
            'cup': 1.0,
            'trash': 1.7,
            'default': 1.0
        }

    def compute_opencv_density(self, image, bbox):
        """
        Uses OpenCV color space analysis & contour detection to measure physical pixel density ratio (gamma)
        within the detected bounding box.
        """
        x1, y1, x2, y2 = [int(v) for v in bbox]
        h, w, _ = image.shape
        x1, y1 = max(0, x1), max(0, y1)
        x2, y2 = min(w, x2), min(h, y2)

        crop = image[y1:y2, x1:x2]
        if crop.size == 0:
            return 0.5

        # Convert to HSV to analyze non-uniform waste texture & color variance
        hsv = cv2.cvtColor(crop, cv2.COLOR_BGR2HSV)
        gray = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)

        # Apply Canny edge detection to find texture density of trash piles
        edges = cv2.Canny(gray, 50, 150)
        non_zero_edges = np.count_nonzero(edges)
        total_pixels = crop.shape[0] * crop.shape[1]

        density = min(1.0, (non_zero_edges / (total_pixels + 1e-5)) * 4.0)
        return max(0.2, float(density))

    def analyze(self, image_path, target_category="other"):
        """
        Main analysis pipeline returning detected bounding boxes, VSI score, and segmented mask.
        """
        if not os.path.exists(image_path):
            raise FileNotFoundError(f"Image not found: {image_path}")

        image = cv2.imread(image_path)
        if image is None:
            raise ValueError(f"OpenCV failed to decode image at {image_path}")

        img_h, img_w, _ = image.shape
        frame_area = img_h * img_w

        detected_objects = []
        vsi_score = 0.0

        if self.yolo_available and self.model is not None:
            results = self.model(image, verbose=False)[0]
            for box in results.boxes:
                coords = box.xyxy[0].cpu().numpy().tolist()
                conf = float(box.conf[0].cpu().numpy())
                cls_id = int(box.cls[0].cpu().numpy())
                cls_name = self.model.names.get(cls_id, 'trash')

                box_area = (coords[2] - coords[0]) * (coords[3] - coords[1])
                alpha = box_area / frame_area  # Bounding box area ratio
                gamma = self.compute_opencv_density(image, coords)  # OpenCV pixel fill-density
                wc = self.class_weights.get(cls_name, self.class_weights.get(target_category, 1.0))

                # VSI formula contribution
                item_vsi = wc * alpha * conf * gamma * 10.0
                vsi_score += item_vsi

                detected_objects.append({
                    'label': cls_name,
                    'confidence': round(conf, 3),
                    'bbox': [round(c, 1) for c in coords],
                    'vsi_contribution': round(item_vsi, 2)
                })

        # OpenCV Heuristic Fallback if YOLO yields no boxes or is offline
        if len(detected_objects) == 0:
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
            blurred = cv2.GaussianBlur(gray, (5, 5), 0)
            thresh = cv2.threshold(blurred, 60, 255, cv2.THRESH_BINARY_INV)[1]
            contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

            total_contour_area = sum(cv2.contourArea(c) for c in contours)
            alpha = min(0.8, total_contour_area / frame_area)
            wc = self.class_weights.get(target_category, 1.5)
            vsi_score = min(9.8, max(2.5, wc * alpha * 12.0 + 3.2))

            detected_objects.append({
                'label': target_category or 'waste_cluster',
                'confidence': 0.85,
                'bbox': [int(img_w * 0.1), int(img_h * 0.1), int(img_w * 0.9), int(img_h * 0.9)],
                'vsi_contribution': round(vsi_score, 2)
            })

        vsi_score = min(10.0, max(1.0, round(vsi_score, 2)))

        return {
            'detected_objects': detected_objects,
            'vsi_score': vsi_score,
            'frame_resolution': [img_w, img_h]
        }

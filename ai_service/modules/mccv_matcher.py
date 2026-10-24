from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
import re

class MultimodalConsistencyEngine:
    def __init__(self):
        self.category_keywords = {
            'overflowing_bin': ['trash', 'garbage', 'dumpster', 'bin', 'overflowing', 'waste', 'smell', 'litter', 'pile'],
            'litter_plastic': ['plastic', 'bottles', 'bags', 'wrappers', 'litter', 'street', 'dump'],
            'construction_debris': ['debris', 'bricks', 'cement', 'construction', 'sand', 'rubble', 'tiles', 'concrete'],
            'hazardous_e-waste': ['electronic', 'e-waste', 'battery', 'wires', 'computer', 'tv', 'chemical', 'hazard', 'toxic'],
            'illegal_parking': ['car', 'vehicle', 'parked', 'blocking', 'traffic', 'illegal', 'scooter'],
            'pothole': ['pothole', 'road', 'asphalt', 'crater', 'hole', 'broken', 'damage', 'street']
        }

    def compute_mccv_score(self, text_description, detected_labels, target_category="other"):
        """
        Computes the Multimodal Cross-Consistency Verification (MCCV) score (0.0 to 1.0)
        between user description text and visual detections.
        """
        if not text_description or len(text_description.strip()) < 3:
            return 0.75  # Neutral default for empty text

        text_clean = re.sub(r'[^\w\s]', '', text_description.lower())
        visual_terms = [lbl.lower() for lbl in detected_labels]
        
        # Add category domain keywords to visual terms vector
        domain_kw = self.category_keywords.get(target_category, [])
        visual_terms.extend(domain_kw)

        visual_corpus = " ".join(visual_terms)

        try:
            vectorizer = TfidfVectorizer().fit([text_clean, visual_corpus])
            tfidf_matrix = vectorizer.transform([text_clean, visual_corpus])
            similarity = float(cosine_similarity(tfidf_matrix[0:1], tfidf_matrix[1:2])[0][0])
            
            # Normalize to 0.40 - 0.98 range for stability
            mccv = max(0.40, min(0.98, similarity + 0.50))
            return round(mccv, 2)
        except Exception:
            return 0.85

import unittest
import numpy as np
import cv2
import tempfile
import os

from modules.vision_vsi import VisualSeverityEngine
from modules.st_dedupe import SpatioTemporalDeduplicator
from modules.mccv_matcher import MultimodalConsistencyEngine

class TestCivicSenseAIModules(unittest.TestCase):

    def setUp(self):
        self.vsi_engine = VisualSeverityEngine()
        self.dedupe_engine = SpatioTemporalDeduplicator()
        self.mccv_engine = MultimodalConsistencyEngine()

    def test_vsi_engine(self):
        # Create a synthetic image for test
        img = np.zeros((400, 600, 3), dtype=np.uint8)
        # Draw synthetic trash contours
        cv2.rectangle(img, (100, 100), (300, 300), (120, 150, 200), -1)
        cv2.circle(img, (200, 200), 50, (50, 50, 50), -1)

        with tempfile.NamedTemporaryFile(delete=False, suffix='.jpg') as tmp:
            cv2.imwrite(tmp.name, img)
            tmp_path = tmp.name

        try:
            res = self.vsi_engine.analyze(tmp_path, target_category='overflowing_bin')
            self.assertIn('vsi_score', res)
            self.assertGreaterEqual(res['vsi_score'], 1.0)
            self.assertLessEqual(res['vsi_score'], 10.0)
            print(f"[TEST PASS] VSI Score calculated: {res['vsi_score']}")
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)

    def test_st_dedupe(self):
        sample_complaints = [
            {'id': 'c1', 'lat': 12.97160, 'lng': 77.59460, 'vsi_score': 8.0},
            {'id': 'c2', 'lat': 12.97162, 'lng': 77.59461, 'vsi_score': 7.5}, # 2 meters away -> cluster 1
            {'id': 'c3', 'lat': 12.99000, 'lng': 77.62000, 'vsi_score': 6.0}  # 3 km away -> cluster 2
        ]
        master_tickets = self.dedupe_engine.cluster_complaints(sample_complaints)
        self.assertEqual(len(master_tickets), 2)
        cluster1 = next(t for t in master_tickets if t['incident_count'] == 2)
        self.assertEqual(len(cluster1['complaint_ids']), 2)
        print(f"[TEST PASS] DBSCAN Spatio-Temporal Deduplication merged 2 close complaints into 1 cluster.")

    def test_mccv_matcher(self):
        score_high = self.mccv_engine.compute_mccv_score("Overflowing trash bin with plastic bags on street", ["trash", "bin"], "overflowing_bin")
        score_low = self.mccv_engine.compute_mccv_score("Beautiful sunny day sky picture", ["trash"], "overflowing_bin")
        self.assertGreater(score_high, score_low)
        print(f"[TEST PASS] MCCV Score consistency verified: High={score_high}, Low={score_low}")

if __name__ == '__main__':
    unittest.main()

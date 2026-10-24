import numpy as np
from sklearn.cluster import DBSCAN
import math

class SpatioTemporalDeduplicator:
    def __init__(self, spatial_radius_meters=35.0, time_window_hours=48.0):
        self.spatial_radius_meters = spatial_radius_meters
        self.time_window_hours = time_window_hours
        # Convert meters to radians for Haversine metric on Earth (R = 6371000m)
        self.kms_per_radian = 6371.0088
        self.eps_spatial_rad = (self.spatial_radius_meters / 1000.0) / self.kms_per_radian

    def haversine_distance(self, coord1, coord2):
        """
        Haversine distance in meters between two (lat, lng) tuples.
        """
        lat1, lng1 = coord1
        lat2, lng2 = coord2
        R = 6371000.0
        phi1, phi2 = math.radians(lat1), math.radians(lat2)
        dphi = math.radians(lat2 - lat1)
        dlamb = math.radians(lng2 - lng1)

        a = math.sin(dphi / 2)**2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlamb / 2)**2
        return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))

    def cluster_complaints(self, complaints_data):
        """
        Clusters raw citizen complaints based on spatial proximity (lat, lng) and calculates
        Citizen Recurrence Factors (CRF) and Master Centroids.
        """
        if not complaints_data:
            return []

        coords_rad = np.array([
            [np.radians(c['lat']), np.radians(c['lng'])]
            for c in complaints_data
        ])

        # Run DBSCAN with Haversine metric
        db = DBSCAN(eps=self.eps_spatial_rad, min_samples=1, metric='haversine')
        labels = db.fit_predict(coords_rad)

        clusters = {}
        for idx, label in enumerate(labels):
            if label not in clusters:
                clusters[label] = []
            clusters[label].append(complaints_data[idx])

        master_tickets = []
        for cluster_id, items in clusters.items():
            avg_lat = sum(item['lat'] for item in items) / len(items)
            avg_lng = sum(item['lng'] for item in items) / len(items)
            avg_vsi = sum(item.get('vsi_score', 5.0) for item in items) / len(items)
            crf = len(items)

            # PUI = VSI * (1 + ln(CRF)) * MCCV
            pui_score = avg_vsi * (1.0 + math.log(crf))

            master_tickets.append({
                'cluster_id': int(cluster_id),
                'centroid_lat': round(avg_lat, 6),
                'centroid_lng': round(avg_lng, 6),
                'incident_count': crf,
                'average_vsi': round(avg_vsi, 2),
                'overall_pui': round(pui_score, 2),
                'complaint_ids': [item['id'] for item in items]
            })

        return master_tickets

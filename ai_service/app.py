from flask import Flask, request, jsonify
from flask_cors import CORS
import os
import tempfile
from modules.vision_vsi import VisualSeverityEngine
from modules.st_dedupe import SpatioTemporalDeduplicator
from modules.mccv_matcher import MultimodalConsistencyEngine

app = Flask(__name__)
CORS(app)

print("[AI Microservice] Initializing Civic Sense AI Microservices...")
vsi_engine = VisualSeverityEngine()
dedupe_engine = SpatioTemporalDeduplicator()
mccv_engine = MultimodalConsistencyEngine()
print("[AI Microservice] All AI modules loaded successfully.")

@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        'status': 'healthy',
        'service': 'Civic Sense AI Python Microservice',
        'yolo_available': vsi_engine.yolo_available
    })

@app.route('/api/analyze', methods=['POST'])
def analyze():
    try:
        if 'image' not in request.files:
            return jsonify({'error': 'No image file uploaded'}), 400

        image_file = request.files['image']
        description = request.form.get('description', '')
        category = request.form.get('category', 'other')

        # Save to temporary file for OpenCV / PyTorch processing
        with tempfile.NamedTemporaryFile(delete=False, suffix='.jpg') as tmp:
            image_file.save(tmp.name)
            tmp_path = tmp.name

        try:
            # 1. Visual Severity Analysis (VSI)
            vsi_result = vsi_engine.analyze(tmp_path, target_category=category)
            
            # 2. Multimodal Cross-Consistency Verification (MCCV)
            detected_labels = [obj['label'] for obj in vsi_result['detected_objects']]
            mccv_score = mccv_engine.compute_mccv_score(description, detected_labels, target_category=category)

            # 3. Calculate Priority Urgency Index (PUI)
            vsi_score = vsi_result['vsi_score']
            category_weights = {
                'hazardous_e-waste': 2.5,
                'overflowing_bin': 2.2,
                'construction_debris': 1.8,
                'litter_plastic': 1.3,
                'pothole': 1.6,
                'illegal_parking': 1.5,
                'other': 1.0
            }
            w_c = category_weights.get(category, 1.0)
            priority_index = round(vsi_score * w_c * mccv_score, 2)

            return jsonify({
                'success': True,
                'vsiScore': vsi_score,
                'mccvScore': mccv_score,
                'priorityIndex': priority_index,
                'detectedObjects': vsi_result['detected_objects'],
                'frameResolution': vsi_result['frame_resolution']
            })
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)

    except Exception as e:
        print(f"[AI Microservice] Error analyzing complaint: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/deduplicate', methods=['POST'])
def deduplicate():
    try:
        data = request.get_json()
        complaints = data.get('complaints', [])
        master_tickets = dedupe_engine.cluster_complaints(complaints)
        return jsonify({
            'success': True,
            'inputCount': len(complaints),
            'clusteredTicketCount': len(master_tickets),
            'masterTickets': master_tickets
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    print(f"🚀 Starting Python AI Engine Microservice on port {port}")
    app.run(host='0.0.0.0', port=port, debug=False)

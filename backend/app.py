from flask import Flask, request, jsonify, send_from_directory, g
from flask_cors import CORS
import os
import hashlib
from datetime import datetime
import sys
import sqlite3
from pathlib import Path
from io import BytesIO

# Optional ML imports
try:
    import numpy as np
    from PIL import Image
    from tensorflow.keras.models import load_model
    TF_AVAILABLE = True
except Exception:
    TF_AVAILABLE = False

# ------------------------------- Configuration -------------------------------
UPLOAD_FOLDER = 'uploads'
DB_PATH = 'predictions.db'
MODEL_PATH = 'model.h5'  # optional
IMAGE_SIZE = (224, 224)
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg'}

os.makedirs(UPLOAD_FOLDER, exist_ok=True)

app = Flask(__name__)
CORS(app)

# ------------------------------- Label mapping -------------------------------
LABEL_MAP = {
    0: 'Early Blight',
    1: 'Late Blight',
    2: 'Healthy'
}

RECOMMENDATIONS = {
    'Early Blight': {
        'crop_info': 'Crop: Tomato\\nEarly blight affects leaves and stems causing brown spots.',
        'cause': 'Alternaria solani (fungal). Favours warm humid conditions.',
        'prevention': 'Remove affected leaves, rotate crops, apply recommended fungicides.'
    },
    'Late Blight': {
        'crop_info': 'Crop: Potato / Tomato\\nLate blight causes dark lesions and can quickly ruin yields.',
        'cause': 'Phytophthora infestans (oomycete). Favours cool, wet weather.',
        'prevention': 'Use resistant varieties, improve drainage, remove volunteer plants.'
    },
    'Healthy': {
        'crop_info': 'No disease detected in the sample image.',
        'cause': 'N/A',
        'prevention': 'Maintain good hygiene and monitor regularly.'
    }
}

# ------------------------------- Database helpers -------------------------------
def get_db():
    db = getattr(g, '_database', None)
    if db is None:
        db = g._database = sqlite3.connect(DB_PATH)
        db.row_factory = sqlite3.Row
    return db

def init_db():
    db = sqlite3.connect(DB_PATH)
    c = db.cursor()
    c.execute(
        '''
        CREATE TABLE IF NOT EXISTS predictions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            filename TEXT,
            prediction TEXT,
            confidence REAL,
            recommendation TEXT,
            created_at TEXT
        )
        '''
    )
    db.commit()
    db.close()

@app.teardown_appcontext
def close_connection(exception):
    db = getattr(g, '_database', None)
    if db is not None:
        db.close()

# ------------------------------- Utilities ----------------------------------
def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def deterministic_pick(file_bytes):
    h = hashlib.sha256(file_bytes).hexdigest()
    last = h[-1]
    idx = int(last, 16) % len(LABEL_MAP)
    label = LABEL_MAP[idx]
    confid = 0.85 - (idx * 0.1)
    return label, float(confid)

def preprocess_image_bytes(image_bytes):
    img = Image.open(BytesIO(image_bytes)).convert('RGB')
    img = img.resize(IMAGE_SIZE)
    arr = np.asarray(img).astype('float32') / 255.0
    arr = np.expand_dims(arr, axis=0)
    return arr

# ------------------------------- Model loading -------------------------------
MODEL = None
if TF_AVAILABLE:
    try:
        if os.path.exists(MODEL_PATH):
            print('Loading model from', MODEL_PATH)
            MODEL = load_model(MODEL_PATH)
            print('Model loaded successfully.')
        else:
            print('Model file not found at', MODEL_PATH, '- running in mock mode.')
            MODEL = None
    except Exception as e:
        print('Error loading model:', e)
        MODEL = None
else:
    print('TensorFlow / PIL / numpy not available; running in mock mode.')

# ------------------------------- API Endpoints -------------------------------
@app.route('/')
def index():
    return jsonify({'status': 'ok', 'message': 'Crop disease backend running. POST to /disease-predict'})

@app.route('/disease-predict', methods=['POST'])
def disease_predict():
    if 'file' not in request.files:
        return jsonify({'error': 'No file part in the request'}), 400

    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'No selected file'}), 400

    if not allowed_file(file.filename):
        return jsonify({'error': 'Unsupported file extension'}), 400

    timestamp = datetime.utcnow().strftime('%Y%m%d%H%M%S%f')
    safe_name = f"{timestamp}_{file.filename}"
    save_path = os.path.join(UPLOAD_FOLDER, safe_name)
    file_bytes = file.read()
    with open(save_path, 'wb') as f:
        f.write(file_bytes)

    if MODEL is not None:
        try:
            arr = preprocess_image_bytes(file_bytes)
            preds = MODEL.predict(arr)
            probs = preds[0]
            idx = int(np.argmax(probs))
            label = LABEL_MAP.get(idx, 'Unknown')
            confidence = float(probs[idx])
        except Exception as e:
            print('Model inference error:', e)
            label, confidence = deterministic_pick(file_bytes)
    else:
        label, confidence = deterministic_pick(file_bytes)

    rec = RECOMMENDATIONS.get(label, RECOMMENDATIONS.get('Healthy'))
    recommendation = rec['crop_info'] + '\\n\\n' + rec['cause'] + '\\n\\n' + rec['prevention']

    db = get_db()
    c = db.cursor()
    c.execute(
        'INSERT INTO predictions (filename, prediction, confidence, recommendation, created_at) VALUES (?, ?, ?, ?, ?)',
        (safe_name, label, confidence, recommendation, datetime.utcnow().isoformat())
    )
    db.commit()

    response = {
        'prediction': label,
        'confidence': confidence,
        'recommendation': recommendation,
        'filename': safe_name
    }

    return jsonify(response)

@app.route('/history', methods=['GET'])
def history():
    limit = int(request.args.get('limit', 50))
    db = get_db()
    c = db.cursor()
    rows = c.execute('SELECT id, filename, prediction, confidence, created_at FROM predictions ORDER BY id DESC LIMIT ?', (limit,)).fetchall()
    data = [dict(r) for r in rows]
    return jsonify({'count': len(data), 'results': data})

@app.route('/stats', methods=['GET'])
def stats():
    db = get_db()
    c = db.cursor()
    rows = c.execute('SELECT prediction, COUNT(*) as cnt FROM predictions GROUP BY prediction').fetchall()
    data = {r['prediction']: r['cnt'] for r in rows}
    total = sum(data.values())
    return jsonify({'total': total, 'by_label': data})

@app.route('/uploads/<path:filename>')
def uploaded_file(filename):
    return send_from_directory(UPLOAD_FOLDER, filename)

def run_server():
    host = '0.0.0.0'
    port = 8000
    init_db()
    try:
        from waitress import serve
        print('Starting with waitress on port', port)
        serve(app, host=host, port=port)
        return
    except Exception:
        print('waitress not available, falling back to Flask dev server (no debugger)')
    try:
        app.run(host=host, port=port, debug=False, use_reloader=False, threaded=True)
    except Exception as e:
        print('Error starting Flask dev server:', e)
        print('Install waitress to run in production: pip install waitress')
        sys.exit(1)

if __name__ == '__main__':
    run_server()

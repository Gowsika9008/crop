# Crop Disease Project — Quick start

## Backend (Python)

1. CD into backend:
   ```
   cd backend
   ```
2. (Optional) create virtualenv:
   ```
   python -m venv venv
   source venv/bin/activate  # or venv\Scripts\activate on Windows
   ```
3. Install dependencies:
   ```
   pip install -r requirements.txt
   ```
   If TensorFlow installation fails, remove it from requirements.txt and run again.

4. Start the backend:
   ```
   python app.py
   ```
   The backend will listen on http://localhost:8000

## Frontend (React + Vite)

1. CD into frontend:
   ```
   cd frontend
   ```
2. Install node deps:
   ```
   npm install
   ```
3. Start dev server:
   ```
   npm run dev
   ```
   Visit the URL that Vite prints (usually http://localhost:5173)

## Using the app
- Upload an image and click Predict. The frontend posts to http://localhost:8000/disease-predict
- Check the Recent Predictions list to view stored records.

## Docker
- Build the backend image:
  ```
  docker build -t crop-backend ./backend
  docker run -p 8000:8000 crop-backend
  ```


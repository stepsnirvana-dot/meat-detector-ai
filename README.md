# Meat Image Detector

Website React + Node.js untuk mendeteksi apakah gambar berisi daging atau tidak memakai OpenAI Vision API.

## Fitur

- Upload gambar dengan klik atau drag-and-drop
- Validasi format JPEG dan PNG
- Validasi ukuran file maksimal 5MB
- Preview gambar sebelum dianalisis
- Hasil jelas: Meat detected, No meat detected, atau Image not recognizable
- Confidence score
- UI responsive untuk desktop dan mobile
- API key aman di backend, bukan di frontend

## Struktur Project

```text
meat-detector-ai/
├── backend/
│   ├── server.js
│   ├── package.json
│   └── .env.example
└── frontend/
    ├── index.html
    ├── package.json
    ├── .env.example
    └── src/
        ├── App.jsx
        ├── main.jsx
        └── styles.css
```

## Cara Menjalankan

### 1. Jalankan Backend

```bash
cd backend
npm install
copy .env.example .env
```

Kalau di Mac/Linux:

```bash
cp .env.example .env
```

Buka file `.env`, lalu isi API key:

```env
OPENAI_API_KEY=isi_api_key_openai_kamu_di_sini
OPENAI_MODEL=gpt-5.5
PORT=3001
FRONTEND_ORIGIN=http://localhost:5173
MAX_FILE_MB=5
```

Jalankan backend:

```bash
npm run dev
```

Backend jalan di:

```text
http://localhost:3001
```

### 2. Jalankan Frontend

Buka terminal baru:

```bash
cd frontend
npm install
copy .env.example .env
npm run dev
```

Kalau di Mac/Linux:

```bash
cp .env.example .env
npm run dev
```

Frontend jalan di:

```text
http://localhost:5173
```

## Contoh API Response

```json
{
  "success": true,
  "meat_detected": true,
  "confidence": 0.97,
  "detected_type": "beef",
  "category": "MEAT_DETECTED",
  "message": "Meat detected",
  "explanation": "The image appears to contain raw beef steak with visible red muscle tissue and fat marbling.",
  "suggestions": [
    "Use a clear, well-lit image for better detection.",
    "This is visual detection only, not a food safety check."
  ]
}
```

## Catatan

- Jangan menaruh `OPENAI_API_KEY` di frontend.
- Kalau muncul error `MISSING_API_KEY`, berarti file `backend/.env` belum diisi.
- Kalau muncul error `UNSUPPORTED_FORMAT`, upload gambar JPEG atau PNG.
- Kalau muncul error `FILE_TOO_LARGE`, kecilkan ukuran gambar di bawah 5MB.
- Tool ini mendeteksi daging secara visual saja, bukan menentukan aman/tidaknya makanan dikonsumsi.

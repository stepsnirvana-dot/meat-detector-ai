import multer from 'multer';

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-1.5-flash';
const MAX_FILE_MB = Number(process.env.MAX_FILE_MB || 5);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_MB * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png'];

    if (!allowedTypes.includes(file.mimetype)) {
      return cb(new Error('UNSUPPORTED_FORMAT'));
    }

    cb(null, true);
  }
});

function setCors(res) {
  const allowedOrigin = process.env.FRONTEND_ORIGIN || '*';

  res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function runMiddleware(req, res, fn) {
  return new Promise((resolve, reject) => {
    fn(req, res, (result) => {
      if (result instanceof Error) return reject(result);
      return resolve(result);
    });
  });
}

export const config = {
  api: {
    bodyParser: false
  }
};

export default async function handler(req, res) {
  setCors(res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method === 'GET') {
    return res.status(200).json({
      success: true,
      message: 'Endpoint /api/detect-meat aktif. Gunakan POST upload image untuk analisis.'
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({
      success: false,
      error_code: 'METHOD_NOT_ALLOWED',
      message: `Method ${req.method} tidak diizinkan.`
    });
  }

  try {
    await runMiddleware(req, res, upload.single('image'));

    if (!GEMINI_API_KEY) {
      return res.status(500).json({
        success: false,
        error_code: 'MISSING_API_KEY',
        message: 'GEMINI_API_KEY belum diisi di Environment Variables Vercel.'
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        error_code: 'NO_IMAGE',
        message: 'Silakan upload gambar terlebih dahulu.'
      });
    }

    const imageBase64 = req.file.buffer.toString('base64');

    const prompt = `
Kamu adalah AI analisis visual kualitas daging untuk website edukasi.

Tugas:
Analisis gambar yang diupload user.

Tentukan:
1. Apakah gambar mengandung daging atau tidak.
2. Jenis daging jika terlihat.
3. Kualitas visual daging:
   - BAIK
   - BURUK
   - MERAGUKAN
   - BUKAN_DAGING

Definisi:
- BAIK: daging terlihat segar secara visual, warna masih wajar, tidak tampak jamur, tidak tampak lendir berlebihan, tidak tampak perubahan warna ekstrem.
- BURUK: daging terlihat tidak layak secara visual, misalnya warna kehijauan/kehitaman/abu kusam ekstrem, tampak jamur, permukaan terlihat berlendir, tampak busuk, atau cairan tidak wajar.
- MERAGUKAN: gambar buram, gelap, terlalu dekat, terlalu jauh, pencahayaan buruk, atau kualitas daging tidak bisa dipastikan dari foto.
- BUKAN_DAGING: objek utama bukan daging.

Aturan penting:
- Analisis hanya dari tampilan visual foto.
- Jangan pernah menyatakan 100% aman dikonsumsi.
- Beri saran praktis dalam bahasa Indonesia.
- Jika daging terlihat baik, tetap sarankan cek bau dan tekstur sebelum dikonsumsi.
- Jika buruk, sarankan jangan dikonsumsi.
- Jika meragukan, sarankan ambil foto ulang dan cek langsung bau/tekstur.
- Jawaban wajib JSON valid.
- Jangan pakai markdown.
- Jangan menambahkan teks di luar JSON.

Return JSON dengan struktur persis seperti ini:
{
  "contains_meat": true,
  "meat_type": "Sapi",
  "quality_status": "BAIK",
  "confidence": 0.97,
  "title": "Daging terlihat baik",
  "summary": "Gambar menunjukkan daging sapi yang tampak segar secara visual.",
  "visual_indicators": [
    "Warna merah masih terlihat wajar",
    "Tidak tampak jamur",
    "Tidak tampak perubahan warna ekstrem"
  ],
  "consumption_advice": "Layak dipertimbangkan untuk dikonsumsi, tetapi tetap cek bau dan tekstur sebelum dimasak.",
  "solutions": [
    "Simpan di kulkas jika belum langsung dimasak",
    "Masak hingga matang",
    "Cek bau dan tekstur secara langsung"
  ],
  "warning": "Hasil ini hanya analisis visual dari AI, bukan sertifikasi keamanan pangan."
}

Rules JSON:
- contains_meat harus true atau false.
- meat_type boleh "Sapi", "Ayam", "Kambing", "Ikan", "Olahan", "Tidak diketahui", atau null.
- quality_status harus salah satu: "BAIK", "BURUK", "MERAGUKAN", "BUKAN_DAGING".
- confidence harus angka dari 0 sampai 1.
- visual_indicators harus array string.
- solutions harus array string.
`;

    const payload = {
      contents: [
        {
          parts: [
            {
              text: prompt
            },
            {
              inline_data: {
                mime_type: req.file.mimetype,
                data: imageBase64
              }
            }
          ]
        }
      ],
      generationConfig: {
        temperature: 0.2,
        response_mime_type: 'application/json'
      }
    };

    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;

    const geminiResponse = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const geminiData = await geminiResponse.json();

    if (!geminiResponse.ok) {
      console.log('Gemini API error:', JSON.stringify(geminiData, null, 2));

      return res.status(502).json({
        success: false,
        error_code: 'GEMINI_API_ERROR',
        message:
          geminiData?.error?.message ||
          'Terjadi error dari Gemini API. Cek API key, model, atau quota.',
        upstream_status: geminiResponse.status,
        detail: geminiData
      });
    }

    let rawText = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!rawText) {
      return res.status(500).json({
        success: false,
        error_code: 'EMPTY_AI_RESPONSE',
        message: 'AI tidak mengembalikan hasil.',
        detail: geminiData
      });
    }

    rawText = rawText
      .replace(/```json/g, '')
      .replace(/```/g, '')
      .trim();

    let result;

    try {
      result = JSON.parse(rawText);
    } catch (error) {
      return res.status(500).json({
        success: false,
        error_code: 'INVALID_JSON',
        message: 'Output AI bukan JSON valid.',
        raw_output: rawText
      });
    }

    result.confidence = Number(result.confidence || 0);

    if (result.confidence < 0) result.confidence = 0;
    if (result.confidence > 1) result.confidence = 1;

    if (!Array.isArray(result.visual_indicators)) {
      result.visual_indicators = [];
    }

    if (!Array.isArray(result.solutions)) {
      result.solutions = [];
    }

    return res.status(200).json({
      success: true,
      contains_meat: Boolean(result.contains_meat),
      meat_detected: Boolean(result.contains_meat),
      meat_type: result.meat_type || null,
      detected_type: result.meat_type || null,
      quality_status: result.quality_status || 'MERAGUKAN',
      confidence: result.confidence,
      title: result.title || 'Analisis selesai',
      summary: result.summary || '',
      visual_indicators: result.visual_indicators,
      consumption_advice: result.consumption_advice || '',
      solutions: result.solutions,
      warning: result.warning || 'Hasil ini hanya analisis visual dari AI.'
    });
  } catch (error) {
    console.error('Server error:', error);

    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        error_code: 'FILE_TOO_LARGE',
        message: `Ukuran gambar terlalu besar. Maksimal ${MAX_FILE_MB}MB.`
      });
    }

    if (error.message === 'UNSUPPORTED_FORMAT') {
      return res.status(400).json({
        success: false,
        error_code: 'UNSUPPORTED_FORMAT',
        message: 'Format tidak didukung. Upload gambar JPEG atau PNG.'
      });
    }

    return res.status(500).json({
      success: false,
      error_code: 'SERVER_ERROR',
      message: 'Layanan deteksi sedang bermasalah.',
      detail: error.message
    });
  }
}
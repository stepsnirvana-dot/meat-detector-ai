import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileImage,
  Loader2,
  UploadCloud,
  XCircle
} from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';
const MAX_FILE_MB = 5;
const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png'];
const HISTORY_KEY = 'meat_quality_history';

export default function App() {
  const inputRef = useRef(null);

  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [history, setHistory] = useState([]);

  useEffect(() => {
    const savedHistory = localStorage.getItem(HISTORY_KEY);

    if (savedHistory) {
      try {
        setHistory(JSON.parse(savedHistory));
      } catch {
        setHistory([]);
      }
    }
  }, []);

  function validateFile(selectedFile) {
    if (!selectedFile) {
      return 'Silakan pilih gambar terlebih dahulu.';
    }

    if (!ALLOWED_TYPES.includes(selectedFile.type)) {
      return 'Format tidak didukung. Gunakan gambar JPEG atau PNG.';
    }

    if (selectedFile.size > MAX_FILE_BYTES) {
      return `Ukuran gambar terlalu besar. Maksimal ${MAX_FILE_MB}MB.`;
    }

    return '';
  }

  function handleFile(selectedFile) {
    const validationError = validateFile(selectedFile);

    if (validationError) {
      setError(validationError);
      setFile(null);
      setPreviewUrl('');
      setResult(null);
      return;
    }

    setError('');
    setResult(null);
    setFile(selectedFile);

    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);
  }

  function handleInputChange(event) {
    const selectedFile = event.target.files[0];
    handleFile(selectedFile);
  }

  function handleDrop(event) {
    event.preventDefault();
    setIsDragging(false);

    const droppedFile = event.dataTransfer.files[0];
    handleFile(droppedFile);
  }

  function removeFile() {
    setFile(null);
    setPreviewUrl('');
    setResult(null);
    setError('');

    if (inputRef.current) {
      inputRef.current.value = '';
    }
  }

  async function analyzeImage() {
    if (isLoading) return;

    const validationError = validateFile(file);

    if (validationError) {
      setError(validationError);
      return;
    }

    setIsLoading(true);
    setError('');
    setResult(null);

    try {
      const formData = new FormData();
      formData.append('image', file);

      const response = await fetch(`${API_URL}/api/detect-meat`, {
        method: 'POST',
        body: formData
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
          data.error_code ||
          'Gambar gagal dianalisis.'
        );
      }

      setResult(data);
      saveHistory(data, file.name);
    } catch (err) {
      setError(err.message || 'Tidak bisa terhubung ke server.');
      setResult(null);
    } finally {
      setIsLoading(false);
    }
  }

  function saveHistory(data, filename) {
    const newItem = {
      id: Date.now(),
      filename,
      createdAt: new Date().toLocaleString('id-ID'),
      result: data
    };

    const nextHistory = [newItem, ...history].slice(0, 8);

    setHistory(nextHistory);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(nextHistory));
  }

  function clearHistory() {
    setHistory([]);
    localStorage.removeItem(HISTORY_KEY);
  }

  return (
    <main className="page">
      <section className="hero">
        <div className="hero-badge">AI Vision Meat Quality Checker</div>
        <h1>Deteksi Kualitas Daging Berbasis AI</h1>
        <p>
          Upload gambar daging, lalu sistem akan membantu mendeteksi apakah
          gambar mengandung daging, jenis daging, kualitas visual, dan solusi
          penanganannya.
        </p>
      </section>

      <section className="layout">
        <section className="card upload-card">
          <h2>Upload gambar</h2>
          <p className="muted">
            Drag and drop gambar di bawah, atau klik kotak upload. Gunakan
            gambar yang jelas dan terang agar hasil lebih akurat.
          </p>

          <div
            className={`dropzone ${isDragging ? 'dragging' : ''}`}
            onClick={() => inputRef.current?.click()}
            onDragOver={(event) => {
              event.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
          >
            <UploadCloud size={46} />
            <strong>Drop image here or click to browse</strong>
            <span>JPEG atau PNG, maksimal {MAX_FILE_MB}MB</span>

            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png"
              onChange={handleInputChange}
              hidden
            />
          </div>

          {file && (
            <div className="file-row">
              <div>
                <FileImage size={22} />
                <span>{file.name}</span>
              </div>

              <button className="text-button" onClick={removeFile}>
                Remove
              </button>
            </div>
          )}

          {previewUrl && (
            <div className="preview-box">
              <img src={previewUrl} alt="Preview upload" />
            </div>
          )}

          {error && (
            <div className="error-alert">
              <AlertCircle size={20} />
              <span>{error}</span>
            </div>
          )}

          <button
            className="primary-button"
            onClick={analyzeImage}
            disabled={!file || isLoading}
          >
            {isLoading ? (
              <>
                <Loader2 className="spin" size={20} />
                Menganalisis gambar...
              </>
            ) : (
              'Analisis Daging'
            )}
          </button>
        </section>

        <section className="card result-card">
          <h2>Hasil deteksi</h2>

          {!result && !isLoading && !error && (
            <EmptyResult />
          )}

          {isLoading && (
            <div className="empty-state">
              <Loader2 className="spin" size={46} />
              <h3>Sedang menganalisis...</h3>
              <p>AI sedang membaca gambar daging kamu.</p>
            </div>
          )}

          {result && (
            <ResultView result={result} />
          )}

          {!result && error && (
            <div className="bad-result">
              <XCircle size={44} />
              <h3>Gagal menganalisis</h3>
              <p>{error}</p>
            </div>
          )}
        </section>
      </section>

      <section className="card history-card">
        <div className="history-header">
          <div>
            <h2>Riwayat hasil analisis</h2>
            <p className="muted">
              Riwayat disimpan di browser kamu menggunakan localStorage.
            </p>
          </div>

          {history.length > 0 && (
            <button className="secondary-button" onClick={clearHistory}>
              Hapus riwayat
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <p className="muted">Belum ada riwayat analisis.</p>
        ) : (
          <div className="history-list">
            {history.map((item) => (
              <button
                key={item.id}
                className="history-item"
                onClick={() => setResult(item.result)}
              >
                <div>
                  <strong>{item.result.quality_status}</strong>
                  <span>{item.filename}</span>
                </div>

                <div>
                  <small>{item.createdAt}</small>
                  <small>{Math.round((item.result.confidence || 0) * 100)}%</small>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      <p className="footer-note">
        Catatan: Sistem ini hanya melakukan analisis visual berbasis AI. Hasil
        bukan sertifikasi keamanan pangan. Tetap cek bau, tekstur, dan kondisi
        penyimpanan daging secara langsung.
      </p>
    </main>
  );
}

function EmptyResult() {
  return (
    <div className="empty-state">
      <AlertCircle size={46} />
      <h3>Belum ada hasil</h3>
      <p>Upload gambar daging, lalu klik tombol Analisis Daging.</p>
    </div>
  );
}

function ResultView({ result }) {
  const confidencePercent = Math.round((result.confidence || 0) * 100);
  const status = result.quality_status || 'MERAGUKAN';

  const statusClass = getStatusClass(status);
  const statusLabel = getStatusLabel(status);
  const icon = getStatusIcon(status);

  return (
    <div className={`result-box ${statusClass}`}>
      <div className="result-icon">
        {icon}
      </div>

      <p className="result-status">{statusLabel}</p>
      <h3>{result.title || 'Analisis selesai'}</h3>

      <div className="confidence-row">
        <strong>Keyakinan AI</strong>
        <strong>{confidencePercent}%</strong>
      </div>

      <div className="progress">
        <div style={{ width: `${confidencePercent}%` }} />
      </div>

      <div className="result-grid">
        <div className="mini-card">
          <span>Ada daging</span>
          <strong>{result.contains_meat ? 'Ya' : 'Tidak'}</strong>
        </div>

        <div className="mini-card">
          <span>Jenis daging</span>
          <strong>{result.meat_type || 'Tidak diketahui'}</strong>
        </div>
      </div>

      <div className="info-panel">
        <h4>Ringkasan</h4>
        <p>{result.summary || '-'}</p>
      </div>

      <div className="info-panel">
        <h4>Saran konsumsi</h4>
        <p>{result.consumption_advice || '-'}</p>
      </div>

      <div className="info-panel">
        <h4>Ciri visual yang terdeteksi</h4>
        <List items={result.visual_indicators} />
      </div>

      <div className="info-panel">
        <h4>Solusi / tindakan</h4>
        <List items={result.solutions} />
      </div>

      <div className="warning-panel">
        <strong>Peringatan:</strong>
        <p>{result.warning || 'Hasil hanya analisis visual dari AI.'}</p>
      </div>
    </div>
  );
}

function List({ items }) {
  if (!items || items.length === 0) {
    return <p>-</p>;
  }

  return (
    <ul>
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}

function getStatusClass(status) {
  if (status === 'BAIK') return 'status-good';
  if (status === 'BURUK') return 'status-bad';
  if (status === 'BUKAN_DAGING') return 'status-neutral';
  return 'status-warning';
}

function getStatusLabel(status) {
  if (status === 'BAIK') return 'DAGING BAIK';
  if (status === 'BURUK') return 'DAGING BURUK';
  if (status === 'BUKAN_DAGING') return 'BUKAN DAGING';
  return 'MERAGUKAN';
}

function getStatusIcon(status) {
  if (status === 'BAIK') {
    return <CheckCircle2 size={46} />;
  }

  if (status === 'BURUK') {
    return <XCircle size={46} />;
  }

  return <AlertCircle size={46} />;
}
const API_BASE = import.meta.env.VITE_API_URL || '/api';

export function getToken() {
  return localStorage.getItem('smartnotes_token') || '';
}

export function setToken(token) {
  if (token) localStorage.setItem('smartnotes_token', token);
  else localStorage.removeItem('smartnotes_token');
}

async function request(endpoint, options = {}) {
  const token = getToken();
  const headers = {
    ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = `Permintaan gagal (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      // ignore non-JSON errors
    }
    const err = new Error(message);
    err.status = res.status;
    throw err;
  }

  return res.json();
}

export function uploadWithProgress(file, title, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const formData = new FormData();
    formData.append('file', file);
    if (title) formData.append('title', title);

    xhr.open('POST', `${API_BASE}/materials/upload`);
    const token = getToken();
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && typeof onProgress === 'function') {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    };

    xhr.onload = () => {
      let data = {};
      try {
        data = JSON.parse(xhr.responseText || '{}');
      } catch {
        // ignore
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data);
      } else {
        reject(new Error(data.error || `Upload gagal (${xhr.status})`));
      }
    };

    xhr.onerror = () => reject(new Error('Koneksi terputus saat mengunggah file.'));
    xhr.send(formData);
  });
}

export async function downloadAuthenticatedFile(endpoint, fallbackFileName) {
  const token = getToken();
  const res = await fetch(`${API_BASE}${endpoint}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    let message = 'Gagal mengunduh file.';
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      // ignore
    }
    throw new Error(message);
  }
  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const fileName = match?.[1] || fallbackFileName;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const api = {
  health: () => request('/health'),

  // Auth
  login: (body) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  register: (body) => request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  demoLogin: () => request('/auth/demo-login', { method: 'POST' }),
  me: () => request('/auth/me'),
  updateProfile: (body) => request('/auth/profile', { method: 'PUT', body: JSON.stringify(body) }),

  // Dashboard & History
  dashboard: () => request('/dashboard'),
  history: () => request('/history'),
  deleteHistory: (id) => request(`/history/${id}`, { method: 'DELETE' }),

  // Materials
  materials: () => request('/materials'),
  materialDetail: (id) => request(`/materials/${id}`),
  loadSampleMaterial: () => request('/materials/load-sample', { method: 'POST' }),
  deleteMaterial: (id) => request(`/materials/${id}`, { method: 'DELETE' }),

  // Smart Notes
  notes: (materialId) => request(`/notes${materialId ? `?materialId=${encodeURIComponent(materialId)}` : ''}`),
  noteDetail: (id) => request(`/notes/${id}`),
  generateNote: (body) => request('/notes/generate', { method: 'POST', body: JSON.stringify(body) }),
  updateNote: (id, body) => request(`/notes/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  regenerateNote: (id, style) => request(`/notes/${id}/regenerate`, { method: 'POST', body: JSON.stringify({ style }) }),
  deleteNote: (id) => request(`/notes/${id}`, { method: 'DELETE' }),

  // Material Enrichment
  enrichments: (materialId) => request(`/enrichments${materialId ? `?materialId=${encodeURIComponent(materialId)}` : ''}`),
  generateEnrichment: (materialId) =>
    request('/enrichments/generate', { method: 'POST', body: JSON.stringify({ materialId }) }),
  updateEnrichmentItem: (enrichmentId, itemId, body) =>
    request(`/enrichments/${enrichmentId}/items/${itemId}`, { method: 'PUT', body: JSON.stringify(body) }),
  addEnrichmentToNotes: (enrichmentId, itemId, noteId) =>
    request(`/enrichments/${enrichmentId}/items/${itemId}/add-to-notes`, {
      method: 'POST',
      body: JSON.stringify({ noteId }),
    }),

  // Mind Maps
  mindMaps: (materialId) => request(`/mindmaps${materialId ? `?materialId=${encodeURIComponent(materialId)}` : ''}`),
  mindMapDetail: (id) => request(`/mindmaps/${id}`),
  generateMindMap: (body) => request('/mindmaps/generate', { method: 'POST', body: JSON.stringify(body) }),
  updateMindMap: (id, body) => request(`/mindmaps/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteMindMap: (id) => request(`/mindmaps/${id}`, { method: 'DELETE' }),
};

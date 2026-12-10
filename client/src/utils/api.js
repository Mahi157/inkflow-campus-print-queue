const TOKEN_KEY = 'inkflow_admin_token';

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearAuthToken() {
  localStorage.removeItem(TOKEN_KEY);
}

async function parseError(response) {
  try {
    const data = await response.json();
    const err = new Error(data.error || `Request failed (${response.status})`);
    err.status = response.status;
    err.data = data;
    return err;
  } catch {
    const err = new Error(`Request failed (${response.status})`);
    err.status = response.status;
    return err;
  }
}

export async function createOrder(formData) {
  const response = await fetch('/api/orders', {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    throw await parseError(response);
  }
  return response.json();
}

export async function trackOrders(query) {
  const encoded = encodeURIComponent(query.trim());
  const response = await fetch(`/api/orders/track/${encoded}`);

  if (!response.ok) {
    throw await parseError(response);
  }
  return response.json();
}

export async function loginShopkeeper(pin) {
  const response = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin }),
  });

  if (!response.ok) {
    throw await parseError(response);
  }
  return response.json();
}

export async function fetchAdminOrders(status = 'All') {
  const token = getAuthToken();
  const qs = status && status !== 'All' ? `?status=${encodeURIComponent(status)}` : '';
  const response = await fetch(`/api/orders/admin${qs}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw await parseError(response);
  }
  return response.json();
}

export async function updateOrderStatus(orderId, status) {
  const token = getAuthToken();
  const response = await fetch(`/api/orders/admin/${orderId}/status`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ status }),
  });

  if (!response.ok) {
    throw await parseError(response);
  }
  return response.json();
}

export async function fetchOrderFileBlob(orderId, fileIndex = 0, download = false) {
  const token = getAuthToken();
  const params = new URLSearchParams();
  params.set('fileIndex', String(fileIndex));
  if (download) params.set('download', 'true');

  const response = await fetch(`/api/orders/admin/${orderId}/download?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw await parseError(response);
  }
  const contentType = response.headers.get('content-type') || 'application/octet-stream';
  const blob = await response.blob();
  return { blob, contentType };
}

export async function fetchOrderPdfBlob(orderId, download = false) {
  const { blob } = await fetchOrderFileBlob(orderId, 0, download);
  return blob;
}

export async function fetchLabManuals(semester = '') {
  const qs = semester && semester !== 'All' ? `?semester=${encodeURIComponent(semester)}` : '';
  const response = await fetch(`/api/manuals${qs}`);

  if (!response.ok) {
    throw await parseError(response);
  }
  return response.json();
}

export async function createLabManual(payload) {
  const token = getAuthToken();
  const response = await fetch('/api/manuals/admin', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw await parseError(response);
  }
  return response.json();
}

export async function updateLabManual(manualId, payload) {
  const token = getAuthToken();
  const response = await fetch(`/api/manuals/admin/${manualId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw await parseError(response);
  }
  return response.json();
}

export async function fetchShopStatus() {
  const response = await fetch('/api/shop/status');
  if (!response.ok) {
    throw await parseError(response);
  }
  return response.json();
}

export async function updateShopStatus(payload) {
  const token = getAuthToken();
  const response = await fetch('/api/shop/status', {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw await parseError(response);
  }
  return response.json();
}

export async function submitGrievance(payload) {
  const response = await fetch('/api/grievances', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw await parseError(response);
  }
  return response.json();
}

export async function fetchAdminGrievances() {
  const token = getAuthToken();
  const response = await fetch('/api/grievances/admin', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw await parseError(response);
  }
  return response.json();
}

export async function resolveGrievance(grievanceId) {
  const token = getAuthToken();
  const response = await fetch(`/api/grievances/admin/${grievanceId}/resolve`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw await parseError(response);
  }
  return response.json();
}

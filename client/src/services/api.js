import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';

const api = axios.create({
  baseURL,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

function normalizeError(error) {
  const data = error.response?.data;
  return {
    status: error.response?.status || 0,
    message: data?.message || error.message || 'Request failed',
    errors: data?.errors || [],
  };
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config?.url?.includes('/auth/')) {
      window.dispatchEvent(new Event('recon:unauthorized'));
    }
    return Promise.reject(normalizeError(error));
  },
);

export const authApi = {
  me: () => api.get('/auth/me'),
  login: (payload) => api.post('/auth/login', payload),
  register: (payload) => api.post('/auth/register', payload),
  logout: () => api.post('/auth/logout'),
};

export const suppliersApi = {
  list: (params) => api.get('/suppliers', { params }),
  get: (id) => api.get(`/suppliers/${id}`),
  create: (payload) => api.post('/suppliers', payload),
  update: (id, payload) => api.patch(`/suppliers/${id}`, payload),
  archive: (id) => api.delete(`/suppliers/${id}`),
};

export const purchaseOrdersApi = {
  list: (params) => api.get('/purchase-orders', { params }),
  get: (id) => api.get(`/purchase-orders/${id}`),
  related: (id) => api.get(`/purchase-orders/${id}/related`),
  create: (payload) => api.post('/purchase-orders', payload),
  update: (id, payload) => api.patch(`/purchase-orders/${id}`, payload),
  updateStatus: (id, status) => api.patch(`/purchase-orders/${id}/status`, { status }),
};

export const deliveriesApi = {
  list: (params) => api.get('/deliveries', { params }),
  get: (id) => api.get(`/deliveries/${id}`),
  create: (payload) => api.post('/deliveries', payload),
  update: (id, payload) => api.patch(`/deliveries/${id}`, payload),
};

export const invoicesApi = {
  list: (params) => api.get('/invoices', { params }),
  get: (id) => api.get(`/invoices/${id}`),
  create: (payload) => api.post('/invoices', payload),
  update: (id, payload) => api.patch(`/invoices/${id}`, payload),
};

export const discrepanciesApi = {
  list: (params) => api.get('/discrepancies', { params }),
  get: (id) => api.get(`/discrepancies/${id}`),
  updateStatus: (id, status) => api.patch(`/discrepancies/${id}/status`, { status }),
  addNote: (id, text) => api.post(`/discrepancies/${id}/notes`, { text }),
};

export const reconciliationApi = {
  runAll: () => api.post('/reconciliation/run'),
  runForOrder: (id) => api.post(`/reconciliation/${id}/run`),
};

export const dashboardApi = {
  overview: () => api.get('/dashboard/overview'),
  recentActivity: (params) => api.get('/dashboard/recent-activity', { params }),
};

export const activityApi = {
  list: (params) => api.get('/activity', { params }),
};

export default api;

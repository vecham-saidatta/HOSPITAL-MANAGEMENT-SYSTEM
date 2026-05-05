const API_BASE = 'http://localhost:3001/api';

function getToken() {
  return localStorage.getItem('hms_token');
}

async function request(endpoint, options = {}) {
  const token = getToken();
  const headers = { 'Content-Type': 'application/json', ...options.headers };

  // Don't attach expired/stale tokens to login requests
  const isAuthEndpoint = endpoint.startsWith('/auth/');
  if (token && !isAuthEndpoint) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });

  if (response.status === 401 && !isAuthEndpoint) {
    localStorage.removeItem('hms_token');
    localStorage.removeItem('hms_user');
    // Use a small delay to avoid race conditions during login/logout transitions
    setTimeout(() => {
      if (!window.location.pathname.includes('/login')) {
        window.location.href = '/login';
      }
    }, 100);
    throw new Error('Session expired');
  }

  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export const api = {
  // Auth
  login: (credentials) => request('/auth/login', { method: 'POST', body: JSON.stringify(credentials) }),
  me: () => request('/auth/me'),

  // Dashboard
  dashboard: () => request('/dashboard'),

  // Patients
  getPatients: (params = '') => request(`/patients${params ? '?' + params : ''}`),
  getPatient: (id) => request(`/patients/${id}`),
  createPatient: (data) => request('/patients', { method: 'POST', body: JSON.stringify(data) }),
  updatePatient: (id, data) => request(`/patients/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deletePatient: (id) => request(`/patients/${id}`, { method: 'DELETE' }),

  // Doctors
  getDoctors: (params = '') => request(`/doctors${params ? '?' + params : ''}`),
  getDoctor: (id) => request(`/doctors/${id}`),
  createDoctor: (data) => request('/doctors', { method: 'POST', body: JSON.stringify(data) }),
  updateDoctor: (id, data) => request(`/doctors/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteDoctor: (id) => request(`/doctors/${id}`, { method: 'DELETE' }),
  getSpecializations: () => request('/doctors/specializations'),

  // Appointments
  getAppointments: (params = '') => request(`/appointments${params ? '?' + params : ''}`),
  getAppointment: (id) => request(`/appointments/${id}`),
  createAppointment: (data) => request('/appointments', { method: 'POST', body: JSON.stringify(data) }),
  updateAppointment: (id, data) => request(`/appointments/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteAppointment: (id) => request(`/appointments/${id}`, { method: 'DELETE' }),

  // Billing
  getBills: (params = '') => request(`/billing${params ? '?' + params : ''}`),
  getBill: (id) => request(`/billing/${id}`),
  createBill: (data) => request('/billing', { method: 'POST', body: JSON.stringify(data) }),
  updateBill: (id, data) => request(`/billing/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteBill: (id) => request(`/billing/${id}`, { method: 'DELETE' }),

  // Life Insurance
  getInsurancePolicies: (params = '') => request(`/insurance${params ? '?' + params : ''}`),
  getInsurancePolicy: (id) => request(`/insurance/${id}`),
  getInsuranceSummary: () => request('/insurance/summary'),
  createInsurancePolicy: (data) => request('/insurance', { method: 'POST', body: JSON.stringify(data) }),
  updateInsurancePolicy: (id, data) => request(`/insurance/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteInsurancePolicy: (id) => request(`/insurance/${id}`, { method: 'DELETE' }),

  // Natural Language Query
  nlqQuery: (query) => request('/nlq', { method: 'POST', body: JSON.stringify({ query }) }),
  nlqSuggestions: () => request('/nlq/suggestions'),
};

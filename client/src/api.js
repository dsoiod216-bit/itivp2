import axios from 'axios';

const api = axios.create({
  baseURL: '/api', 
  headers: { 'Content-Type': 'application/json' }
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      window.dispatchEvent(new Event('auth:logout'));
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  profile: () => api.get('/auth/profile')
};

export const testsAPI = {
  getAll: (search = '') => api.get('/tests', { params: { search } }), 
  getById: (id) => api.get(`/tests/${id}`),
  getForEdit: (id) => api.get(`/tests/${id}/edit`),
  create: (data) => api.post('/tests', data),
  update: (id, data) => api.put(`/tests/${id}`, data),
  remove: (id) => api.delete(`/tests/${id}`),
  submit: (id, answers) => api.post(`/tests/${id}/submit`, { answers }),
  getUserResults: (userId) => api.get(`/results/user/${userId}`) 
};

export default api;

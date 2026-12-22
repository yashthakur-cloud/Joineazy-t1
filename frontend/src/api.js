import axios from 'axios';

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api' });
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('joineazy_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && localStorage.getItem('joineazy_token')) {
      localStorage.removeItem('joineazy_token');
      localStorage.removeItem('joineazy_user');
      window.location.assign('/login');
    }
    return Promise.reject(error);
  }
);
export const errorMessage = (error) => error.response?.data?.error || 'Request failed. Please try again.';
export default api;

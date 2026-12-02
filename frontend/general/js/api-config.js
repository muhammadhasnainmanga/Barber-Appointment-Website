// This public API origin is replaced at build time using AZURE_API_URL.
// Set window.SZCUTZ_API_BASE_URL before this file to override it during development.
const defaultApiUrl = 'https://barberappointment-h0aud3ghbkcthkd3.eastasia-01.azurewebsites.net';
window.SZCUTZ_API_BASE_URL = window.SZCUTZ_API_BASE_URL || defaultApiUrl;

window.apiUrl = (path) => {
  const base = window.SZCUTZ_API_BASE_URL.replace(/\/+$/, '');
  const route = String(path).replace(/^\/+/, '');
  return `${base}/${route}`;
};

// Escape database or user supplied text before putting it into HTML templates.
window.escapeHtml = (value = '') => String(value)
  .replace(/&/g, '&amp;')
  .replace(/"/g, '&quot;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/'/g, '&#39;');

// Set the production Azure URL in scripts/build-cloudflare.js via AZURE_API_URL.
const localApiUrl = 'http://localhost:4000';
window.SZCUTZ_API_BASE_URL = window.SZCUTZ_API_BASE_URL || localApiUrl;

window.apiUrl = (path) => {
  const base = window.SZCUTZ_API_BASE_URL.replace(/\/+$/, '');
  const route = String(path).replace(/^\/+/, '');
  return `${base}/${route}`;
};

const fs = require('node:fs');
const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });

const projectRoot = path.resolve(__dirname, '..');
const outputDir = path.join(projectRoot, 'dist');
const configuredApiUrl = process.env.AZURE_API_URL?.trim();

if (!configuredApiUrl) {
  throw new Error('Set AZURE_API_URL to your Azure App Service URL before building Cloudflare Pages.');
}

let apiUrl;
try {
  const parsedUrl = new URL(configuredApiUrl);
  if (parsedUrl.protocol !== 'https:' || parsedUrl.pathname !== '/') {
    throw new Error('AZURE_API_URL must be an HTTPS origin, such as https://your-app.azurewebsites.net');
  }
  apiUrl = parsedUrl.origin;
} catch (error) {
  throw new Error(`Invalid AZURE_API_URL: ${error.message}`);
}

fs.rmSync(outputDir, { recursive: true, force: true });
fs.mkdirSync(outputDir, { recursive: true });

fs.cpSync(path.join(projectRoot, 'frontend'), path.join(outputDir, 'frontend'), { recursive: true });
fs.cpSync(path.join(projectRoot, 'admin'), path.join(outputDir, 'admin'), { recursive: true });

for (const assetFolder of ['logo_image', 'extra', 'cuts_image']) {
  const source = path.join(projectRoot, 'assets', assetFolder);
  if (fs.existsSync(source)) {
    fs.cpSync(source, path.join(outputDir, 'assets', assetFolder), { recursive: true });
  }
}

const homePagePath = path.join(outputDir, 'frontend', 'home', 'html', 'home.html');
const homePage = fs.readFileSync(homePagePath, 'utf8');
const homeWithCanonicalLink = homePage.replace('<head>', '<head>\n  <meta name="szcutz-home-url" content="/" />');
fs.writeFileSync(homePagePath, homeWithCanonicalLink);
const rootHomePage = homeWithCanonicalLink.replace('<head>', '<head>\n  <base href="/frontend/home/html/" />');
fs.writeFileSync(path.join(outputDir, 'index.html'), rootHomePage);

const apiConfigPath = path.join(outputDir, 'frontend', 'general', 'js', 'api-config.js');
const apiConfig = fs.readFileSync(apiConfigPath, 'utf8');
const apiUrlDeclaration = /const defaultApiUrl = ['"][^'"]+['"];/;
if (!apiUrlDeclaration.test(apiConfig)) {
  throw new Error('Could not find defaultApiUrl in the frontend API configuration.');
}
fs.writeFileSync(apiConfigPath, apiConfig.replace(apiUrlDeclaration, `const defaultApiUrl = ${JSON.stringify(apiUrl)};`));

fs.writeFileSync(
  path.join(outputDir, '_redirects'),
  '/appointment /frontend/appointment/html/appoinment.html 302\n' +
  '/frontend/home/html/home / 301\n' +
  '/frontend/home/html/home/ / 301\n' +
  '/frontend/home/html/home.html / 301\n' +
  '/admin /admin/html/login.html 302\n' +
  '/admin/ /admin/html/login.html 302\n'
);

console.log(`Cloudflare Pages files prepared in dist for ${apiUrl}`);

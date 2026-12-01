const fs = require('node:fs');
const path = require('node:path');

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

for (const assetFolder of ['logo_image', 'extra', 'cuts_image']) {
  const source = path.join(projectRoot, 'assets', assetFolder);
  if (fs.existsSync(source)) {
    fs.cpSync(source, path.join(outputDir, 'assets', assetFolder), { recursive: true });
  }
}

const homePagePath = path.join(outputDir, 'frontend', 'home', 'html', 'home.html');
const homePage = fs.readFileSync(homePagePath, 'utf8');
const rootHomePage = homePage.replace('<head>', '<head>\n  <base href="/frontend/home/html/" />');
fs.writeFileSync(path.join(outputDir, 'index.html'), rootHomePage);

const apiConfigPath = path.join(outputDir, 'frontend', 'general', 'js', 'api-config.js');
const apiConfig = fs.readFileSync(apiConfigPath, 'utf8');
const localApiOrigin = "const localApiUrl = 'http://localhost:4000';";
fs.writeFileSync(apiConfigPath, apiConfig.replace(localApiOrigin, `const localApiUrl = ${JSON.stringify(apiUrl)};`));

fs.writeFileSync(
  path.join(outputDir, '_redirects'),
  '/appointment /frontend/appointment/html/appoinment.html 302\n'
);

console.log(`Cloudflare Pages files prepared in dist for ${apiUrl}`);

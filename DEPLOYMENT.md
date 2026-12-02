# Public website deployment

This deployment publishes the public homepage and booking page to Cloudflare Pages and the API to Azure App Service. The admin frontend is not included in the Cloudflare output yet. Admin API routes are mounted in the backend and protected by the existing JWT cookie middleware.

## 1. Deploy the API to Azure first

1. Push the project to GitHub.
2. Create a Linux Node.js App Service and connect the repository from Azure Deployment Center. Use the repository root as the app package path.
3. Use `npm start` as the startup command. It runs `node backend/index.js` and listens on Azure's `PORT` setting.
4. In App Service Configuration, add:
   - `DATABASE_URL`: the rotated Neon pooled connection string.
   - `CORS_ORIGINS`: the exact Cloudflare site origin, such as `https://baberappointment.hasnainmanga.dev`. Multiple origins can be comma-separated. Add `http://127.0.0.1:5500` and/or `http://localhost:5500` only when using a local frontend against the Azure API.
   - `ACCESS_TOKEN_SECRET`, `ACCESS_TOKEN_EXPIRY`, `REFRESH_TOKEN_SECRET`, and `REFRESH_TOKEN_EXPIRY` for admin sessions.
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_APIKEY`, and `CLOUDINARY_APISECRET` for admin gallery uploads.
5. Deploy and note the app URL, for example `https://your-app.azurewebsites.net`.
6. Check that `https://your-app.azurewebsites.net/api/v1/user/get-services` responds with JSON.

## 2. Deploy the public site to Cloudflare Pages

1. Create a Pages project connected to the same repository.
2. Set the root directory to the repository root.
3. Set the build command to `npm run build:cloudflare` and the output directory to `dist`.
4. Add the build environment variable `AZURE_API_URL` with the Azure origin, for example `https://your-app.azurewebsites.net` (no path after the host).
5. Deploy, then assign the Cloudflare subdomain/custom domain to the Pages project.
6. If the final Cloudflare origin differs from the value used in Azure `CORS_ORIGINS`, update that App Service setting and restart/redeploy the app.

The Cloudflare build creates `dist/` from the public `frontend/` files and the `assets/logo_image`, `assets/extra`, and `assets/cuts_image` folders. It also creates a root `index.html` for the homepage and an `/appointment` shortcut. `dist/` is generated and ignored by Git. The admin frontend is intentionally not copied into this output until its UI is ready to deploy.

## Local environment

The local `.env` file stays on the development machine and is ignored by Git. It contains `AZURE_API_URL` for local builds and `CORS_ORIGINS` for local backend development. Browser code cannot read `.env` directly; `scripts/build-cloudflare.js` injects `AZURE_API_URL` into the generated frontend config. Cloudflare Pages must also define `AZURE_API_URL` in its build environment. Azure App Service settings are configured separately from this local file.

For local admin development, serve the repository on `http://127.0.0.1:5500` or `http://localhost:5500`; the admin API calls use the shared frontend API config and target Azure. Azure's `CORS_ORIGINS` setting must include the exact local origin for credentialed admin requests to work from that origin.

Do not put the Neon connection string in Cloudflare Pages settings or frontend files. Rotate the connection string that was pasted in chat, then add the replacement only to Azure App Service Configuration and the local `.env`.

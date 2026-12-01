# Public website deployment

This deployment publishes the public homepage and booking page to Cloudflare Pages and the API to Azure App Service. The admin frontend is not included in the Cloudflare output, and admin-only API routers are not mounted in the Azure app.

## 1. Deploy the API to Azure first

1. Push the project to GitHub.
2. Create a Linux Node.js App Service and connect the repository from Azure Deployment Center. Use the repository root as the app package path.
3. Use `npm start` as the startup command. It runs `node backend/index.js` and listens on Azure's `PORT` setting.
4. In App Service Configuration, add:
   - `DATABASE_URL`: the rotated Neon pooled connection string.
   - `CORS_ORIGINS`: the exact Cloudflare site origin, such as `https://barber.example.com`. Multiple origins can be comma-separated.
5. Deploy and note the app URL, for example `https://your-app.azurewebsites.net`.
6. Check that `https://your-app.azurewebsites.net/api/v1/user/get-services` responds with JSON.

The `.github/workflows/main_barbarwebsite.yml` workflow deploys to the `BarbarWebsite` App Service using a publish profile. Download the profile from that app in the Azure portal and add its contents to the repository's GitHub Actions secrets as `AZUREAPPSERVICE_PUBLISH_PROFILE_BARBARWEBSITE`.

## 2. Deploy the public site to Cloudflare Pages

1. Create a Pages project connected to the same repository.
2. Set the root directory to the repository root.
3. Set the build command to `npm run build:cloudflare` and the output directory to `dist`.
4. Add the build environment variable `AZURE_API_URL` with the Azure origin, for example `https://your-app.azurewebsites.net` (no path after the host).
5. Deploy, then assign the Cloudflare subdomain/custom domain to the Pages project.
6. If the final Cloudflare origin differs from the value used in Azure `CORS_ORIGINS`, update that App Service setting and restart/redeploy the app.

The Cloudflare build creates `dist/` from the public `frontend/` files and the `assets/logo_image`, `assets/extra`, and `assets/cuts_image` folders. It also creates a root `index.html` for the homepage and an `/appointment` shortcut. `dist/` is generated and ignored by Git.

## Local environment

The local `.env` file stays on the development machine and is ignored by Git. For the current public deployment, Azure needs `DATABASE_URL` and `CORS_ORIGINS`; Azure provides `PORT`. The current local `.env` sets `PORT=4000`, so the public frontend uses `http://localhost:4000` during local development.

Do not put the Neon connection string in Cloudflare Pages settings or frontend files. Rotate the connection string that was pasted in chat, then add the replacement only to Azure App Service Configuration and the local `.env`.

# Patient Baliana portfolio

## Run the full system with Docker

1. Copy `backend/.env.example` to `backend/.env` and set the admin password,
   JWT secret, and Cloudinary credentials.
2. Start Docker Desktop, then run from this directory:

   ```powershell
   docker compose up --build
   ```

3. Open `http://localhost:8080`. The frontend proxies `/api` requests to the
   backend, and MongoDB data is stored in the `mongo-data` volume.

The backend `.env` file, dependencies, and build output are excluded from the
Docker build contexts and Git.

## Deploy the frontend to Vercel

Import this repository into Vercel and set the project root directory to
`frontend`. Vercel uses `frontend/vercel.json` to build the Vite app and route
client-side pages correctly.

Set `VITE_API_URL` in Vercel to the public URL of the separately deployed
backend (without a trailing slash). Configure the backend's MongoDB, admin,
JWT, and Cloudinary environment variables on its hosting platform. Vercel hosts
the frontend only; the API and database must be available separately.

Set `ADMIN_ADDITIONAL_EMAILS=Patientbaliana2@gmail.com` in the backend
environment to provision the additional admin account. It initially uses the
configured `ADMIN_PASSWORD`; the new admin can change it after signing in.

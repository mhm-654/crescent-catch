# Deployment guide

The front end goes on GitHub Pages and the API goes on a free cloud VM. Both deploy automatically from GitHub Actions when you push to `main`.

## 1. Put the code on GitHub

This folder's `origin` remote is the School GitLab (`git.cs.bham.ac.uk`). Keep it, and add GitHub as a second remote:

```bash
# Create an empty repository on github.com first (e.g. crescent-loop), then:
git remote add github git@github.com:YOUR-USERNAME/crescent-loop.git
git add .
git commit -m "Bare-bones Crescent Loop: core maths, web app, API, CI/CD"
git push origin main
git push github main
```

To push to both with one command later: `git remote set-url --add --push origin git@github.com:YOUR-USERNAME/crescent-loop.git` (then also re-add the GitLab URL as a push URL).

## 2. Front end on GitHub Pages

1. On GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Push to `main`. The **Deploy web app to GitHub Pages** workflow builds and publishes the site at `https://YOUR-USERNAME.github.io/crescent-loop/`.
3. Once the API is running (step 3), add a repository variable: **Settings → Secrets and variables → Actions → Variables → New variable**: `API_URL` = `https://your-api-domain`. Re-run the workflow.

If you get a `*.bham.team` domain for the front end, add it under Settings → Pages → Custom domain and set the variable `PAGES_BASE_PATH` to `/`.

## 3. API on a cloud VM (Azure for Students)

1. Create a VM: Ubuntu 24.04 or later, Availability: no infrastructure redundancy. Size B1s (x64) if offered; Azure for Students often blocks it, in which case choose Arm64 with size B2pts_v2 (the API image is built for both), or try another region (Sweden Central, North Europe, East US). Make the public IP static. Allow inbound ports 22, 80 and 443.
   If no size is offered at all, use the Oracle Cloud account (Always Free Ampere Arm VM; username `ubuntu`).
2. Point a domain at its public IP. Ask your supervisor for a `*.bham.team` name (for example `crescent-api.bham.team`). Caddy needs a real domain to get an HTTPS certificate, and the browser will block an `http://` API from an `https://` page.
3. On the VM:

   ```bash
   sudo apt update && sudo apt install -y docker.io docker-compose-v2
   sudo usermod -aG docker $USER   # log out and back in
   mkdir -p ~/crescent
   nano ~/crescent/api.env         # copy deploy/api.env.example and fill it in
   ```

4. Create an SSH key for GitHub Actions (on your Mac):

   ```bash
   ssh-keygen -t ed25519 -f ~/.ssh/crescent_deploy -N ""
   ssh-copy-id -i ~/.ssh/crescent_deploy.pub azureuser@VM-IP
   ```

5. On GitHub, add **secrets**: `VM_HOST` (IP or domain), `VM_USER` (e.g. `azureuser`), `VM_SSH_KEY` (contents of `~/.ssh/crescent_deploy`). Add the **variable** `DEPLOY_API` = `true`.
6. Push to `main` or run **Deploy API to the cloud VM** by hand. Check `https://your-api-domain/health`.

## 4. Database on Supabase (optional for the first demo)

1. Create a free project at supabase.com.
2. Open the SQL editor and run `apps/api/db/schema.sql`.
3. Put `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (Project settings → API) in `~/crescent/api.env` on the VM, then `docker compose --env-file api.env --env-file image.env up -d`.

Without these values the API uses an in-memory store, which is fine for a demo but loses data on restart. `/health` shows which store is in use.

## Checklist before the meeting

- [x] CI workflow green on GitHub
- [x] Pages site loads and shows the Tonight card and map
- [ ] `/health` on the API returns `ok: true`
- [ ] Submitting a report from the Pages site shows the server's plausibility check

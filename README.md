# OPG Zdunić — evidencija radnih sati

React aplikacija za unos radnih sati više radnika, s lokalnim spremanjem i opcionalnom sinkronizacijom na **Google Sheets**.

**Live:** nakon deploya → `https://STRILKAN.github.io/opgzdunic/` (zamijenite korisničko ime i naziv repoa)

## Pokretanje lokalno

```bash
npm install
cp .env.example .env
# u .env upišite VITE_GOOGLE_CLIENT_ID (vidi dolje)
npm run dev
```

## Deploy na GitHub Pages

### 1. Novi repozitorij na GitHubu

1. [github.com/new](https://github.com/new) → ime npr. `opgzdunic` → **Public** → Create repository (bez README).

### 2. Push koda s računala

U mapi projekta:

```powershell
git init
git add .
git commit -m "Initial commit: OPG Zdunić evidencija radnih sati"
git branch -M main
git remote add origin https://github.com/STRILKAN/opgzdunic.git
git push -u origin main
```

(Zamijenite `STRILKAN` svojim GitHub korisničkim imenom.)

### 3. Uključite GitHub Pages

1. Repozitorij → **Settings** → **Pages**
2. **Build and deployment** → Source: **GitHub Actions**
3. Nakon pusha na `main`, workflow **Deploy to GitHub Pages** automatski objavi stranicu (Actions tab → zelena kvačica).

### 4. Google OAuth na produkciji (opcionalno)

1. [Google Cloud Console](https://console.cloud.google.com/) → OAuth client → **Authorized JavaScript origins**:
   - `http://localhost:5173`
   - `https://STRILKAN.github.io` (točno ovako, bez putanje repoa)
2. GitHub repozitorij → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**:
   - Name: `VITE_GOOGLE_CLIENT_ID`
   - Value: vaš Client ID
3. Ponovno pokrenite deploy: **Actions** → **Deploy to GitHub Pages** → **Run workflow**

Bez secret-a aplikacija radi; Google sinkronizacija traži Client ID.

## Korištenje aplikacije

U aplikaciji otvorite **Kako koristiti — kratke upute** na vrhu stranice.

- **Radnici** — dodajte članove OPG-a
- **Novi unos** — datum, sati, radnik, aktivnost
- **Pregled** — filter po mjesecu i radniku; izvoz **CSV**, **Excel**, **Word**
- Sve se **automatski sprema** u preglednik dok tipkate

## Google Sheets (opcionalno)

1. Uključite **Google Sheets API** u Cloud Console.
2. OAuth **Web application** client ID u `.env` (lokalno) ili GitHub secret (produkcija).
3. U aplikaciji: **Poveži Google račun** → **Nova tablica** ili povežite postojeću.

## Build

```bash
npm run build
npm run preview
```

Produkcijski build s putanjom za GitHub Pages:

```bash
$env:VITE_BASE_PATH="/opgzdunic/"; npm run build
```

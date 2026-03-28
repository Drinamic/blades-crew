# ⚡ Beyblade Tournament App

React PWA per la gestione di tornei Beyblade — frontend per backend NestJS.

## Stack

- **React 18** + **TypeScript**
- **Vite** + **vite-plugin-pwa** (service worker, manifest)
- **React Router v6** (routing client-side)
- **Axios** (API client con JWT interceptor)
- **FontAwesome** (icone)
- **CSS custom properties** (theme dark/light, no framework)

## Avvio rapido

```bash
# 1. Clona e installa
git clone <repo>
cd beyblade-tournament-app
npm install

# 2. Configura env
cp .env.example .env
# Modifica VITE_API_URL con l'URL del tuo backend NestJS

# 3. Avvia dev server
npm run dev
```

## Struttura

```
src/
├── components/
│   ├── layout/     # BottomNav, TopBar, PageLayout
│   └── ui/         # Button, Badge, Card, Spinner, EmptyState
├── context/        # AuthContext
├── hooks/          # usePolling, useAuth, useTournaments, useTheme
├── pages/          # Home, Tornei, TorneoDettaglio, Profilo, Inventario, Combo, Statistiche, Login
├── services/       # apiClient (Axios), authService, inventoryService, comboService, tournamentService
├── styles/         # globals.css (CSS variables, reset, utilities)
└── types/          # TypeScript interfaces (AuthUser, Tournament, Match, Round…)
```

## Funzionalità implementate

- ✅ PWA con manifest e service worker
- ✅ Routing completo con React Router v6
- ✅ Auth (login/register) con JWT salvato in localStorage
- ✅ Protezione route con `ProtectedRoute`
- ✅ Bottom navigation bar stile Pokémon TCGP (5 tab)
- ✅ Dark/Light mode con persist
- ✅ Polling ogni 10s per tornei e sfide
- ✅ Servizi API completi (auth, inventario, combo, tornei, match)
- ✅ Pagine: Home, Tornei, Torneo Dettaglio (tabs), Profilo, Inventario, Combo, Statistiche

## Variabili d'ambiente

| Variabile      | Descrizione                     | Default                 |
|----------------|---------------------------------|-------------------------|
| `VITE_API_URL` | URL base del backend NestJS     | `http://localhost:3000` |

## Branch

- `main` — produzione
- `feature/setup-pwa` — questo setup iniziale

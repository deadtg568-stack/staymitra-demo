# Staymitra — Frontend Demo Build

Ye sirf **frontend** hai (koi backend/server/database nahi). Sab data
mock/dummy hai aur browser ke localStorage mein save hota hai, isliye
client ko demo dikhane ke liye Vercel par direct deploy ho sakta hai.

## Demo Login Accounts

| Role          | Username    | Password   |
|---------------|-------------|------------|
| Super Admin   | superadmin  | super123   |
| Admin         | admin       | admin123   |
| Receptionist  | reception   | recep123   |
| Housekeeping  | housekeep   | house123   |
| Chef          | chef        | chef123    |

(Login screen par ye buttons already dikhte hain, click karke auto-fill ho jayega.)

## Deploy to Vercel

1. Is folder ko GitHub repo mein push karein (ya seedha Vercel CLI se deploy karein).
2. Vercel par "New Project" → is repo ko import karein.
3. Framework preset: **Vite** (auto-detect ho jayega).
   - Build Command: `npm run build`
   - Output Directory: `dist`
4. Deploy — bas, koi environment variable set karne ki zarurat nahi hai.

### Vercel CLI se seedha deploy (optional)

```
npm install -g vercel
cd staymitra
vercel
```

## Local run/test

```
npm install
npm run dev
```

## Note

- Ye build ek working demo hai — dummy data ke saath login, booking,
  rooms, billing, housekeeping, POS, CRM, staff, admin, reports sab
  kaam karte hain.
- Data browser ke localStorage mein store hota hai, to refresh karne
  par bhi changes bane rehte hain (jab tak browser storage clear na ho).
- Jab real backend ready ho jaye, `src/api.js` ko wapas asli
  fetch-based version se replace kar dena — baaki poora code (App.jsx)
  bina kisi change ke chalega.
- AI Concierge page mein reply local dummy data se generate hota hai
  (koi real AI call nahi hai is demo mein).

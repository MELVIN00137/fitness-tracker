# FitTrack

Personal fitness dashboard: daily meal calories and macros, water, body weight (daily and weekly check-ins), sleep, steps, energy, and a workout logger for a 5-day Push / Pull / Legs / Upper / Lower split, with max weight, estimated 1RM and PR tracking per exercise.

## Stack
- Next.js 16 (App Router) + Tailwind CSS 4 + Recharts
- Storage: a private **Vercel Blob** store holds one JSON document (`fitness/db.json`) and progress photos. Without `BLOB_READ_WRITE_TOKEN`, data is saved to `.data/` on the local disk.
- Login: a single password (`APP_PASSWORD`). If it is unset, auth is disabled (local dev only).

## Environment variables
| Name | Purpose |
| --- | --- |
| `APP_PASSWORD` | Password for the login screen |
| `AUTH_SECRET` | Random string mixed into the session cookie |
| `BLOB_READ_WRITE_TOKEN` | Added automatically when a Blob store is connected to the Vercel project |

## Develop
```bash
npm install
npm run dev
```

## How targets are calculated
- BMR: Mifflin-St Jeor; maintenance (TDEE) = BMR × activity factor (default 1.55 for 5 sessions a week)
- Calories: TDEE + goal offset (moderate cut = −450 kcal)
- Protein: 2.0 g/kg on a cut (1.8 g/kg otherwise). Fat: 0.8 g/kg. Carbs: the remaining calories
- Water: 35 ml/kg, plus 600 ml on training days
- Targets update from your most recent weigh-in.

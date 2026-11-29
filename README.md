# FestiMali

Application web de gestion de salles de fête, maquis et appartements meublés à Bamako.

## Prérequis

- Node.js 18+
- Un projet Firebase (Auth + Firestore)

## Installation

```bash
npm install
cp .env.local.example .env.local
# renseigner les 6 clés Firebase dans .env.local
npm run dev
```

## Scripts

- `npm run dev` : serveur de développement Vite
- `npm run build` : vérification TypeScript + build production
- `npm run preview` : prévisualisation du build

## Structure

- `src/App.tsx` : point d'entrée, bascule Espace Client / Espace Admin
- `src/components/ClientPortal.tsx` : catalogue public et demande de réservation
- `src/components/AdminPortal.tsx` : back-office gérant
- `src/lib/espaceService.ts` : accès Firestore (espaces, demandes, réservations, paiements)
- `src/lib/firebase.ts` : initialisation conditionnelle Firebase
- `firestore.rules` : règles de sécurité Firestore

## Déploiement des règles

```bash
firebase deploy --only firestore:rules
```

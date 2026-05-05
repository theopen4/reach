# Reach — LinkedIn Prospecting for DevSecOps

[![CI Pipeline](https://github.com/VOTRE_USERNAME/reach/actions/workflows/ci.yml/badge.svg)](https://github.com/VOTRE_USERNAME/reach/actions/workflows/ci.yml)
[![Security Scan](https://img.shields.io/badge/security-trivy-blue)](https://github.com/VOTRE_USERNAME/reach/security/code-scanning)

Plateforme de prospection LinkedIn automatisée pour consultants et freelances DevSecOps.

> **🚀 CI/CD** : Pipeline DevSecOps complet avec GitHub Actions + ArgoCD ([Voir la doc](CI_CD_README.md))

## Stack
- **Frontend**: Next.js 14 (App Router) + Tailwind CSS + React Query + Zustand
- **Backend**: NestJS + Prisma ORM
- **Database**: PostgreSQL + Redis
- **AI**: Anthropic Claude Haiku (messages + scoring)
- **LinkedIn**: Unipile SDK (envoi/réception réels)
- **Paiements**: Stripe
- **Déploiement**: Docker Compose

## Démarrage rapide

```bash
cp .env.example .env
# Éditer .env — POSTGRES_PASSWORD, JWT_SECRET, PGADMIN_PASSWORD sont obligatoires

docker compose up -d

# Frontend:  http://localhost:3000
# Backend:   http://localhost:3001/api
# Swagger:   http://localhost:3001/api/docs
# pgAdmin:   http://localhost:5050
```

## Credentials demo

```
Email:    demo@reach.dev
Password: demo1234
```

## Fonctionnalités

- **Dashboard**: Métriques temps réel, agents IA, activité récente
- **Prospects CRM**: Scoring IA DevSecOps (CISO/CTO en priorité), champs `techStack` et `complianceNeeds`
- **Campagnes**: 4 séquences préconfigurées : Audit Sécurité, Conformité NIS2/DORA, DevSecOps Consulting, Secure Coding Training
- **Messages IA**: Prompts orientés expert technique (pas commercial générique), en français
- **Inbox**: Messages LinkedIn avec co-pilote IA
- **Analytics**: Métriques prospection + recommandations IA

## Protection anti-bannissement LinkedIn

| Mécanisme | Valeur |
|-----------|--------|
| Limite journalière | 15 connexions/jour (configurable) |
| Délais aléatoires | Activés par défaut |
| Pause weekend | Activée par défaut |
| Re-queue si limite atteinte | Reporte automatiquement au lendemain |

## Scoring IA des prospects

| Titre | Score |
|-------|-------|
| CISO / CSO / Chief Security Officer | 90–100 |
| CTO | 85–95 |
| VP Engineering / VP Infra | 75–89 |
| Head of Security / Security Manager | 70–82 |
| Head of DevOps / Platform Lead | 60–74 |

Industries prioritaires : Fintech, HealthTech, GovTech, Banking, Insurance, SaaS Scale-up

## Variables d'environnement requises

| Variable | Requis |
|----------|--------|
| `POSTGRES_PASSWORD` | ✅ |
| `JWT_SECRET` | ✅ |
| `PGADMIN_PASSWORD` | ✅ |
| `ANTHROPIC_API_KEY` | Recommandé (sinon fallback) |
| `UNIPILE_DSN` + `UNIPILE_API_KEY` | Pour LinkedIn réel |
| `STRIPE_SECRET_KEY` | Optionnel |

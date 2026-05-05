# 🚀 CI/CD Pipeline - Reach Application

## 📦 Architecture DevSecOps

```
┌──────────────┐
│ Git Push     │
└──────┬───────┘
       │
       ▼
┌──────────────────────────────────────────────────────┐
│         GitHub Actions (CI Pipeline)                 │
│                                                      │
│  1. 📝 Code Quality (ESLint, Prettier, TypeScript)  │
│  2. 🧪 Tests (Jest, Coverage)                       │
│  3. 🔐 Security Scan (Trivy, GitLeaks, npm audit)   │
│  4. 🐳 Dockerfile Lint (Hadolint)                   │
│  5. 🏗️  Build Docker Images (Multi-stage)           │
│  6. 🛡️  Container Scan (Trivy)                       │
│  7. 📤 Push to GHCR (ghcr.io)                       │
└──────────────┬───────────────────────────────────────┘
               │
               ▼
        ┌──────────────┐
        │    GHCR      │
        │  (Registry)  │
        └──────┬───────┘
               │
               ▼
        ┌──────────────┐
        │   ArgoCD     │
        │ (CD - Auto)  │
        └──────┬───────┘
               │
               ▼
        ┌──────────────┐
        │  Kubernetes  │
        │ or Docker    │
        └──────────────┘
```

## 🎯 Features du Pipeline

### ✅ Sécurité (DevSecOps)
- ✅ **Secret Detection** : GitLeaks détecte les clés API / tokens
- ✅ **Dependency Scan** : npm audit + Trivy (CVE)
- ✅ **Container Scan** : Trivy scan des images Docker
- ✅ **SARIF Upload** : Résultats dans GitHub Security tab
- ✅ **Dockerfile Lint** : Hadolint best practices

### 🏗️ Build & Quality
- ✅ **Multi-stage Docker** : Images optimisées (<500MB)
- ✅ **Docker Layer Caching** : Build rapide (3-5min après 1er build)
- ✅ **TypeScript Check** : Validation types avant build
- ✅ **ESLint** : Code quality frontend + backend
- ✅ **Tests automatiques** : Jest avec Redis

### 📦 Registry & Tagging
- ✅ **GHCR (GitHub Container Registry)** : Gratuit, illimité
- ✅ **Multi-tags** :
  - `latest` (branche main uniquement)
  - `{branch}-{sha}` (ex: `feat-abc1234`)
  - `{branch}` (ex: `main`, `develop`)
- ✅ **Image metadata** : Labels automatiques (version, commit, date)

### 🔄 CI Triggers
- ✅ Push sur `main`, `develop`, `feat/**`
- ✅ Pull Requests vers `main`, `develop`
- ✅ Parallel jobs (plus rapide)

## 📂 Fichiers créés

```
.github/
├── workflows/
│   └── ci.yml                    # Pipeline CI complet
├── scripts/
│   └── test-ci-locally.sh       # Test local avec 'act'
├── dependabot.yml               # Auto-update dependencies
└── SETUP_CI.md                  # Guide de setup détaillé

.gitleaksignore                  # GitLeaks false positives
CI_CD_README.md                  # Ce fichier
```

## 🚀 Quick Start

### 1. Configuration initiale (une seule fois)

```bash
# 1. Activer les permissions GitHub Actions
# Aller sur : Settings > Actions > General
# - Workflow permissions : "Read and write permissions"
# - Cocher "Allow GitHub Actions to create and approve pull requests"

# 2. (Optionnel) Configurer secrets
# Settings > Secrets and variables > Actions > New repository secret
# - NEXT_PUBLIC_API_URL (optionnel, défaut: http://localhost:3001/api)
```

### 2. Tester le pipeline

```bash
# Créer une branche feature
git checkout -b feat/test-ci

# Commit vos changements
git add .
git commit -m "feat: test CI pipeline"

# Push (le pipeline se lance automatiquement)
git push origin feat/test-ci
```

### 3. Vérifier le pipeline

```bash
# Voir les logs sur GitHub
# https://github.com/VOTRE_USERNAME/reach/actions

# Attendre ~5-10 minutes (1er build)
# Builds suivants : ~3-5 minutes (grâce au cache)
```

### 4. Voir les images Docker

```bash
# Images disponibles sur GHCR
# https://github.com/VOTRE_USERNAME?tab=packages

# Pull l'image (exemple)
docker pull ghcr.io/VOTRE_USERNAME/reach/frontend:latest
docker pull ghcr.io/VOTRE_USERNAME/reach/backend:latest
```

## 🔧 Commandes utiles

### Tester localement (sans GitHub)

```bash
# Installer 'act' (teste GitHub Actions localement)
# macOS
brew install act

# Linux
curl https://raw.githubusercontent.com/nektos/act/master/install.sh | sudo bash

# Tester un job spécifique
./.github/scripts/test-ci-locally.sh
```

### Pull une image depuis GHCR

```bash
# Login à GHCR
echo $GITHUB_TOKEN | docker login ghcr.io -u USERNAME --password-stdin

# Pull l'image
docker pull ghcr.io/VOTRE_USERNAME/reach/frontend:main-abc1234

# Run l'image
docker run -p 3000:3000 ghcr.io/VOTRE_USERNAME/reach/frontend:latest
```

### Voir les vulnérabilités détectées

```bash
# Sur GitHub
# Security tab > Code scanning alerts

# Localement avec Trivy
docker run --rm -v $(pwd):/workspace aquasecurity/trivy:latest fs /workspace
```

## 🛡️ Sécurité - Outils utilisés

| Outil | Type | Détection |
|-------|------|-----------|
| **GitLeaks** | Secret Detection | API keys, tokens, passwords dans le code |
| **npm audit** | Dependency Scan | CVE dans les packages NPM |
| **Trivy** | Multi-scanner | CVE (dépendances + containers), misconfigurations |
| **Hadolint** | Dockerfile Lint | Best practices Docker |

### Niveaux de sévérité

- 🔴 **CRITICAL** : Bloque le pipeline
- 🟠 **HIGH** : Bloque le pipeline
- 🟡 **MEDIUM** : Warning (ne bloque pas)
- 🟢 **LOW** : Info (ne bloque pas)

## 📊 Pipeline Stages & Temps

| Stage | Temps estimé | Peut échouer |
|-------|-------------|--------------|
| Code Quality | ~2-3 min | ✅ Oui (ESLint errors) |
| Tests | ~2-3 min | ✅ Oui (tests fail) |
| Security Scan | ~1-2 min | ✅ Oui (secrets détectés) |
| Dockerfile Lint | ~30s | ⚠️ Warning only |
| Build Images | ~5-7 min (1er), ~2-3 min (cache) | ✅ Oui (build errors) |
| Container Scan | ~1-2 min | ✅ Oui (CVE CRITICAL/HIGH) |

**Total** : ~10-15 minutes (1er build), ~5-8 minutes (builds suivants)

## 🐛 Troubleshooting

### ❌ Erreur : "Permission denied to push to GHCR"

**Cause** : Workflow permissions insuffisantes

**Solution** :
1. Settings > Actions > General
2. Workflow permissions → **Read and write permissions**
3. Re-run le workflow

### ❌ Erreur : "npm audit found HIGH vulnerabilities"

**Cause** : Packages NPM avec CVE

**Solution** :
```bash
cd backend
npm audit fix

# Si fix automatique impossible
npm audit fix --force

# Vérifier manuellement
npm audit
```

### ❌ Erreur : "Trivy found CRITICAL vulnerabilities"

**Cause** : Image Docker avec CVE critiques

**Solution** :
1. Voir le rapport dans `Security > Code scanning`
2. Identifier le package vulnérable
3. Mettre à jour la version dans `package.json`
4. Rebuild

### ⚠️ Warning : "Hadolint - Dockerfile issues"

**Cause** : Best practices Docker non respectées

**Solution** : Généralement non-bloquant, mais vérifier les warnings

### 🐌 Build très lent (>15 minutes)

**Cause** : Pas de cache Docker

**Solution** : 
- Le cache est automatique via GitHub Actions cache
- Les builds suivants seront plus rapides
- Si toujours lent, vérifier la taille des `node_modules`

## 📈 Monitoring & Métriques

### GitHub Actions

- **Usage** : Settings > Billing > Actions minutes used
- **Gratuit** : 2000 min/mois (private repo), illimité (public)
- **Ce pipeline** : ~10 min par run

### GitHub Container Registry

- **Storage** : Settings > Billing > Packages storage
- **Gratuit** : Illimité pour public repos
- **Ce pipeline** : ~1-2 GB (frontend + backend images)

### Security Alerts

- **Dependabot** : Security > Dependabot alerts
- **Code Scanning** : Security > Code scanning alerts (Trivy)
- **Secret Scanning** : Security > Secret scanning alerts (GitLeaks)

## 🔄 Dependabot (Auto-updates)

Le fichier `.github/dependabot.yml` est configuré pour :

- ✅ **NPM** : Check hebdomadaire des updates
  - Frontend (`/frontend/package.json`)
  - Backend (`/backend/package.json`)
- ✅ **GitHub Actions** : Check hebdomadaire des actions
- ✅ **Auto-merge** : Peut être configuré pour les patch versions

## 🎯 Next Steps - ArgoCD

Une fois le CI validé, configurer ArgoCD pour le déploiement continu :

1. **Installer ArgoCD** sur votre cluster Kubernetes
2. **Créer les manifests Kubernetes** (`k8s/` folder)
3. **Configurer ArgoCD Application** (voir `.github/SETUP_CI.md`)
4. **Setup Image Updater** pour auto-deploy nouvelles images
5. **Configurer notifications** (Slack, Discord)

## 📚 Documentation

- [📖 Setup Guide complet](.github/SETUP_CI.md)
- [GitHub Actions Docs](https://docs.github.com/en/actions)
- [GHCR Docs](https://docs.github.com/en/packages)
- [Trivy Docs](https://aquasecurity.github.io/trivy/)
- [ArgoCD Docs](https://argo-cd.readthedocs.io/)

## 🤝 Support

- **Issues** : Ouvrir une issue sur GitHub
- **Security** : Voir Security tab pour vulnérabilités
- **Logs** : Actions tab pour voir les logs détaillés

---

**🎉 Pipeline CI/CD prêt à l'emploi !**

Push votre code sur GitHub et regardez la magie opérer ✨

# 🚀 Setup CI/CD avec GitHub Actions + ArgoCD

## 📋 Architecture

```
┌─────────────────┐      ┌──────────────────┐      ┌─────────────┐
│  GitHub Repo    │─────▶│ GitHub Actions   │─────▶│   GHCR      │
│  (Code Push)    │      │ (Build & Test)   │      │ (Registry)  │
└─────────────────┘      └──────────────────┘      └─────────────┘
                                                           │
                                                           ▼
                                                    ┌─────────────┐
                                                    │  ArgoCD     │
                                                    │  (Deploy)   │
                                                    └─────────────┘
```

## ✅ Étape 1 : Configuration GitHub

### 1.1 Secrets GitHub (optionnels pour l'instant)

Aller dans `Settings > Secrets and variables > Actions > New repository secret`

**Secrets requis pour ArgoCD (plus tard) :**
- `ARGOCD_SERVER` - URL de votre serveur ArgoCD
- `ARGOCD_TOKEN` - Token d'authentification ArgoCD

**Secrets optionnels :**
- `NEXT_PUBLIC_API_URL` - URL de l'API backend (défaut: http://localhost:3001/api)

### 1.2 Activer GitHub Container Registry

1. Aller dans `Settings > Packages`
2. Les images seront automatiquement publiées sur `ghcr.io/VOTRE_USERNAME/reach/frontend` et `backend`

### 1.3 Permissions des Workflows

1. Aller dans `Settings > Actions > General`
2. Sous "Workflow permissions", sélectionner :
   - ✅ **Read and write permissions**
3. Cocher :
   - ✅ **Allow GitHub Actions to create and approve pull requests**

## ✅ Étape 2 : Tester le Pipeline

### Test 1 : Push sur une branche feature

```bash
git checkout -b feat/test-ci
git add .
git commit -m "test: CI pipeline"
git push origin feat/test-ci
```

### Test 2 : Créer une Pull Request

1. Aller sur GitHub
2. Créer une PR `feat/test-ci` → `main`
3. Le pipeline s'exécute automatiquement
4. Vérifier les checks :
   - ✅ Code Quality
   - ✅ Tests
   - ✅ Security Scan
   - ✅ Build Images
   - ✅ Container Scan

### Test 3 : Merge sur main

1. Merger la PR
2. Le pipeline rebuild avec tag `latest` + `main-{sha}`
3. Images disponibles sur GHCR

## 📦 Images Docker créées

Après chaque push, les images sont disponibles sur :

```
ghcr.io/VOTRE_USERNAME/reach/frontend:latest
ghcr.io/VOTRE_USERNAME/reach/frontend:main-abc1234
ghcr.io/VOTRE_USERNAME/reach/backend:latest
ghcr.io/VOTRE_USERNAME/reach/backend:main-abc1234
```

## 🔍 Monitoring du Pipeline

### Voir les logs

1. GitHub → `Actions` tab
2. Cliquer sur le workflow run
3. Voir les jobs et steps

### Voir les images

1. GitHub → `Packages` (dans le profil)
2. Voir `reach/frontend` et `reach/backend`

### Voir les vulnérabilités détectées

1. GitHub → `Security` tab
2. `Dependabot alerts` pour les dépendances
3. `Code scanning` pour Trivy

## ✅ Étape 3 : Configuration ArgoCD (à faire après)

### 3.1 Créer un Application Manifest pour ArgoCD

```yaml
# argocd/application.yaml
apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: reach-app
  namespace: argocd
spec:
  project: default
  source:
    repoURL: https://github.com/VOTRE_USERNAME/reach
    targetRevision: main
    path: k8s  # Dossier avec vos manifests Kubernetes
  destination:
    server: https://kubernetes.default.svc
    namespace: reach-production
  syncPolicy:
    automated:
      prune: true
      selfHeal: true
    syncOptions:
      - CreateNamespace=true
```

### 3.2 ArgoCD Image Updater

```yaml
# argocd/image-updater.yaml
apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  annotations:
    argocd-image-updater.argoproj.io/image-list: |
      frontend=ghcr.io/VOTRE_USERNAME/reach/frontend:~main
      backend=ghcr.io/VOTRE_USERNAME/reach/backend:~main
    argocd-image-updater.argoproj.io/frontend.update-strategy: latest
    argocd-image-updater.argoproj.io/backend.update-strategy: latest
```

## 🛠️ Outils utilisés (100% gratuit)

| Outil | Usage | Coût |
|-------|-------|------|
| GitHub Actions | CI/CD | 2000 min/mois (privé) ou illimité (public) |
| GHCR | Registry Docker | Gratuit (storage illimité public) |
| Trivy | Security scan | Gratuit |
| GitLeaks | Secret detection | Gratuit |
| Hadolint | Dockerfile lint | Gratuit |
| npm audit | Dependency scan | Gratuit |
| Dependabot | Auto-updates | Gratuit |

## 🐛 Troubleshooting

### Erreur : "Permission denied to push to GHCR"

**Solution :**
1. Settings > Actions > General
2. Workflow permissions → **Read and write**

### Erreur : "npm audit found vulnerabilities"

**Solution :**
```bash
cd backend
npm audit fix
# ou ignorer certaines vulnérabilités
npm audit --production --audit-level=high
```

### Erreur : "Trivy found CRITICAL vulnerabilities"

**Solution :**
1. Voir le rapport dans Security > Code scanning
2. Mettre à jour les dépendances vulnérables
3. Ou ajouter une exception si false positive

### Build lent (> 10 minutes)

**Solution :**
- Le cache Docker Buildx est activé automatiquement
- Les builds suivants seront plus rapides (~3-5 min)

## 📚 Documentation

- [GitHub Actions](https://docs.github.com/en/actions)
- [GHCR](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry)
- [Trivy](https://aquasecurity.github.io/trivy/)
- [ArgoCD](https://argo-cd.readthedocs.io/)

## 🎯 Next Steps

1. ✅ Configurer les secrets GitHub
2. ✅ Tester le pipeline sur une branche
3. ✅ Vérifier les images sur GHCR
4. 🔜 Configurer ArgoCD
5. 🔜 Créer les manifests Kubernetes
6. 🔜 Setup monitoring (Prometheus/Grafana)

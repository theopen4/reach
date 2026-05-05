# 🚀 Quickstart - CI/CD Pipeline

## ✅ Setup en 3 étapes (5 minutes)

### 1️⃣ Configurer GitHub (une seule fois)

1. Aller sur GitHub → **Settings** > **Actions** > **General**
2. Sous "Workflow permissions" :
   - ✅ Cocher **"Read and write permissions"**
   - ✅ Cocher **"Allow GitHub Actions to create and approve pull requests"**
3. Click **Save**

### 2️⃣ Push votre code

```bash
git add .
git commit -m "feat: add CI/CD pipeline"
git push origin feat/chemin-a-workflow-manuel
```

### 3️⃣ Vérifier le pipeline

1. Aller sur GitHub → **Actions** tab
2. Voir le workflow run en cours
3. Attendre ~5-10 minutes (1er build)
4. ✅ Pipeline success = Images Docker créées sur GHCR

---

## 📦 Résultat

Après le pipeline, vos images sont disponibles sur :

```
ghcr.io/VOTRE_USERNAME/reach/frontend:latest
ghcr.io/VOTRE_USERNAME/reach/backend:latest
```

---

## 🔍 Voir les images

1. GitHub → Profil → **Packages**
2. Voir `reach/frontend` et `reach/backend`

---

## 🐛 Problème ?

### ❌ "Permission denied to push to GHCR"

**Solution** : Vérifier Settings > Actions > General > Workflow permissions = "Read and write"

### ❌ "npm audit failed"

**Solution** :
```bash
cd backend
npm audit fix
git add package*.json
git commit -m "fix: update vulnerable dependencies"
git push
```

### ❌ "Trivy found vulnerabilities"

**Solution** : Voir GitHub → Security → Code scanning alerts

---

## 📚 Documentation complète

- [📖 CI/CD README complet](../CI_CD_README.md)
- [🛠️ Setup détaillé](SETUP_CI.md)
- [🔧 Test local](scripts/test-ci-locally.sh)

---

**C'est tout ! 🎉**

Votre pipeline CI est maintenant actif. ArgoCD peut maintenant déployer automatiquement vos images.

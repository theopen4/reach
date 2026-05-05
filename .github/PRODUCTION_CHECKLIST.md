# ✅ Production Readiness Checklist

## 🔐 Sécurité

- [ ] **Secrets GitHub configurés** (si nécessaire)
  - [ ] `ARGOCD_SERVER` (pour auto-deploy)
  - [ ] `ARGOCD_TOKEN` (pour auto-deploy)
  - [ ] `NEXT_PUBLIC_API_URL` (optionnel)

- [ ] **Variables d'environnement production**
  - [ ] `DATABASE_URL` - PostgreSQL production (RDS, Supabase, etc.)
  - [ ] `JWT_SECRET` - Strong secret (min 32 chars)
  - [ ] `ANTHROPIC_API_KEY` - API key Claude
  - [ ] `STRIPE_SECRET_KEY` - Production key
  - [ ] `UNIPILE_API_KEY` - LinkedIn API
  - [ ] `REDIS_HOST` - Redis production

- [ ] **Scan de sécurité**
  - [ ] Aucune vulnérabilité CRITICAL dans Trivy
  - [ ] Aucun secret détecté par GitLeaks
  - [ ] npm audit clean (ou exceptions documentées)
  - [ ] Dependabot activé et configuré

## 🏗️ Infrastructure

- [ ] **Base de données**
  - [ ] PostgreSQL managé (AWS RDS, Supabase, etc.)
  - [ ] Backups automatiques configurés
  - [ ] Migrations Prisma testées
  - [ ] Connection pooling configuré (PgBouncer recommandé)

- [ ] **Redis**
  - [ ] Redis managé (ElastiCache, Upstash, etc.)
  - [ ] Persistence configurée (AOF ou RDB)
  - [ ] Max memory policy définie

- [ ] **Container Registry**
  - [ ] GHCR permissions configurées
  - [ ] Images taguées correctement
  - [ ] Image cleanup policy configuré (garder 10-20 dernières)

- [ ] **Orchestration**
  - [ ] Kubernetes/Docker Swarm/ECS configuré
  - [ ] Health checks configurés (`/health` endpoint)
  - [ ] Resource limits définis (CPU, RAM)
  - [ ] Auto-scaling configuré (si Kubernetes)

## 🚀 CI/CD

- [ ] **GitHub Actions**
  - [ ] Workflow permissions "Read and write" activé
  - [ ] Pipeline passe sur main branch
  - [ ] Tests coverage > 80% (si applicable)
  - [ ] Build time < 10 minutes

- [ ] **ArgoCD**
  - [ ] Application ArgoCD créée
  - [ ] Image Updater configuré
  - [ ] Sync policy définie (auto ou manual)
  - [ ] Rollback strategy définie

- [ ] **Monitoring**
  - [ ] Logs centralisés (CloudWatch, Datadog, Loki)
  - [ ] Metrics (Prometheus, Grafana)
  - [ ] Alerting configuré (PagerDuty, Opsgenie)
  - [ ] Error tracking (Sentry, Rollbar)

## 📊 Performance

- [ ] **Frontend**
  - [ ] Next.js standalone build activé (`output: 'standalone'`)
  - [ ] Images optimisées (WebP, lazy loading)
  - [ ] CDN configuré (CloudFront, Vercel Edge, Cloudflare)
  - [ ] Service Worker pour offline (si applicable)

- [ ] **Backend**
  - [ ] Connection pooling Prisma configuré
  - [ ] Rate limiting activé (ThrottlerModule)
  - [ ] CORS configuré correctement
  - [ ] Compression activée (gzip, brotli)

- [ ] **Database**
  - [ ] Index créés sur colonnes fréquentes
  - [ ] Queries optimisées (EXPLAIN ANALYZE)
  - [ ] Connection pool size configuré

## 🧪 Tests

- [ ] **Tests automatisés**
  - [ ] Unit tests passent (backend)
  - [ ] E2E tests passent (si applicable)
  - [ ] Load testing effectué (Artillery, k6)
  - [ ] Smoke tests post-déploiement

- [ ] **Environnements**
  - [ ] Staging environment testé
  - [ ] Production smoke tests définis
  - [ ] Rollback procedure testée

## 📝 Documentation

- [ ] **Code**
  - [ ] README mis à jour
  - [ ] API documentation (Swagger)
  - [ ] Environment variables documentées
  - [ ] Architecture diagram créé

- [ ] **Opérations**
  - [ ] Runbook créé (comment déployer, rollback)
  - [ ] Incident response plan défini
  - [ ] On-call rotation configurée (si équipe)
  - [ ] Post-mortem template préparé

## 🔄 Compliance & Legal

- [ ] **RGPD**
  - [ ] Politique de confidentialité publiée
  - [ ] Consentement cookies configuré
  - [ ] Data retention policy définie
  - [ ] Data export/deletion API implémentée

- [ ] **Logging**
  - [ ] Aucune donnée sensible loggée (passwords, tokens)
  - [ ] Logs anonymisés (IP, email hashés)
  - [ ] Audit trail pour actions critiques

## 🚨 Incident Response

- [ ] **Monitoring alerts**
  - [ ] High CPU/Memory alert
  - [ ] Database connection errors
  - [ ] API error rate > 5%
  - [ ] SSL certificate expiration (30 days)

- [ ] **Contacts**
  - [ ] On-call engineer défini
  - [ ] Escalation path documenté
  - [ ] Status page configuré (Statuspage.io)

## 📈 Post-Launch

- [ ] **Week 1**
  - [ ] Monitoring 24/7 actif
  - [ ] Performance baseline établi
  - [ ] User feedback collecté
  - [ ] Bugs critiques fixés

- [ ] **Month 1**
  - [ ] Cost optimization review
  - [ ] Security audit
  - [ ] Performance optimization
  - [ ] Scaling strategy définie

---

## 🎯 Quick Check Commands

```bash
# Vérifier le pipeline CI
gh run list --workflow=ci.yml --limit 5

# Vérifier les images Docker
gh api /user/packages/container/reach%2Ffrontend/versions

# Vérifier les vulnérabilités
gh api /repos/OWNER/REPO/code-scanning/alerts

# Tester le build localement
./.github/scripts/docker-helper.sh

# Scanner avec Trivy
docker run --rm -v $(pwd):/workspace aquasecurity/trivy:latest image reach-frontend:local
```

---

**✅ Checklist complétée ? Vous êtes prêt pour la production !**

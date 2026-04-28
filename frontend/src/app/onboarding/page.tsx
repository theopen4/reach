'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Shield, Linkedin, Users, Target, CheckCircle, ArrowRight, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { useAuthStore } from '@/store/authStore';

const STEPS = [
  { id: 1, title: 'Connecter LinkedIn', icon: Linkedin },
  { id: 2, title: 'Analyse réseau', icon: Users },
  { id: 3, title: 'Votre profil', icon: Target },
  { id: 4, title: 'Prêt', icon: CheckCircle },
];

const SERVICES = [
  { id: 'audit', label: 'Audit de sécurité', description: 'Évaluation posture sécurité' },
  { id: 'pentest', label: 'Pentest', description: 'Tests d\'intrusion applicatifs/infra' },
  { id: 'conseil', label: 'Conseil DevSecOps', description: 'Shift-left, CI/CD security' },
  { id: 'conformite', label: 'Conformité', description: 'SOC2, ISO 27001, NIS2, DORA' },
  { id: 'formation', label: 'Formation', description: 'Secure coding, sensibilisation' },
  { id: 'cloud', label: 'Cloud Security', description: 'AWS/GCP/Azure security posture' },
];

const TONES = [
  { id: 'expert', label: 'Expert technique', description: 'Langage précis, références concrètes' },
  { id: 'business', label: 'Business', description: 'ROI, risques métier, impact financier' },
  { id: 'direct', label: 'Direct', description: 'Court, percutant, sans fioritures' },
];

export default function OnboardingPage() {
  const router = useRouter();
  const { setUser } = useAuthStore();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [syncProgress, setSyncProgress] = useState(0);
  const [profile, setProfile] = useState({
    services: [] as string[],
    tone: 'expert',
    dailyLimit: 15,
  });

  const toggleService = (id: string) => {
    setProfile((prev) => ({
      ...prev,
      services: prev.services.includes(id)
        ? prev.services.filter((s) => s !== id)
        : [...prev.services, id],
    }));
  };

  const handleLinkedInConnect = async () => {
    setLoading(true);
    await new Promise((r) => setTimeout(r, 1500));
    setLoading(false);
    setStep(2);
    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.floor(Math.random() * 7) + 2;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        setTimeout(() => setStep(3), 600);
      }
      setSyncProgress(progress);
    }, 250);
  };

  const handleComplete = async () => {
    if (profile.services.length === 0) {
      toast.error('Sélectionnez au moins un service');
      return;
    }
    setLoading(true);
    try {
      await api.patch('/auth/onboarding', {
        industry: 'all',
        companySize: '50-500',
        tone: profile.tone,
        services: profile.services,
        dailyLimit: profile.dailyLimit,
      });
      const meRes = await api.get('/auth/me');
      setUser(meRes.data);
      toast.success('Configuration terminée — bienvenue sur Reach');
      router.push('/dashboard');
    } catch {
      toast.error('Une erreur est survenue');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-dark grid-bg flex flex-col items-center justify-center p-4">
      {/* Logo */}
      <div className="flex items-center gap-2 mb-10">
        <div className="w-9 h-9 bg-primary-500 rounded-lg flex items-center justify-center">
          <Shield className="w-5 h-5 text-white" />
        </div>
        <span className="text-xl font-bold text-white">Reach</span>
      </div>

      {/* Step Indicators */}
      <div className="flex items-center gap-3 mb-8">
        {STEPS.map((s, i) => (
          <div key={s.id} className="flex items-center gap-3">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold transition-all ${
                s.id === step
                  ? 'bg-primary-500 text-white'
                  : s.id < step
                  ? 'bg-emerald-500 text-white'
                  : 'bg-slate-700 text-slate-400'
              }`}
            >
              {s.id < step ? <CheckCircle className="w-4 h-4" /> : s.id}
            </div>
            <span
              className={`hidden md:block text-xs font-medium ${
                s.id === step ? 'text-white' : s.id < step ? 'text-emerald-400' : 'text-slate-500'
              }`}
            >
              {s.title}
            </span>
            {i < STEPS.length - 1 && <div className="w-8 h-px bg-slate-700 hidden md:block" />}
          </div>
        ))}
      </div>

      {/* Card */}
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg p-8">

        {/* Step 1: Connect LinkedIn */}
        {step === 1 && (
          <div className="text-center">
            <div className="w-16 h-16 bg-[#0077b5] rounded-xl flex items-center justify-center mx-auto mb-5">
              <Linkedin className="w-9 h-9 text-white" />
            </div>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">Connecter LinkedIn</h2>
            <p className="text-slate-500 text-sm mb-8">
              Reliez votre compte LinkedIn pour démarrer la prospection automatisée auprès de CISO, CTO et décideurs sécurité.
            </p>
            <div className="bg-slate-50 rounded-lg p-4 mb-6 text-left space-y-2">
              {[
                'Envoyer des demandes de connexion personnalisées',
                'Messages automatiques après acceptation',
                'Limites respectées pour éviter les restrictions',
                'Suivi des réponses et relances intelligentes',
              ].map((item) => (
                <div key={item} className="flex items-center gap-2 text-sm text-slate-600">
                  <CheckCircle className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                  {item}
                </div>
              ))}
            </div>
            <button
              onClick={handleLinkedInConnect}
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-[#0077b5] hover:bg-[#006499] text-white font-medium py-3 px-4 rounded transition disabled:opacity-60"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Linkedin className="w-4 h-4" />}
              {loading ? 'Connexion...' : 'Connecter avec LinkedIn'}
            </button>
          </div>
        )}

        {/* Step 2: Network analysis */}
        {step === 2 && (
          <div className="text-center">
            <div className="w-16 h-16 bg-primary-50 rounded-xl flex items-center justify-center mx-auto mb-5">
              <Users className="w-9 h-9 text-primary-500" />
            </div>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">Analyse du réseau</h2>
            <p className="text-slate-500 text-sm mb-8">
              L&apos;IA analyse votre réseau et identifie les profils CISO, CTO et décideurs sécurité à fort potentiel.
            </p>
            <div className="mb-6">
              <div className="flex justify-between text-sm mb-2">
                <span className="text-slate-600">Identification des prospects</span>
                <span className="font-semibold text-primary-500">{syncProgress}%</span>
              </div>
              <div className="w-full bg-slate-200 rounded-full h-2">
                <div
                  className="bg-primary-500 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${syncProgress}%` }}
                />
              </div>
              <p className="text-xs text-slate-400 mt-2">
                {Math.floor(syncProgress * 12.4)} prospects identifiés...
              </p>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'Profils', value: Math.floor(syncProgress * 12.4) },
                { label: 'Score ≥ 80', value: Math.floor(syncProgress * 2.1) },
                { label: 'CISO/CTO', value: Math.floor(syncProgress * 0.8) },
              ].map((stat) => (
                <div key={stat.label} className="bg-slate-50 rounded-lg p-3 text-center">
                  <div className="text-xl font-bold text-slate-900">{stat.value}</div>
                  <div className="text-xs text-slate-500">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Step 3: Profile config */}
        {step === 3 && (
          <div>
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-primary-50 rounded-xl flex items-center justify-center mx-auto mb-4">
                <Target className="w-9 h-9 text-primary-500" />
              </div>
              <h2 className="text-2xl font-bold text-slate-900 mb-1">Votre profil DevSecOps</h2>
              <p className="text-slate-500 text-sm">Configurez vos services pour personnaliser les messages IA</p>
            </div>

            <div className="space-y-5">
              {/* Services */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  Services proposés <span className="text-red-400">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {SERVICES.map((service) => {
                    const selected = profile.services.includes(service.id);
                    return (
                      <button
                        key={service.id}
                        type="button"
                        onClick={() => toggleService(service.id)}
                        className={`p-3 rounded-lg text-left border transition ${
                          selected
                            ? 'border-primary-500 bg-primary-50'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className={`text-xs font-semibold ${selected ? 'text-primary-700' : 'text-slate-700'}`}>
                          {service.label}
                        </div>
                        <div className={`text-[10px] mt-0.5 ${selected ? 'text-primary-500' : 'text-slate-400'}`}>
                          {service.description}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tone */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Ton des messages IA</label>
                <div className="space-y-2">
                  {TONES.map((tone) => (
                    <button
                      key={tone.id}
                      type="button"
                      onClick={() => setProfile({ ...profile, tone: tone.id })}
                      className={`w-full flex items-center justify-between p-3 rounded-lg border text-left transition ${
                        profile.tone === tone.id
                          ? 'border-primary-500 bg-primary-50'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div>
                        <div className={`text-sm font-medium ${profile.tone === tone.id ? 'text-primary-700' : 'text-slate-700'}`}>
                          {tone.label}
                        </div>
                        <div className={`text-xs ${profile.tone === tone.id ? 'text-primary-500' : 'text-slate-400'}`}>
                          {tone.description}
                        </div>
                      </div>
                      {profile.tone === tone.id && (
                        <CheckCircle className="w-4 h-4 text-primary-500 flex-shrink-0" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Daily limit */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Limite journalière de connexions
                  <span className="ml-2 text-xs font-normal text-slate-400">(recommandé : 15 max)</span>
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={5}
                    max={20}
                    step={5}
                    value={profile.dailyLimit}
                    onChange={(e) => setProfile({ ...profile, dailyLimit: Number(e.target.value) })}
                    className="flex-1 accent-primary-500"
                  />
                  <span className="w-10 text-center text-sm font-bold text-primary-600">
                    {profile.dailyLimit}
                  </span>
                </div>
                <p className="text-[11px] text-amber-600 mt-1">
                  ⚠ LinkedIn peut restreindre les comptes dépassant 20 connexions/jour
                </p>
              </div>
            </div>

            <button
              onClick={() => setStep(4)}
              disabled={profile.services.length === 0}
              className="w-full mt-6 flex items-center justify-center gap-2 bg-primary-500 hover:bg-primary-600 text-white font-medium py-3 px-4 rounded transition disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Continuer <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Step 4: Complete */}
        {step === 4 && (
          <div className="text-center">
            <div className="w-20 h-20 bg-emerald-50 rounded-full flex items-center justify-center mx-auto mb-5">
              <CheckCircle className="w-10 h-10 text-emerald-500" />
            </div>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">Tout est prêt</h2>
            <p className="text-slate-500 text-sm mb-6">
              Reach va commencer à prospecter des décideurs sécurité sur LinkedIn en respectant les limites de la plateforme.
            </p>
            <div className="bg-gradient-to-br from-primary-50 to-primary-100 rounded-lg p-4 mb-6 text-left space-y-2">
              {[
                `Services : ${profile.services.map((s) => SERVICES.find((srv) => srv.id === s)?.label).join(', ')}`,
                `Ton : ${TONES.find((t) => t.id === profile.tone)?.label}`,
                `Limite : ${profile.dailyLimit} connexions/jour`,
                '4 agents IA activés (scoring, relances, archivage, analytics)',
                'Délais aléatoires activés pour éviter la détection',
              ].map((item) => (
                <div key={item} className="flex items-start gap-2 text-sm text-primary-700">
                  <CheckCircle className="w-4 h-4 text-primary-500 flex-shrink-0 mt-0.5" />
                  {item}
                </div>
              ))}
            </div>
            <button
              onClick={handleComplete}
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-primary-500 hover:bg-primary-600 text-white font-medium py-3 px-4 rounded transition disabled:opacity-60"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {loading ? 'Configuration...' : 'Accéder au dashboard'}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </div>
        )}
      </div>

      <p className="text-slate-500 text-xs mt-6">
        Étape {step} sur {STEPS.length} — {STEPS[step - 1].title}
      </p>
    </div>
  );
}

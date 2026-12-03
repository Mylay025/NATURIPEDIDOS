import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  auth,
  FIRESTORE_DATABASE_ID,
  firebaseInitError,
  FIREBASE_PROJECT_ID,
  googleProvider,
  isFirebaseConfigured,
} from '../firebase.ts';
import { PRODUCT_BY_ID, PRODUCT_CATEGORIES, ProductItem } from '../data/products.ts';
import { searchCatalog } from '../utils/smartSearch.ts';
import {
  ADMIN_OWNER_EMAIL,
  ADMIN_USERNAME,
  AdminAccessConfigDoc,
  fetchAdminAccessConfig,
  initializeAdminAccessConfig,
  updateAdminPassword,
  verifyAdminPassword,
} from '../utils/adminAuth.ts';
import {
  CatalogOverridesMap,
  formatAdminProductPrice,
  sanitizeOverridesMap,
  saveCatalogOverrides,
} from '../utils/catalogOverrides.ts';
import { formatCurrencyCents } from '../utils/quote.ts';

interface AdminPanelModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeOverrides: CatalogOverridesMap;
  onOverridesSaved: (saved: CatalogOverridesMap) => void;
  firebaseStatusOk: boolean;
}

type AdminGateStage =
  | 'checking'
  | 'needs_google_auth'
  | 'wrong_google_account'
  | 'first_run_setup'
  | 'operator_login'
  | 'unlocked';

function centsToInputValue(cents: number): string {
  return (cents / 100).toFixed(2).replace('.', ',');
}

function parseInputToCents(raw: string): number | null {
  const cleaned = raw.replace(/[^\d.,]/g, '').trim();
  if (!cleaned) return null;

  let normalized = cleaned;
  if (cleaned.includes(',') && cleaned.includes('.')) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (cleaned.includes(',')) {
    normalized = cleaned.replace(',', '.');
  }

  const num = Number(normalized);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.round(num * 100);
}

export function extractFirebaseErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && typeof (err as { code: unknown }).code === 'string') {
    return (err as { code: string }).code;
  }
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const match = msg.match(/\((auth\/[a-z0-9-]+)\)/i) ?? msg.match(/(auth\/[a-z0-9-]+)/i);
  return match ? match[1].toLowerCase() : '';
}

export function mapAuthErrorToPortuguese(
  err: unknown,
  currentHostname: string = typeof window !== 'undefined' ? window.location.hostname : ''
): { message: string } {
  const code = extractFirebaseErrorCode(err);
  const rawMessage = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();

  if (code === 'auth/popup-closed-by-user') {
    return { message: 'A janela de login Google foi fechada antes da conclusão.' };
  }

  if (code === 'auth/popup-blocked') {
    return {
      message: 'O navegador bloqueou a janela do login Google. Libere os pop-ups para este site e tente novamente.',
    };
  }

  if (code === 'auth/unauthorized-domain') {
    const hostLabel = currentHostname || 'este domínio';
    return {
      message: `Domínio não autorizado no Firebase Authentication (${hostLabel}). Adicione este domínio em Firebase Console > Authentication > Settings > Authorized domains.`,
    };
  }

  if (code === 'auth/network-request-failed' || rawMessage.includes('network') || rawMessage.includes('offline')) {
    return {
      message: 'Falha de conexão com os servidores do Firebase. Verifique sua internet e tente novamente.',
    };
  }

  if (
    code === 'auth/invalid-api-key' ||
    code === 'auth/app-not-authorized' ||
    code === 'auth/configuration-not-found' ||
    rawMessage.includes('api-key-not-valid') ||
    rawMessage.includes('referer')
  ) {
    return {
      message:
        'Configuração do Firebase ausente ou chave bloqueada para este domínio publicado. Verifique as configurações no projeto Firebase/Vercel.',
    };
  }

  if (code === 'auth/user-disabled') {
    return { message: 'Esta conta administrativa foi desativada no Firebase Authentication.' };
  }

  return {
    message: 'Não foi possível concluir a autenticação com o Google neste momento. Tente novamente.',
  };
}

function formatFirestoreFriendlyError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('Free daily read units per project')) {
    return `Limite diário gratuito de leituras do Firestore atingido. O catálogo padrão continua funcionando normalmente. Acompanhe em: https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/firestore/databases/${FIRESTORE_DATABASE_ID}/data?openUpgradeDialog=true`;
  }
  if (msg.toLowerCase().includes('quota exceeded')) {
    return 'Cota gratuita diária do Firestore excedida. A cota é redefinida no dia seguinte; enquanto isso o catálogo original segue ativo.';
  }
  if (
    msg.toLowerCase().includes('missing or insufficient permissions') ||
    msg.toLowerCase().includes('permission-denied')
  ) {
    return 'Permissão negada pelo Firestore. Confirme o login com a conta Google autorizada.';
  }
  if (msg.toLowerCase().includes('configuração do firebase ausente')) {
    return msg;
  }
  return 'Não foi possível comunicar com o Firebase neste momento. Tente novamente em instantes.';
}

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  isOpen,
  onClose,
  activeOverrides,
  onOverridesSaved,
  firebaseStatusOk,
}) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(() => auth?.currentUser ?? null);
  const [adminConfig, setAdminConfig] = useState<AdminAccessConfigDoc | null>(null);
  const [stage, setStage] = useState<AdminGateStage>('checking');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Operator login & setup fields
  const [loginUsername, setLoginUsername] = useState(ADMIN_USERNAME);
  const [loginPassword, setLoginPassword] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);

  // Catalog editing state
  const [draftOverrides, setDraftOverrides] = useState<CatalogOverridesMap>({});
  const [priceInputs, setPriceInputs] = useState<Record<string, string>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [onlyModified, setOnlyModified] = useState(false);
  const [savingCatalog, setSavingCatalog] = useState(false);
  const [catalogMessage, setCatalogMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [showChangePasswordBox, setShowChangePasswordBox] = useState(false);

  useEffect(() => {
    if (!auth) return;
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    setAuthError(null);

    const evaluateAccess = async () => {
      if (!isFirebaseConfigured || !auth) {
        setStage('needs_google_auth');
        setAuthError(
          firebaseInitError ??
            'Configuração do Firebase ausente. Verifique as variáveis de ambiente.'
        );
        return;
      }

      if (!firebaseUser) {
        setStage('needs_google_auth');
        setAdminConfig(null);
        return;
      }

      const emailMatch =
        firebaseUser.emailVerified &&
        firebaseUser.email?.toLowerCase() === ADMIN_OWNER_EMAIL.toLowerCase();

      if (!emailMatch) {
        setStage('wrong_google_account');
        setAdminConfig(null);
        return;
      }

      if (stage === 'unlocked' && adminConfig) return;

      setStage('checking');
      try {
        const cfg = await fetchAdminAccessConfig();
        if (cancelled) return;
        setAdminConfig(cfg);
        setStage(cfg ? 'operator_login' : 'first_run_setup');
      } catch (err) {
        if (cancelled) return;
        setAuthError(formatFirestoreFriendlyError(err));
        setStage('needs_google_auth');
      }
    };

    void evaluateAccess();
    return () => {
      cancelled = true;
    };
  }, [isOpen, firebaseUser]);

  // Sync draft overrides from activeOverrides whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    const sanitized = sanitizeOverridesMap(activeOverrides, PRODUCT_BY_ID);
    setDraftOverrides(sanitized);

    const nextInputs: Record<string, string> = {};
    for (const [id, item] of PRODUCT_BY_ID.entries()) {
      const effectiveCents = sanitized[id]?.priceCents ?? item.priceCents;
      nextInputs[id] = centsToInputValue(effectiveCents);
    }
    setPriceInputs(nextInputs);
    setCatalogMessage(null);
  }, [isOpen, activeOverrides]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    if (!isFirebaseConfigured || !auth) {
      setAuthError(
        firebaseInitError ??
          'Configuração do Firebase ausente. Verifique as variáveis de ambiente.'
      );
      return;
    }

    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(mapAuthErrorToPortuguese(err).message);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSwitchGoogleAccount = async () => {
    if (!auth) return;
    setAuthError(null);
    setAuthBusy(true);
    try {
      await signOut(auth);
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(mapAuthErrorToPortuguese(err).message);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleFirstRunSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (setupPassword.trim().length < 6) {
      setAuthError('A senha administrativa deve ter pelo menos 6 caracteres.');
      return;
    }
    if (setupPassword !== setupConfirm) {
      setAuthError('As senhas digitadas não conferem.');
      return;
    }

    setAuthBusy(true);
    try {
      const created = await initializeAdminAccessConfig(setupPassword, false);
      setAdminConfig(created);
      setSetupPassword('');
      setSetupConfirm('');
      setStage('unlocked');
    } catch (err) {
      setAuthError(formatFirestoreFriendlyError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSkipPasswordSetup = () => {
    setAuthError(null);
    setSetupPassword('');
    setSetupConfirm('');
    setStage('unlocked');
  };

  const handleOperatorLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (!adminConfig) return;
    if (loginUsername.trim().toLowerCase() !== ADMIN_USERNAME.toLowerCase()) {
      setAuthError('Usuário administrativo incorreto.');
      return;
    }

    setAuthBusy(true);
    try {
      const valid = await verifyAdminPassword(loginPassword, adminConfig);
      if (!valid) {
        setAuthError('Senha incorreta.');
        return;
      }
      setLoginPassword('');
      setStage('unlocked');
    } catch {
      setAuthError('Erro ao verificar a senha.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePasswordChangeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setCatalogMessage(null);

    if (newPassword.trim().length < 6) {
      setAuthError('A nova senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (newPassword !== newPasswordConfirm) {
      setAuthError('A confirmação da nova senha não confere.');
      return;
    }

    setAuthBusy(true);
    try {
      const updated = adminConfig
        ? await updateAdminPassword(newPassword)
        : await initializeAdminAccessConfig(newPassword, false);
      setAdminConfig(updated);
      setNewPassword('');
      setNewPasswordConfirm('');
      setShowChangePasswordBox(false);
      setCatalogMessage({
        type: 'success',
        text: 'Senha do usuário Naturi salva com sucesso.',
      });
    } catch (err) {
      setAuthError(formatFirestoreFriendlyError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLockAndSignOut = async () => {
    setLoginPassword('');
    setNewPassword('');
    setNewPasswordConfirm('');
    setShowChangePasswordBox(false);
    setStage('needs_google_auth');
    if (auth) {
      try {
        await signOut(auth);
      } catch {
        // ignore
      }
    }
    onClose();
  };

  // Search over ALL original categories (regardless of active/inactive status)
  const adminCategories = useMemo(() => {
    const res = searchCatalog(searchQuery, selectedCategory, PRODUCT_CATEGORIES);
    if (!onlyModified) return res.categories;
    return res.categories
      .map((cat) => ({
        ...cat,
        items: cat.items.filter((item) => Boolean(draftOverrides[item.id])),
      }))
      .filter((cat) => cat.items.length > 0);
  }, [searchQuery, selectedCategory, onlyModified, draftOverrides]);

  const modifiedCount = useMemo(() => Object.keys(draftOverrides).length, [draftOverrides]);

  const hasUnsavedChanges = useMemo(() => {
    const cleanDraft = sanitizeOverridesMap(draftOverrides, PRODUCT_BY_ID);
    const cleanActive = sanitizeOverridesMap(activeOverrides, PRODUCT_BY_ID);
    const draftKeys = Object.keys(cleanDraft);
    const activeKeys = Object.keys(cleanActive);
    if (draftKeys.length !== activeKeys.length) return true;
    return draftKeys.some((id) => {
      const a = cleanDraft[id];
      const b = cleanActive[id];
      return a?.priceCents !== b?.priceCents || a?.active !== b?.active;
    });
  }, [draftOverrides, activeOverrides]);

  const handlePriceInputChange = (item: ProductItem, value: string) => {
    setCatalogMessage(null);
    setPriceInputs((prev) => ({ ...prev, [item.id]: value }));

    const parsedCents = parseInputToCents(value);
    if (parsedCents === null) return;

    setDraftOverrides((prev) => {
      const existing = prev[item.id] ?? {};
      const nextEntry = { ...existing };

      if (parsedCents === item.priceCents) {
        delete nextEntry.priceCents;
      } else {
        nextEntry.priceCents = parsedCents;
      }

      const next = { ...prev };
      if (nextEntry.priceCents === undefined && nextEntry.active !== false) {
        delete next[item.id];
      } else {
        next[item.id] = nextEntry;
      }
      return next;
    });
  };

  const handlePriceInputBlur = (item: ProductItem) => {
    const currentInput = priceInputs[item.id] ?? '';
    const parsed = parseInputToCents(currentInput);
    const fallbackCents = draftOverrides[item.id]?.priceCents ?? item.priceCents;
    setPriceInputs((prev) => ({
      ...prev,
      [item.id]: centsToInputValue(parsed ?? fallbackCents),
    }));
  };

  const handleToggleItemActive = (item: ProductItem) => {
    setCatalogMessage(null);
    setDraftOverrides((prev) => {
      const existing = prev[item.id] ?? {};
      const currentlyActive = existing.active !== false;
      const nextEntry = { ...existing };

      if (currentlyActive) {
        nextEntry.active = false;
      } else {
        delete nextEntry.active;
      }

      const next = { ...prev };
      if (nextEntry.priceCents === undefined && nextEntry.active !== false) {
        delete next[item.id];
      } else {
        next[item.id] = nextEntry;
      }
      return next;
    });
  };

  const handleRestoreItem = (item: ProductItem) => {
    setCatalogMessage(null);
    setDraftOverrides((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
    setPriceInputs((prev) => ({
      ...prev,
      [item.id]: centsToInputValue(item.priceCents),
    }));
  };

  const handleSaveChanges = async () => {
    setCatalogMessage(null);

    for (const item of PRODUCT_BY_ID.values()) {
      const raw = priceInputs[item.id];
      if (raw !== undefined && parseInputToCents(raw) === null) {
        setCatalogMessage({
          type: 'error',
          text: `Preço inválido para "${item.name}". Informe um valor maior que zero.`,
        });
        return;
      }
    }

    setSavingCatalog(true);
    try {
      const saved = await saveCatalogOverrides(draftOverrides);
      setDraftOverrides(saved);
      onOverridesSaved(saved);
      setCatalogMessage({
        type: 'success',
        text:
          Object.keys(saved).length === 0
            ? 'Catálogo restaurado aos preços e status originais no Firebase.'
            : `Alterações salvas no Firebase (${Object.keys(saved).length} ${
                Object.keys(saved).length === 1 ? 'produto modificado' : 'produtos modificados'
              }).`,
      });
    } catch (err) {
      setCatalogMessage({
        type: 'error',
        text: formatFirestoreFriendlyError(err),
      });
    } finally {
      setSavingCatalog(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-panel-title"
    >
      <div className="w-full max-w-4xl max-h-[92vh] bg-[#F5F7F5] rounded-2xl border border-[#CBDAD1] shadow-2xl flex flex-col overflow-hidden">
        {/* Top Modal Header */}
        <div className="bg-[#003D27] text-white px-4 sm:px-6 py-4 flex items-center justify-between gap-3 border-b-2 border-[#F28C28]">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck className="w-5 h-5 text-[#F28C28] shrink-0" />
            <div className="min-w-0">
              <h2 id="admin-panel-title" className="text-base sm:text-lg font-heading font-bold truncate">
                Painel Administrativo — Catálogo NATURI
              </h2>
              <p className="text-[11px] sm:text-xs text-[#D7EDE0] truncate">
                Ajuste apenas preços e disponibilidade. O catálogo original permanece intacto no código.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {stage === 'unlocked' && (
              <button
                type="button"
                onClick={handleLockAndSignOut}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-white transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sair</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar painel administrativo"
              className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {!isFirebaseConfigured && (
            <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-900 text-xs sm:text-sm">
              {firebaseInitError ??
                'Configuração do Firebase ausente. O catálogo segue funcionando normalmente no modo offline.'}
            </div>
          )}

          {isFirebaseConfigured && !firebaseStatusOk && (
            <div className="mb-4 px-4 py-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs sm:text-sm">
              O catálogo público está operando no modo de contingência local. Para salvar alterações administrativas, é necessário estar online e autenticado.
            </div>
          )}

          {stage === 'checking' && (
            <div className="py-12 text-center text-sm font-medium text-[#355346]">
              Verificando sessão administrativa...
            </div>
          )}

          {stage === 'needs_google_auth' && (
            <div className="max-w-md mx-auto bg-white border border-[#D4E2D9] rounded-2xl p-6 shadow-xs space-y-4 text-center">
              <div className="w-12 h-12 rounded-full bg-[#E6F7ED] text-[#079447] flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-heading font-bold text-[#003D27]">
                Acesso Restrito ao Administrador
              </h3>
              <p className="text-sm text-[#355346]">
                Entre com a conta Google autorizada da loja para liberar imediatamente as alterações de preços e disponibilidade.
              </p>

              {authError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 text-left leading-relaxed">
                  {authError}
                </div>
              )}

              <button
                type="button"
                disabled={authBusy || !isFirebaseConfigured}
                onClick={handleGoogleSignIn}
                className="w-full py-3 px-4 rounded-xl bg-[#079447] hover:bg-[#20B65B] disabled:opacity-60 text-white text-sm font-bold transition-colors"
              >
                {authBusy ? 'Conectando...' : 'Entrar com Google Administrador'}
              </button>
            </div>
          )}

          {stage === 'wrong_google_account' && (
            <div className="max-w-md mx-auto bg-white border border-red-200 rounded-2xl p-6 shadow-xs space-y-4 text-center">
              <h3 className="text-lg font-heading font-bold text-red-800">
                Conta Google não autorizada
              </h3>
              <p className="text-sm text-[#355346]">
                A conta conectada (<strong className="text-[#0F291E]">{firebaseUser?.email}</strong>) não tem permissão para editar o catálogo. Entre com a conta principal autorizada.
              </p>
              <button
                type="button"
                disabled={authBusy}
                onClick={handleSwitchGoogleAccount}
                className="w-full py-3 px-4 rounded-xl bg-[#003D27] hover:bg-[#079447] disabled:opacity-60 text-white text-sm font-bold transition-colors"
              >
                {authBusy ? 'Aguarde...' : 'Trocar conta Google'}
              </button>
            </div>
          )}

          {stage === 'first_run_setup' && (
            <form
              onSubmit={handleFirstRunSetup}
              className="max-w-md mx-auto bg-white border border-[#D4E2D9] rounded-2xl p-6 shadow-xs space-y-4"
            >
              <div className="flex items-center gap-2.5 text-[#003D27]">
                <KeyRound className="w-5 h-5 text-[#F28C28]" />
                <h3 className="text-lg font-heading font-bold">
                  Primeiro Acesso — Senha Opcional do Operador
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-[#355346]">
                Sua conta Google autorizada já foi validada. Se quiser uma senha adicional para o usuário <strong>Naturi</strong> neste painel, cadastre-a abaixo — ou entre direto agora.
              </p>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#284739] mb-1">
                  Usuário
                </label>
                <input
                  type="text"
                  value={ADMIN_USERNAME}
                  readOnly
                  className="w-full px-3.5 py-2.5 bg-[#EBF4EE] border border-[#CBDAD1] rounded-xl text-sm font-bold text-[#003D27] cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#284739] mb-1">
                  Nova senha (mínimo 6 caracteres)
                </label>
                <div className="relative">
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    value={setupPassword}
                    onChange={(e) => setSetupPassword(e.target.value)}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    className="w-full pl-3.5 pr-10 py-2.5 bg-[#F5F7F5] border border-[#CBDAD1] focus:border-[#079447] focus:bg-white rounded-xl text-sm outline-none"
                    placeholder="Crie sua senha para o operador Naturi"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasswords((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#4A685A]"
                    aria-label="Alternar visibilidade da senha"
                  >
                    {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#284739] mb-1">
                  Confirmar senha
                </label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={setupConfirm}
                  onChange={(e) => setSetupConfirm(e.target.value)}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  className="w-full px-3.5 py-2.5 bg-[#F5F7F5] border border-[#CBDAD1] focus:border-[#079447] focus:bg-white rounded-xl text-sm outline-none"
                  placeholder="Repita a senha"
                />
              </div>

              {authError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                  {authError}
                </div>
              )}

              <div className="space-y-2">
                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full py-3 px-4 rounded-xl bg-[#079447] hover:bg-[#20B65B] disabled:opacity-60 text-white text-sm font-bold transition-colors"
                >
                  {authBusy ? 'Salvando...' : 'Salvar senha e entrar'}
                </button>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleSkipPasswordSetup}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#F5F7F5] hover:bg-[#E4EFE8] border border-[#CBDAD1] text-[#003D27] text-xs font-bold transition-colors"
                >
                  Entrar direto apenas com Google (sem senha adicional)
                </button>
              </div>
            </form>
          )}

          {stage === 'operator_login' && (
            <form
              onSubmit={handleOperatorLogin}
              className="max-w-md mx-auto bg-white border border-[#D4E2D9] rounded-2xl p-6 shadow-xs space-y-4"
            >
              <div className="flex items-center gap-2.5 text-[#003D27]">
                <Lock className="w-5 h-5 text-[#079447]" />
                <h3 className="text-lg font-heading font-bold">
                  Confirmar Operador
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-[#355346]">
                Conta Google verificada ({firebaseUser?.email}). Confirme o usuário <strong>Naturi</strong> e a senha cadastrada para abrir a edição do catálogo.
              </p>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#284739] mb-1">
                  Usuário
                </label>
                <input
                  type="text"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  required
                  autoComplete="username"
                  className="w-full px-3.5 py-2.5 bg-[#F5F7F5] border border-[#CBDAD1] focus:border-[#079447] focus:bg-white rounded-xl text-sm outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#284739] mb-1">
                  Senha
                </label>
                <div className="relative">
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    className="w-full pl-3.5 pr-10 py-2.5 bg-[#F5F7F5] border border-[#CBDAD1] focus:border-[#079447] focus:bg-white rounded-xl text-sm outline-none"
                    placeholder="Digite a senha cadastrada"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasswords((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#4A685A]"
                    aria-label="Alternar visibilidade da senha"
                  >
                    {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {authError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-3 px-4 rounded-xl bg-[#079447] hover:bg-[#20B65B] disabled:opacity-60 text-white text-sm font-bold transition-colors"
              >
                {authBusy ? 'Verificando...' : 'Entrar no painel'}
              </button>
            </form>
          )}

          {stage === 'unlocked' && (
            <div className="space-y-4">
              {/* Toolbar */}
              <div className="bg-white border border-[#D4E2D9] rounded-2xl p-3.5 sm:p-4 shadow-xs space-y-3">
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4A685A]" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Pesquisar qualquer produto do catálogo original..."
                      className="w-full pl-10 pr-8 py-2.5 bg-[#F5F7F5] border border-[#CBDAD1] focus:border-[#079447] focus:bg-white rounded-xl text-sm text-[#0F291E] outline-none"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#003D27] hover:text-[#079447]"
                      >
                        Limpar
                      </button>
                    )}
                  </div>

                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    aria-label="Filtrar por categoria"
                    className="px-3 py-2.5 bg-[#F5F7F5] border border-[#CBDAD1] focus:border-[#079447] rounded-xl text-sm font-semibold text-[#003D27] outline-none"
                  >
                    <option value="all">Todas as categorias</option>
                    {PRODUCT_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.badge} ({cat.items.length})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setOnlyModified((v) => !v)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                        onlyModified
                          ? 'bg-[#003D27] text-white border-[#003D27]'
                          : 'bg-[#F5F7F5] text-[#284739] border-[#CBDAD1] hover:bg-[#E4EFE8]'
                      }`}
                    >
                      Modificados / Inativos ({modifiedCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowChangePasswordBox((v) => !v);
                        setAuthError(null);
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#F5F7F5] text-[#284739] border border-[#CBDAD1] hover:bg-[#E4EFE8] inline-flex items-center gap-1.5"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      {adminConfig ? 'Alterar senha Naturi' : 'Definir senha Naturi'}
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={savingCatalog}
                    onClick={handleSaveChanges}
                    className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-white transition-colors shadow-xs ${
                      hasUnsavedChanges
                        ? 'bg-[#F28C28] hover:bg-[#d97717]'
                        : 'bg-[#079447] hover:bg-[#20B65B]'
                    } disabled:opacity-60`}
                  >
                    <Save className="w-4 h-4" />
                    {savingCatalog
                      ? 'Salvando...'
                      : hasUnsavedChanges
                      ? 'Salvar Modificações*'
                      : 'Salvar Modificações'}
                  </button>
                </div>

                {showChangePasswordBox && (
                  <form
                    onSubmit={handlePasswordChangeSubmit}
                    className="mt-3 pt-3 border-t border-[#E6EDE8] grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end"
                  >
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-[#284739] mb-1">
                        Nova senha
                      </label>
                      <input
                        type={showPasswords ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        minLength={6}
                        required
                        className="w-full px-3 py-2 bg-[#F5F7F5] border border-[#CBDAD1] rounded-lg text-xs outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-[#284739] mb-1">
                        Confirmar senha
                      </label>
                      <input
                        type={showPasswords ? 'text' : 'password'}
                        value={newPasswordConfirm}
                        onChange={(e) => setNewPasswordConfirm(e.target.value)}
                        minLength={6}
                        required
                        className="w-full px-3 py-2 bg-[#F5F7F5] border border-[#CBDAD1] rounded-lg text-xs outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={authBusy}
                      className="px-4 py-2 rounded-lg bg-[#003D27] hover:bg-[#079447] text-white text-xs font-bold"
                    >
                      {authBusy ? 'Salvando...' : 'Confirmar senha'}
                    </button>
                    {authError && (
                      <p className="sm:col-span-3 text-xs text-red-700 font-medium">{authError}</p>
                    )}
                  </form>
                )}

                {catalogMessage && (
                  <div
                    className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium flex items-start gap-2 ${
                      catalogMessage.type === 'success'
                        ? 'bg-[#E6F7ED] border border-[#079447]/35 text-[#003D27]'
                        : 'bg-red-50 border border-red-200 text-red-800'
                    }`}
                  >
                    {catalogMessage.type === 'success' && (
                      <CheckCircle2 className="w-4 h-4 text-[#079447] shrink-0 mt-0.5" />
                    )}
                    <span className="break-words">{catalogMessage.text}</span>
                  </div>
                )}
              </div>

              {/* Product List */}
              {adminCategories.length === 0 ? (
                <div className="bg-white border border-[#D4E2D9] rounded-2xl p-8 text-center text-sm text-[#355346]">
                  Nenhum produto encontrado com os filtros atuais.
                </div>
              ) : (
                <div className="space-y-4">
                  {adminCategories.map((cat) => (
                    <div
                      key={cat.id}
                      className="bg-white border border-[#D4E2D9] rounded-2xl overflow-hidden shadow-xs"
                    >
                      <div className="bg-[#003D27] text-white px-4 py-2.5 flex items-center justify-between text-xs font-bold uppercase tracking-wider">
                        <span>{cat.title}</span>
                        <span className="text-[#D7EDE0]">{cat.items.length} itens</span>
                      </div>

                      <div className="divide-y divide-[#E6EDE8]">
                        {cat.items.map((item) => {
                          const ov = draftOverrides[item.id];
                          const isActive = ov?.active !== false;
                          const effectiveCents = ov?.priceCents ?? item.priceCents;
                          const isModified = Boolean(ov);
                          const isWeight = item.saleType === 'peso' && Boolean(item.incrementGrams);
                          const selectionPreviewCents = isWeight
                            ? Math.round((effectiveCents * (item.incrementGrams ?? 500)) / 1000)
                            : effectiveCents;

                          return (
                            <div
                              key={item.id}
                              className={`px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                                !isActive
                                  ? 'bg-red-50/45'
                                  : isModified
                                  ? 'bg-[#FFF9F2]'
                                  : 'bg-white'
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`text-sm font-bold ${
                                      isActive ? 'text-[#0F291E]' : 'text-[#5C786B] line-through'
                                    }`}
                                  >
                                    {item.name}
                                  </span>
                                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#F5F7F5] text-[#355346] border border-[#DCE5DF]">
                                    {item.unit}
                                  </span>
                                  {!isActive && (
                                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-red-100 text-red-800">
                                      Inativo no catálogo
                                    </span>
                                  )}
                                  {ov?.priceCents !== undefined && (
                                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#E6F7ED] text-[#079447]">
                                      Preço ajustado
                                    </span>
                                  )}
                                </div>
                                <div className="mt-1 text-xs text-[#4A685A] flex flex-wrap gap-x-3 gap-y-0.5 tabular-nums">
                                  <span>
                                    Atual:{' '}
                                    <strong className="text-[#079447]">
                                      {formatAdminProductPrice(item, effectiveCents)}
                                    </strong>
                                  </span>
                                  {isWeight && (
                                    <span>
                                      ({item.unit}: {formatCurrencyCents(selectionPreviewCents)})
                                    </span>
                                  )}
                                  {ov?.priceCents !== undefined && (
                                    <span>Original no código: {item.price}</span>
                                  )}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <div className="flex items-center gap-1.5">
                                  <label
                                    htmlFor={`price-${item.id}`}
                                    className="text-xs font-bold text-[#355346]"
                                  >
                                    R$
                                  </label>
                                  <input
                                    id={`price-${item.id}`}
                                    type="text"
                                    inputMode="decimal"
                                    value={priceInputs[item.id] ?? centsToInputValue(effectiveCents)}
                                    onChange={(e) => handlePriceInputChange(item, e.target.value)}
                                    onBlur={() => handlePriceInputBlur(item)}
                                    aria-label={`Preço de ${item.name}`}
                                    className="w-24 px-2.5 py-1.5 bg-[#F5F7F5] border border-[#CBDAD1] focus:border-[#079447] focus:bg-white rounded-lg text-sm font-bold text-[#003D27] text-right tabular-nums outline-none"
                                  />
                                </div>

                                <button
                                  type="button"
                                  onClick={() => handleToggleItemActive(item)}
                                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                                    isActive
                                      ? 'bg-[#E6F7ED] text-[#003D27] hover:bg-[#D4EEDF] border border-[#079447]/30'
                                      : 'bg-red-600 text-white hover:bg-red-700'
                                  }`}
                                >
                                  {isActive ? 'Ativo' : 'Inativo'}
                                </button>

                                {isModified && (
                                  <button
                                    type="button"
                                    onClick={() => handleRestoreItem(item)}
                                    title="Restaurar preço e status originais"
                                    className="p-1.5 rounded-lg text-[#4A685A] hover:text-[#003D27] hover:bg-[#E4EFE8] transition-colors"
                                    aria-label={`Restaurar padrão de ${item.name}`}
                                  >
                                    <RotateCcw className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

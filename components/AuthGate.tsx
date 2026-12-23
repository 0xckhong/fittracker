import React, { useState } from 'react';
import { Mail, Lock, Loader2, Check, X, Database, ArrowRight, KeyRound } from 'lucide-react';
import { useAuth } from './AuthContext';

interface AuthGateProps {
  isModal?: boolean;
  onClose?: () => void;
  deepLinkDate?: string | null;
}

export const AuthGate: React.FC<AuthGateProps> = ({ isModal = false, onClose, deepLinkDate }) => {
  const {
    isConfigured,
    configSource,
    supabaseUrl,
    signInWithPassword,
    signUpWithPassword,
    signInWithMagicLink,
    saveSupabaseCredentials,
    clearSupabaseCredentials,
    enableOfflineBypass,
  } = useAuth();

  const [mode, setMode] = useState<'magic' | 'password'>('magic');
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const [showConnForm, setShowConnForm] = useState(!isConfigured);
  const [urlInput, setUrlInput] = useState(supabaseUrl);
  const [keyInput, setKeyInput] = useState('');

  const hostLabel = (() => {
    if (!supabaseUrl) return '';
    try {
      return new URL(supabaseUrl).hostname;
    } catch {
      return supabaseUrl;
    }
  })();

  const handleSaveConnection = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    const err = saveSupabaseCredentials(urlInput, keyInput);
    if (err) {
      setErrorMsg(err);
      return;
    }
    setShowConnForm(false);
    setKeyInput('');
    setInfoMsg('已儲存 Supabase 連線設定，而家可以登入。');
  };

  const handleSubmitAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!isConfigured) {
      setErrorMsg('請先設定 SUPABASE_URL 同 SUPABASE_ANON_KEY。');
      setShowConnForm(true);
      return;
    }
    if (!email.trim()) {
      setErrorMsg('請輸入電郵地址。');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'magic') {
        const res = await signInWithMagicLink(email);
        if (res.error) {
          setErrorMsg(res.error);
        } else {
          setInfoMsg('登入連結（Magic Link）已寄出，請檢查你的電郵收件匣並點擊連結。');
        }
      } else {
        if (password.length < 6) {
          setErrorMsg('密碼至少需要 6 個字元。');
          setSubmitting(false);
          return;
        }
        if (isSignUp) {
          const res = await signUpWithPassword(email, password);
          if (res.error) {
            setErrorMsg(res.error);
          } else if (res.needsConfirmation) {
            setInfoMsg('帳號已建立！請到電郵點擊確認連結後登入。');
          }
        } else {
          const res = await signInWithPassword(email, password);
          if (res.error) {
            setErrorMsg(res.error);
          }
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const card = (
    <div className="w-full max-w-sm bg-[#FAF9F6] border border-[#171717] rounded-md p-5 space-y-4 text-[#171717]">
      {/* Header */}
      <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#171717]">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#78716C]">
              FITTRACKER · AUTH
            </span>
            {deepLinkDate && (
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#ECEBE4] border border-[#CFCBC0] text-[#171717]">
                {deepLinkDate}
              </span>
            )}
          </div>
          <h1 className="text-base font-bold tracking-tight mt-0.5">
            雲端帳號登入
          </h1>
          <p className="text-xs text-[#57534E] mt-0.5">
            同步你的飲食記錄與每日熱量、蛋白質目標
          </p>
        </div>
        {isModal && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#57534E] hover:text-[#171717]"
            aria-label="關閉"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Supabase Connection Status / Fallback Setup */}
      <div className="bg-[#ECEBE4] border border-[#CFCBC0] rounded px-3 py-2 text-xs space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Database className="w-3.5 h-3.5 text-[#57534E] shrink-0" />
            <span className="font-mono text-[11px] text-[#57534E] truncate">
              {isConfigured ? hostLabel : '尚未連接 Supabase 專案'}
            </span>
          </div>
          {configSource !== 'env' && (
            <button
              type="button"
              onClick={() => setShowConnForm((v) => !v)}
              className="font-mono text-[11px] underline text-[#171717] shrink-0"
            >
              {showConnForm ? '收起' : isConfigured ? '更改' : '填寫連線'}
            </button>
          )}
        </div>

        {showConnForm && configSource !== 'env' && (
          <form onSubmit={handleSaveConnection} className="space-y-2 pt-1.5 border-t border-[#CFCBC0]">
            <p className="text-[11px] text-[#57534E] leading-relaxed">
              支援環境變數 <code className="font-mono">SUPABASE_URL</code> /{' '}
              <code className="font-mono">SUPABASE_ANON_KEY</code>，亦可在此貼入本機連線（僅存於此裝置）：
            </p>
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://xxxx.supabase.co"
              className="w-full px-2.5 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] rounded text-xs font-mono focus:outline-none focus:border-[#171717]"
              required
            />
            <input
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="SUPABASE_ANON_KEY (publishable / anon)"
              className="w-full px-2.5 py-1.5 bg-[#FAF9F6] border border-[#CFCBC0] rounded text-xs font-mono focus:outline-none focus:border-[#171717]"
              required
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="flex-1 py-1.5 rounded bg-[#171717] text-[#F5F5F1] text-xs font-medium"
              >
                儲存專案連線
              </button>
              {isConfigured && (
                <button
                  type="button"
                  onClick={() => {
                    clearSupabaseCredentials();
                    setUrlInput('');
                    setKeyInput('');
                  }}
                  className="px-2.5 py-1.5 rounded border border-[#CFCBC0] bg-[#FAF9F6] text-xs text-[#9F2F2D]"
                >
                  清除
                </button>
              )}
            </div>
          </form>
        )}
      </div>

      {/* Mode Switcher: Magic Link vs Email/Password */}
      <div className="grid grid-cols-2 border border-[#CFCBC0] rounded p-0.5 bg-[#F5F5F1] text-xs">
        <button
          type="button"
          onClick={() => {
            setMode('magic');
            setErrorMsg(null);
            setInfoMsg(null);
          }}
          className={`py-1.5 rounded-sm font-medium transition-colors flex items-center justify-center gap-1.5 ${
            mode === 'magic' ? 'bg-[#171717] text-[#F5F5F1]' : 'text-[#57534E]'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>Magic Link</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('password');
            setErrorMsg(null);
            setInfoMsg(null);
          }}
          className={`py-1.5 rounded-sm font-medium transition-colors flex items-center justify-center gap-1.5 ${
            mode === 'password' ? 'bg-[#171717] text-[#F5F5F1]' : 'text-[#57534E]'
          }`}
        >
          <Lock className="w-3.5 h-3.5" />
          <span>Email 密碼</span>
        </button>
      </div>

      {/* Auth Form */}
      <form onSubmit={handleSubmitAuth} className="space-y-3">
        <div className="space-y-1">
          <label className="block text-[11px] font-medium text-[#57534E]">電郵地址</label>
          <div className="relative">
            <Mail className="w-3.5 h-3.5 text-[#78716C] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              required
              className="w-full pl-8 pr-3 py-2 bg-[#F5F5F1] border border-[#CFCBC0] rounded text-xs focus:outline-none focus:border-[#171717]"
            />
          </div>
        </div>

        {mode === 'password' && (
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="block text-[11px] font-medium text-[#57534E]">密碼</label>
              <button
                type="button"
                onClick={() => {
                  setIsSignUp((v) => !v);
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className="text-[11px] text-[#57534E] underline hover:text-[#171717]"
              >
                {isSignUp ? '已有帳號？返回登入' : '未有帳號？註冊'}
              </button>
            </div>
            <div className="relative">
              <Lock className="w-3.5 h-3.5 text-[#78716C] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="至少 6 位密碼"
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
                required
                className="w-full pl-8 pr-3 py-2 bg-[#F5F5F1] border border-[#CFCBC0] rounded text-xs focus:outline-none focus:border-[#171717]"
              />
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="px-2.5 py-2 rounded bg-[#FDEBEC] border border-[#E6B8B7] text-[#9F2F2D] text-xs leading-relaxed">
            {errorMsg}
          </div>
        )}

        {infoMsg && (
          <div className="px-2.5 py-2 rounded bg-[#EDF3EC] border border-[#B8D4BC] text-[#2E5A36] text-xs leading-relaxed flex items-start gap-1.5">
            <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{infoMsg}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || !isConfigured}
          className="w-full py-2.5 rounded bg-[#171717] text-[#F5F5F1] text-xs font-semibold hover:bg-[#2E2E2B] disabled:opacity-50 flex items-center justify-center gap-1.5 transition-all active:scale-[0.99]"
        >
          {submitting ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>處理中...</span>
            </>
          ) : mode === 'magic' ? (
            <>
              <span>寄送 Magic Link 登入連結</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </>
          ) : (
            <>
              <span>{isSignUp ? '建立帳號' : '登入 FitTracker'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </>
          )}
        </button>
      </form>

      {/* Footer / Offline Escape Hatch */}
      <div className="pt-2 border-t border-[#DCDAD2] flex items-center justify-between gap-2 text-[11px] text-[#78716C]">
        <span>本機舊資料會安全保留</span>
        {!isModal ? (
          <button
            type="button"
            onClick={enableOfflineBypass}
            className="text-[#57534E] underline hover:text-[#171717]"
          >
            暫用離線本機模式
          </button>
        ) : (
          onClose && (
            <button
              type="button"
              onClick={onClose}
              className="text-[#57534E] underline hover:text-[#171717]"
            >
              返回本機模式
            </button>
          )
        )}
      </div>
    </div>
  );

  if (isModal) {
    return (
      <div className="fixed inset-0 z-[210] flex items-center justify-center p-4 bg-[#171717]/50">
        {card}
      </div>
    );
  }

  return (
    <div
      className="min-h-[100dvh] bg-[#F5F5F1] flex flex-col items-center justify-center p-4"
      style={{
        paddingTop: 'calc(env(safe-area-inset-top) + 1rem)',
        paddingBottom: 'calc(env(safe-area-inset-bottom) + 1rem)',
      }}
    >
      {card}
    </div>
  );
};

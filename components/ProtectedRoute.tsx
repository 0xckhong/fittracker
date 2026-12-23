import React from 'react';
import { Loader2 } from 'lucide-react';
import { useAuth } from './AuthContext';
import { AuthGate } from './AuthGate';

interface ProtectedRouteProps {
  children: React.ReactNode;
  deepLinkDate?: string | null;
}

/**
 * Route guard for FitTracker:
 * - While restoring Supabase session -> shows warm-paper loading state.
 * - When Supabase is configured and user is unauthenticated (and hasn't opted into offline local mode)
 *   -> gates all protected views behind <AuthGate /> (Email/Password + Magic Link).
 * - Preserves ?date=YYYY-MM-DD deep links through authentication.
 */
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, deepLinkDate }) => {
  const { loading, isConfigured, session, offlineBypass, authModalOpen, closeAuthModal } = useAuth();

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-[#F5F5F1] flex items-center justify-center">
        <div className="flex items-center gap-2 font-mono text-xs text-[#57534E]">
          <Loader2 className="w-4 h-4 text-[#171717] animate-spin" />
          <span>VERIFYING SESSION...</span>
        </div>
      </div>
    );
  }

  if (isConfigured && !session && !offlineBypass) {
    return <AuthGate deepLinkDate={deepLinkDate} />;
  }

  return (
    <>
      {children}
      {authModalOpen && <AuthGate isModal onClose={closeAuthModal} deepLinkDate={deepLinkDate} />}
    </>
  );
};

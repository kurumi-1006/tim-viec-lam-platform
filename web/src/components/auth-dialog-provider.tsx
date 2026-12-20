'use client';

import { createContext, useContext, useMemo, useState } from 'react';
import { AuthForm } from '@/components/auth-form';
import {
  Dialog,
  DialogContent,
} from '@/components/ui/dialog';

type AuthDialogContextValue = { openAuth: (nextPath?: string) => void };

const AuthDialogContext = createContext<AuthDialogContextValue | null>(null);

export function AuthDialogProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [nextPath, setNextPath] = useState<string>();
  const contextValue = useMemo(
    () => ({
      openAuth: (path?: string) => {
        setNextPath(path);
        setOpen(true);
      },
    }),
    [],
  );

  return (
    <AuthDialogContext.Provider value={contextValue}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="max-h-[calc(100dvh-2rem)] max-w-[560px] overflow-y-auto rounded-xl border-border bg-card p-0 shadow-xl sm:rounded-xl"
          showCloseButton={false}
          aria-describedby="auth-dialog-description"
        >
          <AuthForm nextPath={nextPath} />
        </DialogContent>
      </Dialog>
    </AuthDialogContext.Provider>
  );
}

export function useAuthDialog() {
  const context = useContext(AuthDialogContext);
  if (!context) throw new Error('useAuthDialog must be used inside AuthDialogProvider.');
  return context;
}

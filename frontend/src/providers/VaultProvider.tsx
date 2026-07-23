import { ReactNode, createContext, useContext } from 'react';

interface VaultContextValue {
  entries: [];
}

const VaultContext = createContext<VaultContextValue | undefined>(undefined);

// Placeholder provider for future vault data state management.
export function VaultProvider({ children }: { children: ReactNode }) {
  const value: VaultContextValue = {
    entries: [],
  };

  return <VaultContext.Provider value={value}>{children}</VaultContext.Provider>;
}

export function useVault() {
  const context = useContext(VaultContext);
  if (!context) {
    throw new Error('useVault must be used within a VaultProvider');
  }
  return context;
}

import { useCallback } from 'react';
import { storageGet, storageRemove, storageSet } from '../services/storageService';

export function useLocalStorage() {
  const getItem = useCallback((key: string) => storageGet(key), []);
  const setItem = useCallback((key: string, value: string) => storageSet(key, value), []);
  const removeItem = useCallback((key: string) => storageRemove(key), []);
  return { getItem, setItem, removeItem };
}

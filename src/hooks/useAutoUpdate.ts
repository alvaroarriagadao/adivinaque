import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import * as Updates from 'expo-updates';
import { readJson, writeJson } from '../services/storage';

const FILE = 'actualizacion.json';

const download = async () => {
  if (!Updates.isEnabled || __DEV__) return;
  try {
    if ((await Updates.checkForUpdateAsync()).isAvailable) await Updates.fetchUpdateAsync();
  } catch {
    // Sin internet: se vuelve a intentar al abrir la app
  }
};

const apply = () => Updates.reloadAsync().catch(() => {});

/**
 * Busca versiones nuevas al abrir la app y al volver a ella.
 * Si `idle`, la nueva se aplica sola; si no, queda lista para aplicarla con `apply`.
 */
export const useAutoUpdate = (idle: boolean) => {
  const { isUpdatePending, downloadedUpdate } = Updates.useUpdates();
  const id = downloadedUpdate?.updateId;
  const idleNow = useRef(idle);
  idleNow.current = idle;

  useEffect(() => {
    download();
    const sub = AppState.addEventListener('change', state => { if (state === 'active') download(); });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!isUpdatePending || !id || !idle) return;
    // Una sola vez por versión: si fallara al abrir, no queda reiniciándose
    readJson<{ id: string }>(FILE).then(last => {
      if (last?.id === id || !idleNow.current) return;
      writeJson(FILE, { id }).then(apply);
    });
  }, [isUpdatePending, id, idle]);

  return { pending: isUpdatePending, apply };
};

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const two = (n: number) => String(n).padStart(2, '0');

/** Fecha de la versión que está corriendo, para saber si el teléfono ya se actualizó. */
export const versionLabel = () => {
  const date = Updates.createdAt;
  return date ? `Versión del ${date.getDate()} ${MONTHS[date.getMonth()]}, ${two(date.getHours())}:${two(date.getMinutes())}` : 'Versión de prueba';
};

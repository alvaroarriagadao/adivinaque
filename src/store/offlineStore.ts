import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as FileSystem from 'expo-file-system';
import { create } from 'zustand';
import { Concept, OPTIONS_PER_ROUND } from '../game/logic';

const DIR = FileSystem.documentDirectory ? `${FileSystem.documentDirectory}imagenes/` : null;
const TEMP = '.tmp';
const WORKERS = 6;
const MAX_FAILURES = 12; // Fallos seguidos que indican que no hay conexión
const IMAGE_MB = 0.076; // Peso promedio de una imagen
const SPARE_MB = 100;
const AWAKE = 'descarga';

export const canDownload = !!DIR;
export const sizeMb = (images: number) => Math.max(5, Math.round((images * IMAGE_MB) / 5) * 5);

const files = new Set<string>(); // Imágenes completas guardadas en el teléfono
const gone = new Set<string>(); // Ya no existen en el servidor

const fileName = (uri: string) => uri.split('/o/').pop()!.split('?')[0].replace(/%2F/gi, '_').replace(/[^\w.-]/g, '_');
const isLocal = (uri: string) => files.has(fileName(uri));

/** La copia guardada en el teléfono o, si no está, la de internet. */
export const localUri = (uri: string) => (DIR && isLocal(uri) ? DIR + fileName(uri) : uri);

/** Conceptos que se pueden jugar sin internet, solo con sus imágenes guardadas. */
export const localConcepts = (concepts: Concept[]): Concept[] => {
  if (files.size === 0) return [];
  return concepts
    .map(c => ({ ...c, opciones: c.opciones.filter(o => isLocal(o.uri)) }))
    .filter(c => c.opciones.length >= OPTIONS_PER_ROUND);
};

const urisOf = (concepts: Concept[]) => [...new Set(concepts.flatMap(c => c.opciones.map(o => o.uri)))].filter(uri => !gone.has(uri));

/** Se baja a un archivo temporal: una descarga cortada nunca queda como imagen buena. */
const downloadImage = async (uri: string): Promise<boolean> => {
  const target = DIR + fileName(uri);
  try {
    const { status } = await FileSystem.downloadAsync(uri, target + TEMP, { sessionType: FileSystem.FileSystemSessionType.FOREGROUND });
    if (status === 404) { gone.add(uri); return true; }
    if (status !== 200) return false;
    await FileSystem.moveAsync({ from: target + TEMP, to: target });
    files.add(fileName(uri));
    return true;
  } catch {
    return false;
  }
};

interface OfflineState {
  done: number;
  total: number;
  downloading: boolean;
  /** Lee qué imágenes ya están guardadas. */
  load: () => Promise<void>;
  measure: (concepts: Concept[]) => void;
  /** Baja lo que falte. `clean` borra las imágenes de conceptos que ya no existen. */
  sync: (concepts: Concept[], clean: boolean) => Promise<void>;
  hasSpace: () => Promise<boolean>;
}

let latest: { concepts: Concept[]; clean: boolean } | null = null;

export const useOfflineStore = create<OfflineState>((set, get) => ({
  done: 0,
  total: 0,
  downloading: false,

  load: async () => {
    if (!DIR) return;
    try {
      await FileSystem.makeDirectoryAsync(DIR, { intermediates: true }).catch(() => {});
      (await FileSystem.readDirectoryAsync(DIR)).filter(f => !f.endsWith(TEMP)).forEach(f => files.add(f));
    } catch {
      // Sin carpeta se juega con las imágenes de internet
    }
  },

  measure: (concepts) => {
    const uris = urisOf(concepts);
    set({ total: uris.length, done: uris.filter(isLocal).length });
  },

  sync: async (concepts, clean) => {
    if (!DIR) return;
    latest = { concepts, clean };
    if (get().downloading) return; // La descarga en curso sigue después con esta lista
    set({ downloading: true });
    activateKeepAwakeAsync(AWAKE).catch(() => {});
    try {
      while (latest) {
        const job: { concepts: Concept[]; clean: boolean } = latest;
        latest = null;
        get().measure(job.concepts);
        const queue = urisOf(job.concepts).filter(uri => !isLocal(uri));
        const failed: string[] = [];
        let failures = 0;
        const work = async (pending: string[], retry: string[]) => {
          while (pending.length && failures < MAX_FAILURES) {
            const uri = pending.shift()!;
            if (await downloadImage(uri)) {
              failures = 0;
              set(gone.has(uri) ? { total: get().total - 1 } : { done: get().done + 1 });
            } else {
              failures++;
              retry.push(uri);
            }
          }
        };
        await Promise.all(Array.from({ length: WORKERS }, () => work(queue, failed)));
        await work(failed.splice(0), []); // Segunda oportunidad para las que fallaron sueltas
        get().measure(job.concepts);

        if (job.clean && failures < MAX_FAILURES) {
          const wanted = new Set(urisOf(job.concepts).map(fileName));
          for (const file of await FileSystem.readDirectoryAsync(DIR)) {
            if (wanted.has(file)) continue;
            files.delete(file);
            await FileSystem.deleteAsync(DIR + file, { idempotent: true });
          }
        }
      }
    } catch {
      // Lo que falte se retoma al volver a abrir la app
    } finally {
      set({ downloading: false });
      deactivateKeepAwake(AWAKE).catch(() => {});
    }
  },

  hasSpace: async () => {
    const free = await FileSystem.getFreeDiskStorageAsync().catch(() => Infinity);
    return free / 1e6 > sizeMb(get().total - get().done) + SPARE_MB;
  },
}));

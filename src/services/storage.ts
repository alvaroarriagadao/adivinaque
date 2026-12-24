import * as FileSystem from 'expo-file-system';

// Archivos JSON pequeños en el teléfono. En web no hay carpeta y simplemente no se guarda.
const path = (name: string) => (FileSystem.documentDirectory ? `${FileSystem.documentDirectory}${name}` : null);

export const readJson = async <T>(name: string): Promise<T | null> => {
  const file = path(name);
  if (!file) return null;
  try {
    if (!(await FileSystem.getInfoAsync(file)).exists) return null;
    return JSON.parse(await FileSystem.readAsStringAsync(file));
  } catch {
    return null;
  }
};

// Las escrituras van en fila para que una antigua nunca pise a una nueva
let queue: Promise<void> = Promise.resolve();
export const writeJson = (name: string, data: unknown): Promise<void> => {
  const file = path(name);
  if (!file) return queue;
  const text = JSON.stringify(data);
  queue = queue.then(() => FileSystem.writeAsStringAsync(file, text)).catch(() => {});
  return queue;
};

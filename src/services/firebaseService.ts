import { getApps, initializeApp } from 'firebase/app';
import { collection, getDocs, getFirestore } from 'firebase/firestore';
import { Concept, OPTIONS_PER_ROUND } from '../game/logic';

export const firebaseConfig = {
  apiKey: "AIzaSyCTCwAlQGuUBYCeYlBahFUxhKCq8W1gc1M",
  authDomain: "adivinaque-405d6.firebaseapp.com",
  projectId: "adivinaque-405d6",
  storageBucket: "adivinaque-405d6.firebasestorage.app",
  messagingSenderId: "781408946125",
  appId: "1:781408946125:web:a7828a962fe497b6eba684"
};

export const DATABASE = 'adivinaque';

const app = getApps()[0] ?? initializeApp(firebaseConfig);
const firestore = getFirestore(app, DATABASE);

const TIMEOUT_MS = 12000;

/** Trae los conceptos activos. Lanza un error si no hay conexión. */
export const fetchConcepts = async (): Promise<Concept[]> => {
  const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Sin respuesta de Firebase')), TIMEOUT_MS));
  const snapshot = await Promise.race([getDocs(collection(firestore, 'concepts')), timeout]);
  return snapshot.docs
    .map(doc => ({ id: doc.id, data: doc.data() }))
    .filter(({ data }) => data.activo !== false && data.nombre && data.pregunta && data.opciones?.length >= OPTIONS_PER_ROUND)
    .map(({ id, data }) => ({
      id,
      nombre: data.nombre,
      categoria: data.categoria,
      pregunta: data.pregunta,
      opciones: data.opciones.map((o: { url: string; nombre?: string }) => ({ uri: o.url, nombre: o.nombre })),
    }));
};

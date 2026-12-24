import { StyleSheet, TextStyle } from 'react-native';

// Paleta tomada del ícono: la rueda de colores y su contorno de tinta
export const C = {
  ink: '#0F2A30',
  bone: '#F3F5F2',
  yellow: '#FFC928',
  red: '#E5322D',
  blue: '#22A2DA',
  green: '#14997F',
  peach: '#F5A57A',
  white: '#FFFFFF',
};

// Todos se leen bien con texto blanco grande encima
export const PLAYER_COLORS = [
  '#E5322D', // Rojo
  '#1B7FD0', // Azul
  '#0E8A6B', // Verde
  '#8B45D3', // Morado
  '#DB5608', // Naranjo
  '#D42F86', // Rosado
  '#0A8796', // Turquesa
  '#4757CF', // Índigo
  '#71800F', // Oliva
  '#8A4B2A', // Café
  '#A81242', // Burdeo
  '#41607C', // Acero
];

export const FONT = {
  display: 'LuckiestGuy-Regular',
  bold: 'Poppins-Bold',
  body: 'Poppins-Regular',
};

/** Texto blanco grueso con sombra de tinta, como un rótulo de juego. */
export const titleShadow: TextStyle = {
  textShadowColor: C.ink,
  textShadowOffset: { width: 0, height: 3 },
  textShadowRadius: 1,
};

export const OUTLINE = 3;

/** Tamaño para que un texto en Poppins Bold quepa en una línea de `width`, con algo de holgura. */
export const fitBold = (text: string, width: number, max: number, min = 9) => Math.max(min, Math.min(max, width / (text.length * 0.66)));

export const T = StyleSheet.create({
  title: { fontFamily: FONT.display, textTransform: 'uppercase', fontSize: 30, lineHeight: 38, color: C.white, textAlign: 'center', paddingTop: 4, ...titleShadow },
  question: { fontFamily: FONT.display, textTransform: 'uppercase', fontSize: 24, lineHeight: 30, color: C.white, textAlign: 'center', paddingTop: 4, ...titleShadow },
  body: { fontFamily: FONT.body, fontSize: 16, lineHeight: 23, color: C.white, textAlign: 'center' },
  strong: { fontFamily: FONT.bold, fontSize: 16, lineHeight: 23, color: C.white, textAlign: 'center' },
});

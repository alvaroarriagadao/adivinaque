// Guion del narrador, en trozos que se graban por separado y se juntan al hablar.
// {a} y {b} son nombres y {q} es la pregunta. Las frases no asumen el género de nadie.
// Si cambia algún texto hay que volver a grabar: tools/voz/generar.py
export const CHOOSE = [
  ["¡Es el turno de…", "{a}", "¡Cuéntanos!", "{q}"],
  ["{a}", "¡Te toca! Queremos saber:", "{q}"],
  ["¡Atención, atención! Ahora le toca a…", "{a}", "{q}"],
  ["{a}", "¡Llegó tu momento! Dinos:", "{q}"],
  ["¡Que nadie mire! Ahora elige…", "{a}", "{q}"],
  ["{a}", "¡A elegir con el corazón!", "{q}"],
  ["¡Ahora sí!", "{a}", "La pregunta es:", "{q}"],
  ["¡Queremos saberlo todo de…", "{a}", "{q}"],
];

export const GUESS = [
  ["{a}", "¡Te toca adivinar! ¿Qué eligió?"],
  ["{a}", "¡A ver cuánto conoces a…", "{b}"],
  ["{a}", "¡Tienes que leerle la mente a…", "{b}"],
  ["¡Es el turno de…", "{a}", "¿Cuál será la respuesta de…", "{b}"],
  ["{a}", "¡Sin miedo! ¿Cuál fue su favorita?"],
  ["{a}", "¡Demuestra que conoces a…", "{b}"],
  ["¡Vamos!", "{a}", "¡Adivina qué eligió…", "{b}"],
  ["{a}", "¡Todo depende de ti! ¿Qué eligió?"],
];

export const RECAP = {
  "first": "¡Terminó la primera ronda! Vamos con el recuento.",
  "second": "¡Terminó la segunda ronda! Vamos con el recuento.",
  "third": "En tercer lugar…",
  "runnerUp": "En segundo lugar…",
  "leader": "¡Y va ganando…",
  "tie": "¡Hay empate en la punta! Entre…",
  "and": "y…",
  "oneLeft": "¡Queda una ronda, y todo puede pasar!",
  "twoLeft": "¡Quedan dos rondas, y todo puede pasar!",
};

export const WINNER = {
  "one": "¡Tenemos resultado! ¡Y ganó…",
  "tie": "¡Empate perfecto! Ganaron…",
  "applause": "¡Un aplauso!",
};

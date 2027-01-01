"""Graba la voz del narrador con IA, en este computador y sin costo.

Lee el guion (src/game/lines.ts), las preguntas publicadas y las listas de nombres, graba lo que falte
en tools/voz/salida, lo revisa transcribiéndolo y arma assets/voz/narrador.dat y src/audio/voiceIndex.ts.

  uv venv --python 3.12 tools/voz/.venv
  uv pip install --python tools/voz/.venv mlx-audio mlx-whisper soundfile
  tools/voz/.venv/bin/python tools/voz/generar.py

La voz sale de referencia.wav, creada con Qwen3-TTS (licencia Apache 2.0): no imita a nadie.
"""
import difflib, hashlib, json, re, subprocess, sys, unicodedata, urllib.request
from pathlib import Path

AQUI = Path(__file__).parent
APP = AQUI.parent.parent
SALIDA = AQUI / 'salida'
MODELO = 'mlx-community/Qwen3-TTS-12Hz-1.7B-Base-8bit'
REFERENCIA = 'Es el turno de Álvaro. Cuéntanos: ¿qué comida chilena te comerías ahora? Queremos saberlo todo.'
PREGUNTAS = 'https://firestore.googleapis.com/v1/projects/adivinaque-405d6/databases/adivinaque/documents/concepts?pageSize=300'
LOTE = 16
TONO_MAXIMO = 120  # Hz: lo más agudo se vuelve a grabar
INTENTOS = 5
# Volumen parejo y alto. MP3 de 48 kbps: cada cuadro mide 144 bytes, múltiplo de 3,
# así la app puede unir los trozos en base64 sin decodificarlos.
FILTRO = ('silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03,areverse,'
          'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.12,areverse,'
          'highpass=f=60,equalizer=f=2800:t=q:w=1:g=2,acompressor=threshold=-22dB:ratio=3:attack=8:release=120:makeup=3')


def clave(texto):
    """La misma normalización que usa la app: sin tildes, signos ni mayúsculas."""
    plano = unicodedata.normalize('NFD', texto.lower())
    return ' '.join(re.sub(r'[^a-z0-9ñ ]', ' ', ''.join(c for c in plano.replace('n\u0303', 'ñ') if not unicodedata.combining(c))).split())


def sonido(texto):
    """Cómo suena: letras distintas que se pronuncian igual quedan iguales, para comparar lo que se oye."""
    s = clave(texto).replace(' ', '')
    for a, b in [('chr', 'kr'), ('ch', '1'), ('ph', 'f'), ('sh', '1'), ('th', 't'), ('ll', 'y'), ('qu', 'k'), ('gue', 'ge'), ('gui', 'gi'), ('ce', 'se'), ('ci', 'si'),
                 ('ck', 'k'), ('c', 'k'), ('q', 'k'), ('z', 's'), ('v', 'b'), ('w', 'u'), ('h', ''), ('x', 'j'), ('y', 'i'), ('oo', 'u')]:
        s = s.replace(a, b)
    return re.sub(r'(.)\1', r'\1', s)


def hablado(texto):
    """Sin exclamaciones: con ellas la voz se pone aguda."""
    return texto.replace('¡', '').replace('!', '.')


def textos():
    guion = re.sub(r'"\w+":', '', (APP / 'src/game/lines.ts').read_text())
    frases = [t for t in re.findall(r'"([^"]+)"', guion) if '{' not in t]
    docs = json.load(urllib.request.urlopen(PREGUNTAS))['documents']
    preguntas = [d['fields']['pregunta']['stringValue'] for d in docs]
    # También las del catálogo que aún no se publican
    preguntas += [c['pregunta'] for c in json.loads((APP / 'tools/conceptos/catalogo.json').read_text())['conceptos']]
    nombres = [n for a in ('nombres.txt', 'apellidos.txt') for n in (AQUI / a).read_text().split()]
    nombres = [n.replace('_', ' ') for n in nombres]
    todo = {}
    for t in frases + preguntas + [f'¡{n}!' for n in nombres]:
        todo.setdefault(clave(t), t)
    return todo


def archivo(texto):
    return SALIDA / f'{hashlib.sha256(texto.encode()).hexdigest()[:16]}.wav'


def grabar(todo):
    import mlx.core as mx, mlx_whisper, numpy as np, soundfile as sf
    from mlx_audio.tts.utils import load_model
    SALIDA.mkdir(exist_ok=True)
    notas_ruta = SALIDA / 'notas.json'
    notas = json.loads(notas_ruta.read_text()) if notas_ruta.exists() else {}
    modelo = load_model(MODELO)

    def oir(audios):
        """Transcribe varios trozos de una vez, separados por silencio, y devuelve lo que se oye en cada uno."""
        pausa = np.zeros(16000, dtype=np.float32)
        onda, tramos = [pausa], []
        inicio = 1.0
        for audio in audios:
            audio16 = np.interp(np.arange(0, len(audio), 1.5), np.arange(len(audio)), audio).astype(np.float32)
            onda += [audio16, pausa]
            tramos.append((inicio, inicio + len(audio16) / 16000))
            inicio += len(audio16) / 16000 + 1
        r = mlx_whisper.transcribe(np.concatenate(onda), path_or_hf_repo='mlx-community/whisper-large-v3-turbo', language='es',
                                   temperature=0.0, condition_on_previous_text=False, word_timestamps=True)
        oidos = [''] * len(audios)
        for s in r['segments']:
            for w in s['words']:
                centro = (w['start'] + w['end']) / 2
                i = min(range(len(tramos)), key=lambda j: max(tramos[j][0] - centro, centro - tramos[j][1], 0))
                oidos[i] += w['word']
        return oidos

    def tono(audio):
        """Altura mediana de la voz, en Hz."""
        alturas = []
        for i in range(0, len(audio) - 1920, 720):
            trozo = audio[i:i + 1920] - audio[i:i + 1920].mean()
            if np.abs(trozo).max() < 0.08:
                continue
            eco = np.correlate(trozo, trozo, 'full')[1919:]
            pico = 80 + int(eco[80:400].argmax())  # Entre 300 y 60 Hz
            if eco[pico] > 0.45 * eco[0]:
                alturas.append(24000 / pico)
        return float(np.median(alturas)) if alturas else 0.0

    def nota(audio, texto, oido):
        k = clave(texto)
        largo = len(audio) / 24000
        if largo > 1.4 + len(k) * 0.13 or largo < 0.25 + len(k) * 0.025:
            return 0.0
        return difflib.SequenceMatcher(None, sonido(texto), sonido(oido)).ratio()

    def puntaje(n):
        """Primero que se entienda; después, que suene grave."""
        return n[0] - max(0, n[2] - TONO_MAXIMO) / 100

    for intento in range(INTENTOS):
        meta = 0.97 if intento < 3 else 0.8
        faltan = sorted((t for t in todo.values() if puntaje(notas.get(t, [0, '', 0])) < meta), key=lambda t: (t.startswith('¡') and len(t.split()) < 3, len(t)))
        print(f'intento {intento + 1}: faltan {len(faltan)}', flush=True)
        for i in range(0, len(faltan), LOTE):
            lote = faltan[i:i + LOTE]
            mx.random.seed(1000 * intento + i + len(notas))
            audios = [np.zeros(2400, dtype=np.float32)] * len(lote)  # Alguno puede salir vacío: se repite después
            for r in modelo.batch_generate(texts=[hablado(t) for t in lote], ref_audio=str(AQUI / 'referencia.wav'), ref_text=REFERENCIA,
                                           lang_code='spanish', max_tokens=90, temperature=0.6):
                audios[r.sequence_idx] = np.array(r.audio, dtype=np.float32).reshape(-1)
            for texto, audio, oido in zip(lote, audios, oir(audios)):
                nueva = [round(nota(audio, texto, oido), 3), oido.strip(), round(tono(audio))]
                if puntaje(nueva) > puntaje(notas.get(texto, [0, '', 0])):
                    sf.write(archivo(texto), audio, 24000)
                    notas[texto] = nueva
            notas_ruta.write_text(json.dumps(notas, ensure_ascii=False, indent=0))
            mx.clear_cache()
    return notas


def armar(todo, notas, minimo=0.6):
    indice, datos, fuera = {}, bytearray(), []
    for k, texto in sorted(todo.items()):
        if notas.get(texto, [0])[0] < minimo:
            fuera.append((texto, notas.get(texto)))
            continue
        base = ['ffmpeg', '-nostdin', '-v', 'error', '-i', str(archivo(texto))]
        pcm = subprocess.run([*base, '-af', FILTRO, '-f', 'f32le', '-ac', '1', '-ar', '24000', '-'], capture_output=True, check=True).stdout
        import numpy as np
        onda = np.frombuffer(pcm, dtype=np.float32)
        # Mismo volumen en todos los trozos, medido solo donde hay voz
        bloques = onda[:len(onda) // 480 * 480].reshape(-1, 480)
        energia = np.sqrt((bloques ** 2).mean(axis=1))
        fuerza = np.sqrt((energia[energia > energia.max() * 0.2] ** 2).mean())
        onda = np.tanh(onda * (0.34 / fuerza)) * 0.93
        mp3 = subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-f', 'f32le', '-ar', '24000', '-ac', '1', '-i', '-', '-c:a', 'libmp3lame',
                              '-b:a', '48k', '-reservoir', '0', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'],
                             input=onda.astype(np.float32).tobytes(), capture_output=True, check=True).stdout
        assert len(mp3) % 144 == 0, (texto, len(mp3))
        indice[k] = [len(datos) // 144, len(mp3) // 144]
        datos += mp3
    destino = APP / 'assets/voz'
    destino.mkdir(exist_ok=True)
    (destino / 'narrador.dat').write_bytes(datos)
    filas = ''.join(f'  {json.dumps(k, ensure_ascii=False)}: [{a}, {b}],\n' for k, (a, b) in indice.items())
    con_tilde = {k: t.strip('¡!') for k, t in sorted(todo.items()) if t.startswith('¡') and ' ' not in t and t.strip('¡!').lower() != k}
    tildes = ''.join(f'  {json.dumps(k, ensure_ascii=False)}: {json.dumps(t, ensure_ascii=False)},\n' for k, t in con_tilde.items())
    (APP / 'src/audio/voiceIndex.ts').write_text(
        '// Generado por tools/voz/generar.py. Texto normalizado -> [cuadro inicial, cantidad de cuadros] en narrador.dat\n'
        '// SPELLING: cómo se escriben con tilde los nombres, para la voz del teléfono\n'
        f'export const FRAME_BYTES = 144;\nexport const VOICE_INDEX: Record<string, [number, number]> = {{\n{filas}}};\n'
        f'export const SPELLING: Record<string, string> = {{\n{tildes}}};\n')
    print(f'{len(indice)} trozos, {len(datos) / 1e6:.1f} MB. Fuera: {fuera}')


if __name__ == '__main__':
    todo = textos()
    if '--solo-armar' in sys.argv:
        notas = json.loads((SALIDA / 'notas.json').read_text())
    else:
        notas = grabar(todo)
    armar(todo, notas)

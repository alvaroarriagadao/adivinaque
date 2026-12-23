#!/usr/bin/env python3
"""Genera las imágenes de los conceptos de Adivina Qué y arma una página de revisión.

  python3 tools/conceptos/generar.py                     todo lo que falte
  python3 tools/conceptos/generar.py --solo sofa,pizza   solo esos conceptos
  python3 tools/conceptos/generar.py --cuadriculas 1     prueba corta (4 imágenes)
  python3 tools/conceptos/generar.py --rehacer sofa/3,pizza/7
  python3 tools/conceptos/generar.py --simular           sin usar la cuenta

Se puede cortar y volver a lanzar: solo genera lo que falta.
"""
import argparse
import html
import json
import re
import subprocess
import sys
import time
from pathlib import Path

from cartel import hacer_cartel
from PIL import Image, ImageDraw

AQUI = Path(__file__).resolve().parent
LADO = 512
POSICIONES = ["Arriba a la izquierda", "Arriba a la derecha", "Abajo a la izquierda", "Abajo a la derecha"]


class FaltaSesion(Exception):
    pass


class LimiteAlcanzado(Exception):
    pass


class Rechazada(Exception):
    """El generador no quiso hacer esta imagen."""


def armar_prompt(estilo, descripciones, con_texto=False):
    if len(descripciones) == 1:
        return f"Imagen cuadrada única: {descripciones[0]}.\n\nEstilo: {estilo.replace('Cada cuadrante es', 'La imagen es')}\nSin marcas de agua ni marcos."
    lista = "\n".join(f"- {p}: {d}." for p, d in zip(POSICIONES, descripciones))
    return (
        "Imagen cuadrada dividida en 4 cuadrantes exactamente iguales (2x2), cada uno con una imagen distinta:\n"
        f"{lista}\n\n"
        f"Estilo de los 4 cuadrantes: {estilo}\n"
        "Mismo encuadre, escala y calidad en los cuatro, para que compitan en igualdad. "
        "Los cuadrantes se dividen justo en la mitad de la imagen y ningún elemento cruza de uno a otro. "
        + ("Sin más texto que el propio de cada diseño, sin marcas de agua, marcos ni líneas divisorias." if con_texto
           else "Sin texto, etiquetas, logos, marcas de agua, marcos ni líneas divisorias.")
    )


def python_de_hermes():
    lanzador = Path.home() / ".hermes/hermes-agent/.hermes/bin/hermes"
    if lanzador.exists():
        m = re.search(r"^exec (\S+/python3?\S*)", lanzador.read_text(), re.M)
        if m:
            return m.group(1)
    sys.exit("No encontré Hermes instalado en ~/.hermes")


def pedir_imagen(prompt):
    p = subprocess.run([python_de_hermes(), "-I", str(AQUI / "_hermes_imagen.py")],
                       input=prompt, capture_output=True, text=True, timeout=420)
    try:
        r = json.loads(p.stdout.strip().splitlines()[-1])
    except (IndexError, ValueError):
        raise RuntimeError((p.stderr or p.stdout or "Hermes no respondió").strip()[-400:])
    if r["ok"]:
        print(f"    recibida: {r['tamano']}, calidad {r['calidad']}")
        return Image.open(r["imagen"]).convert("RGB")
    if r["tipo"] == "auth_required":
        raise FaltaSesion(r["error"])
    if r["tipo"] == "limite":
        raise LimiteAlcanzado(r["error"])
    if "safety system" in r["error"]:
        raise Rechazada(r["error"])
    raise RuntimeError(r["error"])


def imagen_simulada(numeros):
    im = Image.new("RGB", (1024, 1024), "white")
    d = ImageDraw.Draw(im)
    for i, n in enumerate(numeros):
        x, y = (i % 2) * 512, (i // 2) * 512
        d.ellipse((x + 90, y + 90, x + 422, y + 422), fill=((n * 67) % 256, (n * 131) % 256, 170))
        d.text((x + 250, y + 250), str(n), fill="white")
    return im


def cortar(im):
    """Corta en 4 y descarta un 1% de borde, donde suelen quedar las líneas de unión."""
    w, h = im.width // 2, im.height // 2
    m = round(w * 0.01)
    return [im.crop((x * w + m, y * h + m, (x + 1) * w - m, (y + 1) * h - m)).resize((LADO, LADO), Image.LANCZOS)
            for y in range(2) for x in range(2)]


def toca_el_borde(im):
    """En fondo blanco, avisa si el objeto quedó cortado o invadió otro cuadrante."""
    g = im.convert("L")
    f = LADO - 1
    borde = [g.getpixel(p) for i in range(LADO) for p in ((i, 0), (i, f), (0, i), (f, i))]
    return sum(v < 200 for v in borde) / len(borde) > 0.02


def guardar(im, destino):
    destino.parent.mkdir(parents=True, exist_ok=True)
    im.save(destino, "WEBP", quality=88)


def de_a_una(concepto, estilos, salida, tanda):
    """Si rechazan la cuadrícula, pide cada imagen aparte; la que vuelvan a rechazar queda como cartel con su nombre."""
    for n in tanda:
        nombre, descripcion = concepto["opciones"][n - 1]
        try:
            im = pedir_imagen(armar_prompt(estilos[concepto["estilo"]], [descripcion])).resize((LADO, LADO), Image.LANCZOS)
        except Rechazada:
            print(f"    {nombre}: rechazada, queda como cartel")
            im = hacer_cartel(nombre)
        guardar(im, ruta(salida, concepto, n))


def ruta(salida, concepto, n):
    return salida / concepto["id"] / f"{n:02d}.webp"


def generar_concepto(concepto, estilos, salida, args):
    total = len(concepto["opciones"])
    pendientes = [n for n in range(1, total + 1) if not ruta(salida, concepto, n).exists()]
    if concepto["estilo"] == "cartel":
        for n in pendientes:
            guardar(hacer_cartel(*concepto["opciones"][n - 1]), ruta(salida, concepto, n))
        return
    tandas = [pendientes[i:i + 4] for i in range(0, len(pendientes), 4)][:args.cuadriculas]
    for tanda in tandas:
        # La cuadrícula siempre lleva 4: si faltan, se completa con otras y se descartan.
        relleno = [n for n in range(1, total + 1) if n not in tanda][:4 - len(tanda)]
        numeros = tanda + relleno
        print(f"  {concepto['nombre']}: imágenes {', '.join(map(str, tanda))}")
        prompt = armar_prompt(estilos[concepto["estilo"]], [concepto["opciones"][n - 1][1] for n in numeros],
                              con_texto=concepto["estilo"] == "logo")
        try:
            im = imagen_simulada(numeros) if args.simular else pedir_imagen(prompt)
        except Rechazada:
            print("    cuadrícula rechazada, pido las imágenes por separado")
            de_a_una(concepto, estilos, salida, tanda)
            continue
        for n, pieza in zip(tanda, cortar(im)):
            guardar(pieza, ruta(salida, concepto, n))


def escribir_revision(conceptos, salida):
    bloques, listas, total = [], 0, 0
    for c in conceptos:
        cartas = []
        for n, (nombre, _) in enumerate(c["opciones"], 1):
            total += 1
            r = ruta(salida, c, n)
            if not r.exists():
                continue
            listas += 1
            alerta = c["estilo"] == "objeto" and toca_el_borde(Image.open(r))
            cartas.append(
                f'<button class="carta{" alerta" if alerta else ""}" data-id="{c["id"]}/{n}" aria-pressed="false">'
                f'<img src="{c["id"]}/{n:02d}.webp?v={int(r.stat().st_mtime)}" alt="" loading="lazy">'
                f'<span>{html.escape(nombre)}{" · revisar borde" if alerta else ""}</span></button>')
        if cartas:
            bloques.append(f'<h2>{html.escape(c["pregunta"])} <small>{html.escape(c["categoria"])}</small></h2>'
                           f'<div class="grilla">{"".join(cartas)}</div>')
    plantilla = (AQUI / "revision.html").read_text(encoding="utf-8")
    pagina = plantilla.replace("{{RESUMEN}}", f"{listas} de {total} imágenes listas").replace("{{BLOQUES}}", "".join(bloques))
    salida.mkdir(parents=True, exist_ok=True)
    destino = salida / "revision.html"
    destino.write_text(pagina, encoding="utf-8")
    return destino, listas, total


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--solo", help="ids separados por coma")
    ap.add_argument("--cuadriculas", type=int, help="máximo de cuadrículas por concepto")
    ap.add_argument("--rehacer", help="imágenes rechazadas, por ejemplo sofa/3,pizza/7")
    ap.add_argument("--simular", action="store_true", help="imágenes de mentira, sin usar la cuenta")
    ap.add_argument("--espera", type=int, default=30, help="minutos de espera al llegar al límite del plan")
    ap.add_argument("--horas", type=float, default=12, help="tiempo máximo trabajando")
    args = ap.parse_args()

    catalogo = json.loads((AQUI / "catalogo.json").read_text(encoding="utf-8"))
    todos = {c["id"]: c for c in catalogo["conceptos"]}
    salida = AQUI / ("salida-simulada" if args.simular else "salida")

    rechazadas = []
    for ref in filter(None, (args.rehacer or "").split(",")):
        cid, _, n = ref.strip().partition("/")
        if cid not in todos or not n.isdigit() or not 1 <= int(n) <= len(todos[cid]["opciones"]):
            sys.exit(f"No existe la imagen {ref}")
        rechazadas.append((cid, int(n)))
    ids = args.solo.split(",") if args.solo else list(dict.fromkeys(c for c, _ in rechazadas)) or list(todos)
    desconocidos = [i for i in ids if i not in todos]
    if desconocidos:
        sys.exit(f"No están en el catálogo: {', '.join(desconocidos)}")
    for cid, n in rechazadas:
        ruta(salida, todos[cid], n).unlink(missing_ok=True)

    fin = time.time() + args.horas * 3600
    fallidos = []
    for cid in ids:
        errores = 0
        while True:
            try:
                generar_concepto(todos[cid], catalogo["estilos"], salida, args)
                break
            except FaltaSesion:
                sys.exit("\nFalta iniciar sesión con ChatGPT. Ejecuta: hermes auth add openai-codex --browser")
            except LimiteAlcanzado as e:
                escribir_revision(catalogo["conceptos"], salida)
                if time.time() + args.espera * 60 > fin:
                    sys.exit(f"\nLímite del plan alcanzado ({e}). Vuelve a lanzar el comando más tarde.")
                print(f"    límite del plan alcanzado, reintento en {args.espera} min")
                time.sleep(args.espera * 60)
            except (RuntimeError, OSError, subprocess.TimeoutExpired) as e:
                errores += 1
                print(f"    error: {e}")
                if errores == 3:
                    fallidos.append(cid)
                    break
                time.sleep(10)
        escribir_revision(catalogo["conceptos"], salida)
        if len(fallidos) == 3:
            sys.exit("\nFallaron 3 conceptos; me detengo para no gastar tu cuota.")

    destino, listas, total = escribir_revision(catalogo["conceptos"], salida)
    print(f"\n{listas} de {total} imágenes listas. Revisión: {destino}")
    if fallidos:
        sys.exit(f"Con errores: {', '.join(fallidos)}")


if __name__ == "__main__":
    main()

"""Descarga leyes completas de SINALEVI y genera leyes.json para la app.

Uso:
    pip install playwright
    playwright install chromium
    python importar.py              # todas las leyes de la lista
    python importar.py 40197 35669  # solo algunas (id = param1 en la URL)
"""
import json, re, sys, time
from urllib.robotparser import RobotFileParser

BASE = "https://sinalevi.go.cr"
URL = BASE + "/ResultadosNormativa/Informacion?param1={}&param3=1"
PAUSA = 5  # segundos entre leyes, para no cargar el servidor
LEYES = [40197, 35669, 36307, 48116, 26598, 68300, 41661, 13231, 94469, 27738,
         11950, 73058, 23261, 49185, 38653, 6530, 31131, 6581,
         26421, 56178, 80581, 24321, 46631, 47258, 53738, 21629, 12648, 39796, 70975, 74427,
         871, 94116, 57436, 96521, 87720, 67855, 64786]
INVU = {86209: "Reglamento de Construcciones del INVU",
        90010: "Reglamento de Fraccionamiento y Urbanizaciones del INVU"}
# La Ley 9017 (71630) y los reglamentos municipales vigentes de Poás
POAS = [71630, 93118, 79171, 98288, 71269, 102713, 100987, 84569, 98348, 92195, 45817, 92160, 94914,
        72952, 69363, 99413, 103851, 105775, 98683, 79156, 77527,
        51859, 81771, 61199, 92518, 98347, 81461, 103683, 101350]
DECRETOS = {53160: "Reglamento de la Ley 7600, Igualdad de Oportunidades para Personas con Discapacidad",
            99253: "Reglamento de Evaluación, Control y Seguimiento Ambiental (SETENA)",
            98344: "Reglamento a la Ley General de Contratación Pública",
            83583: "Reglamento a la Ley 9329, sobre la Red Vial Cantonal",
            83584: "Reglamento al artículo 5, inciso b), de la Ley 8114 (red vial cantonal)",
            101784: "Reglamento a la Ley de Impuesto sobre Bienes Inmuebles",
            72240: "Reglamento a la Ley de Protección al Ciudadano del Exceso de Requisitos y Trámites",
            74462: "Reglamento General a la Ley para la Gestión Integral de Residuos",
            28693: "Reglamento a la Ley Forestal",
            105605: "Reglamento a la Ley Reguladora de la Propiedad en Condominio"}
CONSTITUCION = 871
# La Ley 9635 trae completas las leyes del IVA y de Renta en sus dos primeros artículos: aquí solo se resumen
SIN_TEXTO = {87720: {
    "1": "Reforma integral de la Ley 6826, Ley del Impuesto sobre el Valor Agregado (IVA). El texto de esa ley no está incluido en esta herramienta.",
    "2": "Reformas a la Ley 7092, Ley del Impuesto sobre la Renta. El texto de esas reformas no está incluido en esta herramienta."}}


def completar(id_, norma):
    """Ajustes de normas con un formato propio."""
    if id_ == CONSTITUCION:
        norma.update(clave=str(id_), ref="Constitución", num="",
                     nombre="Constitución Política de la República de Costa Rica")
    for a in norma["art"]:
        if a[0] in SIN_TEXTO.get(id_, {}):
            a[2:] = [SIN_TEXTO[id_][a[0]], 1]
    return norma


def separar(texto):
    """El sitio cierra cada artículo con un enlace 'Ficha Artículo N'."""
    partes = re.split(r"^\s*Ficha Art[ií]culo\s+(.+?)\s*$", texto, flags=re.M | re.I)
    arts = []
    for i, (cuerpo, numero) in enumerate(zip(partes[0::2], partes[1::2])):
        # Descarta títulos y capítulos anteriores al encabezado del artículo
        ini = re.search(r"^\s*([\"“]?art[ií]culos?\s*(?:\d|[uú]nico)|transitorio\b)", cuerpo, flags=re.M | re.I)
        if i == 0:  # Antes del artículo 1 puede haber considerandos que citan otros artículos
            todos = list(re.finditer(r"^\s*[\"“]?art[ií]culos?\s*(?:1(?!\d)|[uú]nico|primero|I\b)", cuerpo, flags=re.M | re.I))
            ini = todos[-1] if todos else ini
        if ini:
            cuerpo = cuerpo[ini.start():]
        cuerpo = re.sub(r"^\s*art[ií]culos?\s*\d+\s*(?:bis|ter|quater)?\s*[°ºo]?\s*[.\-—–\s]*", "",
                        cuerpo, count=1, flags=re.I)
        lineas = [re.sub(r"\s+", " ", l).strip() for l in cuerpo.splitlines()]
        parrafos = []
        for l in filter(None, lineas):
            nuevo = re.match(r"^(\(|[a-zñ]{1,2}\)|\d+[).]|[IVX]+[.)-])", l, re.I)
            # Las leyes viejas vienen cortadas por renglón: se vuelven a unir
            if parrafos and not nuevo and not re.search(r"[.:;)]$", parrafos[-1]):
                parrafos[-1] += " " + l
            else:
                parrafos.append(l)
        if parrafos:
            arts.append([numero, [], "\n".join(parrafos)])
    return arts


def leer(page, id_):
    page.goto(URL.format(id_), wait_until="domcontentloaded", timeout=60000)
    page.get_by_text(re.compile(r"Versión de la Norma")).first.wait_for(timeout=60000)
    page.wait_for_timeout(1500)
    texto = page.locator("main").inner_text()
    titulos = [t.strip() for t in page.locator("main h1").all_inner_texts() if t.strip()]
    version = re.search(r"Versión de la Norma:\s*(\d+ de \d+)", texto)
    numero = re.search(r"\d+", titulos[0])
    extra = {}
    if id_ in INVU:
        extra = {"clave": str(id_), "ref": "Reglamento del INVU", "grupo": "REG"}
    elif id_ in DECRETOS:
        extra = {"clave": str(id_), "ref": f"Decreto {numero.group()}", "grupo": "REG"}
    elif id_ in POAS:
        extra = {"grupo": "Poás"}
        if not titulos[0].startswith("Ley"):
            extra.update(clave=str(id_), ref="Reglamento de Poás")
    return completar(id_, {**extra, "id": id_, "num": numero.group() if numero else "",
            "nombre": {**INVU, **DECRETOS}.get(id_, re.sub(r"\s+", " ", titulos[1])),
            "version": version.group(1) if version else "",
            "consultado": time.strftime("%Y-%m-%d"), "art": separar(texto)})


def main():
    from playwright.sync_api import sync_playwright
    ids = [int(a) for a in sys.argv[1:]] or POAS + LEYES + list(INVU) + list(DECRETOS)
    robots = RobotFileParser(BASE + "/robots.txt")
    robots.read()
    if not robots.can_fetch("*", URL.format(ids[0])):
        sys.exit("robots.txt no permite esta consulta. Pedí acceso a la PGR.")
    salida = []
    with sync_playwright() as p:
        nav = p.chromium.launch()
        page = nav.new_page()
        for i, id_ in enumerate(ids):
            if i:
                time.sleep(PAUSA)
            try:
                ley = leer(page, id_)
                salida.append(ley)
                print(f"{ley['num']} {ley['nombre']}: {len(ley['art'])} artículos")
            except Exception as e:
                print(f"Falló {id_}: {e}", file=sys.stderr)
        nav.close()
    if not salida:
        sys.exit("No se descargó ninguna ley; no se escribió leyes.json.")
    with open("leyes.json", "w", encoding="utf-8") as f:
        json.dump(salida, f, ensure_ascii=False)
    print("Listo: leyes.json")


if __name__ == "__main__":
    main()

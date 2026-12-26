"""Detalles constructivos, tanda 1: genera los esquemas 2D y 3D de public/catalogo/fichas, los datos de
fichas.json y las migraciones de fichas (con su reversión).

Uso: python3 scripts/detalles/build.py
"""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, HERE)

import cortes, corte_muro_portante, cortes_muros_bases  # noqa: E402,F401
import vistas3d, vista3d_muro_portante, vistas3d_muros_bases  # noqa: E402,F401
from corte_base import SVG  # noqa: E402
from motor3d import SVG3D  # noqa: E402

D=lambda *a:[dict(label=x,value=y) for x,y in a]
F="Corte. Esquema ilustrativo, sin escala."
FICHAS={"CUB-MEM":dict(pie=F,notas=["La pendiente va hacia el embudo, nunca hacia el parapeto.","En los solapes, el paño de arriba monta sobre el de abajo, en el sentido del agua.","La barrera de vapor va debajo de la aislación térmica, del lado interior.","Carpeta seca y limpia. Trabajo con soplete: tener matafuego a mano."]),
"CUB-CHA":dict(pie="Cortes. Esquema ilustrativo, sin escala.",notas=["Los canales de la chapa bajan en el sentido de la pendiente.","Fijar en la cresta de la onda, nunca en el valle, y siempre a la correa.","La barrera de vapor va en la cara interior de la aislación.","Trabajo en altura: arnés y línea de vida."]),
"HA-LOS":dict(pie=F,notas=["Los bloques apoyan en las alas de la vigueta y los nervios se llenan junto con la capa de compresión.","Apuntalar según la tabla del fabricante, antes de cargar los bloques.","Mojar los bloques antes de hormigonar.","La capa de compresión con malla se presupuesta aparte."]),
"HA-ZAP":dict(pie=F,notas=["La armadura principal va transversal al muro, en la cara inferior.","Separadores para respetar el recubrimiento.","Vibrar o varillar; curado húmedo al menos 7 días.","El hormigón de limpieza, la mampostería de cimiento y el cajón hidrófugo se presupuestan aparte."]),
"CUB-TEJ":dict(pie=F,notas=["La alfajía separa la clavadera de la barrera para que el agua corra hasta la canaleta.","Cada teja monta sobre la de abajo; la separación de clavaderas la da el fabricante.","Fijar las tejas de borde y cumbrera con alambre o clavo.","Resolver cumbreras, limatesas y canaletas con piezas específicas."]),
"HA-COL":dict(pie="Sección y vista. Esquema ilustrativo, sin escala.",datosTecnicos=D(("Sección","según cálculo; habitual desde 0,20 × 0,20 m"),("Barras longitudinales","según cálculo, mínimo 4 Ø 12"),("Separación de estribos","hasta 12 diámetros de la barra longitudinal (Ø 12: 14 cm), 48 del estribo o el lado menor, lo que dé menos"),("Recubrimiento","≥ 2 cm (interior)")),notas=["Los estribos cierran con gancho a 135° hacia adentro.","Aplomar el encofrado en dos direcciones.","Hormigonar en capas y vibrar."]),
"HA-ENC":dict(pie=F,datosTecnicos=D(("Sección","ancho del muro × 0,20 m o más, según cálculo"),("Armadura","4 barras mínimo, según cálculo"),("Hormigón","H-21")),notas=["Tapar los tubos del ladrillo y mojar el muro antes de colar.","Atar los hierros en esquinas con escuadras.","Desencofrar los laterales a las 48 h."]),
"MAM-COM15":dict(pie="Vista y corte. Esquema ilustrativo, sin escala.",datosTecnicos=D(("Espesor sin revoque","0,12 m (ladrillo de soga)"),("Espesor nominal","0,15 m con revoques"),("Peso aproximado","≈ 190 kg/m² sin revoque"),("Mortero","MHR ¼ : 1 : 4 (cemento : cal : arena)")),notas=["Mojar los ladrillos antes de asentar.","Trabar con muros transversales; colocar dinteles en vanos.","No usarlo como portante sin verificación estructural."]),
"MAM-HUE12":dict(pie="Vista y corte. Esquema ilustrativo, sin escala.",notas=["Los tubos van horizontales. No es portante.","Anclar a columnas con hierros cada 3 o 4 hiladas.","Encadenado superior si el muro es alto o largo."]),
"MAM-CAP":dict(pie=F,notas=["Continuidad total: sin cortes en esquinas ni en vanos de puertas.","El azotado exterior y el mortero hidrófugo del piso se unen al cajón.","La capa superior queda al menos 5 cm sobre el piso interior terminado."])}

REF = "Valores de referencia de práctica habitual en AMBA. Ajustar al proyecto, al proveedor y al estudio de suelos o cálculo cuando corresponda."
COMPLETAN = "Tareas que completan el detalle"
R = lambda *a: [dict(codigo=x, nombre=y) for x, y in a]


def nueva(ficha, unidad, gremio, titulo, descripcion, pie, datos, notas, relacionadas):
    return unidad, dict(version=1, ficha=ficha, gremio=gremio, titulo=titulo, descripcion=descripcion, pie=pie, datosTecnicos=D(*datos),
                        notas=notas, fuente=REF, relacionadasTitulo=COMPLETAN, relacionadas=R(*relacionadas))


# Fichas que no existían: tarea del catálogo → (unidad, ficha)
NUEVAS = {
    "OF-EST-208": nueva("HA-EPS", "m²", "Hormigón armado", "Losa de viguetas con ladrillo sapo de telgopor",
        "Losa de viguetas pretensadas con bloques de telgopor (EPS), también llamados ladrillo sapo. Pesa menos que la de bloque cerámico y se arma más rápido. El bloque solo rellena: resisten la vigueta, el nervio y la capa de compresión.", F,
        [("Espesor total habitual", "12 + 5 = 17 cm"), ("Separación de viguetas", "≈ 0,50 m"), ("Bloque", "12 × 42 × 100 cm, 2 por m²"), ("Luz máxima", "según tabla del fabricante")],
        ["Usar telgopor autoextinguible, con certificado del fabricante.", "No pisar los bloques: circular sobre tablones apoyados en las viguetas.", "Apuntalar según la tabla del fabricante, antes de colocar los bloques.", "Abajo, resolver el cielorraso con placa o con malla y puente de adherencia: el revoque directo no agarra.", "La capa de compresión con malla se presupuesta aparte."],
        [("OF-CUB-018", "Capa de compresión de H° con malla"), ("OF-EST-002", "Viga de encadenado superior")]),
    "OF-FUN-005": nueva("HA-BAS", "m³", "Hormigón armado", "Base aislada de hormigón armado con chanfles",
        "Base bajo columna con borde vertical y cara superior en pendiente hacia el tronco (tronco de pirámide). Usa menos hormigón que una base recta del mismo alto. Las medidas y la armadura las define el cálculo estructural.", F,
        [("Lado, borde y alto total", "según suelo y cálculo"), ("Armadura", "parrilla inferior en dos direcciones, según cálculo"), ("Hormigón", "H-21"), ("Recubrimiento mínimo", "5 cm (contacto con suelo)"), ("Volumen", "A × B × borde + chanfle ÷ 3 × (S1 + S2 + √(S1 × S2))")],
        ["S1 es la superficie de la base y S2 la del descanso superior; el chanfle es el alto de la parte inclinada.", "Dejar un descanso plano de unos 5 cm alrededor de la columna para apoyar el encofrado.", "Con pendiente suave el chanfle se forma a fratás, con hormigón de poco asentamiento; si es fuerte, lleva encofrado arriba.", "Las barras de espera apoyan su pata en la parrilla y llevan estribos dentro de la base.", "La excavación, el hormigón de limpieza y el relleno se presupuestan aparte."],
        [("OF-EXC-002", "Excavación para zapatas"), ("OF-FUN-001", "Hormigón de limpieza"), ("OF-EST-001", "Columnas de H°A°"), ("OF-EXC-004", "Relleno y compactación")]),
    "OF-MAM-107": nueva("MAM-POR", "m²", "Mampostería", "Muro de ladrillo cerámico portante de 18",
        "Pared que recibe cargas, de ladrillo cerámico portante asentado con los huecos hacia arriba y las hiladas trabadas a media pieza.", "Planta, vista y corte. Esquema ilustrativo, sin escala.",
        [("Ladrillo", "18 × 19 × 33 cm, huecos verticales"), ("Espesor sin revoque", "0,18 m"), ("Mortero de asiento", "cemento de albañilería y arena, junta 1 cm"), ("Piezas por m²", "≈ 15, más desperdicio")],
        ["Los huecos van siempre hacia arriba: acostado, el ladrillo pierde resistencia.", "No canaletear en horizontal sin verificar la estructura.", "Encadenados verticales y horizontales según cálculo.", "Tapar los huecos de la última hilada antes de colar el encadenado."],
        [("OF-AIS-201", "Cajón hidrófugo completo"), ("OF-EST-002", "Viga de encadenado superior"), ("OF-REV-202", "Revoque completo exterior a la cal"), ("OF-REV-203", "Revoque completo interior a la cal")]),
    "OF-MAM-102": nueva("MAM-COM30", "m²", "Mampostería", "Muro de ladrillo común de 0,30 m",
        "Muro de ladrillo común macizo con hiladas alternadas: una de sogas, con dos ladrillos en paralelo, y otra de tizones, que atraviesan el espesor y atan las dos caras.", "Plantas, vista y corte. Esquema ilustrativo, sin escala.",
        [("Espesor sin revoque", "0,25 m (un ladrillo de largo)"), ("Espesor nominal", "0,30 m con revoques"), ("Piezas por m²", "≈ 116, más desperdicio"), ("Peso aproximado", "≈ 400 kg/m² sin revoque"), ("Mortero", "MHR ¼ : 1 : 4 (cemento : cal : arena)")],
        ["Mojar los ladrillos antes de asentar.", "Cada tizón pisa la junta vertical de la hilada de abajo; el cuarterón en la punta corre la traba.", "Llenar de mezcla la junta interior entre las dos sogas.", "Colocar dinteles en vanos y trabar con los muros transversales.", "Como muro de carga, verificarlo con el cálculo estructural."],
        [("OF-AIS-201", "Cajón hidrófugo completo"), ("OF-REV-202", "Revoque completo exterior a la cal"), ("OF-REV-203", "Revoque completo interior a la cal")]),
    "OF-FUN-004": ("m²", corte_muro_portante.FICHA),
}

MIG = "20261226120100_fichas_detalles_constructivos"
q = lambda x: "'" + x.replace("'", "''") + "'"
slug = lambda k: k.lower()
ruta3d = lambda k: f"/catalogo/fichas/3d/{slug(k)}.svg"


def escribir(ruta, texto):
    with open(os.path.join(ROOT, ruta), "w", encoding="utf-8") as f:
        f.write(texto)


def imagenes():
    for k in [*FICHAS, *(f["ficha"] for _, f in NUEVAS.values())]:
        escribir(f"public/catalogo/fichas/{slug(k)}.svg", SVG[k])
        escribir(f"public/catalogo/fichas/3d/{slug(k)}.svg", SVG3D[k])


def catalogo():
    ruta = "src/features/catalog-media/fichas.json"
    fichas = json.load(open(os.path.join(ROOT, ruta), encoding="utf-8"))
    for f in fichas:
        d = FICHAS.get(f["code"])
        if not d:
            continue
        f["caption"], f["has3d"] = d["pie"], True
        for s in f["sections"]:
            if s["title"] == "Notas de ejecución":
                s["items"] = d["notas"]
            if s["title"] == "Datos técnicos" and "datosTecnicos" in d:
                s["rows"] = [[x["label"], x["value"]] for x in d["datosTecnicos"]]
    codigos = {m["ficha"] for _, m in NUEVAS.values()}
    fichas = [f for f in fichas if f["code"] not in codigos] + [{
        "code": m["ficha"], "slug": slug(m["ficha"]), "title": m["titulo"], "gremio": m["gremio"], "unit": unidad,
        "caption": m["pie"], "has3d": True, "description": m["descripcion"],
        "sections": [{"title": "Datos técnicos", "rows": [[x["label"], x["value"]] for x in m["datosTecnicos"]]},
                     {"title": "Notas de ejecución", "items": m["notas"]}]} for unidad, m in NUEVAS.values()]
    escribir(ruta, json.dumps(fichas, ensure_ascii=False, indent=1) + "\n")


def migracion():
    o = [f"""-- =============================================================================
-- Fichas técnicas del catálogo general: detalles constructivos, tanda 1 (organization_id IS NULL)
--
--   · Diez fichas con el esquema, los datos y las notas corregidos, y la ruta de su vista 3D (esquema3d).
--   · Cinco fichas nuevas: losa con bloque de telgopor (OF-EST-208), base aislada con chanfles (OF-FUN-005), muro portante
--     de 18 (OF-MAM-107), muro común de 30 (OF-MAM-102) y encuentro de muro portante, viga y piso (OF-FUN-004).
--   · La ficha del cajón hidrófugo, también en OF-AIS-201.
--
-- Los SVG 3D son archivos de public/catalogo/fichas/3d. Generada por scripts/detalles/build.py: no editar a mano.
-- Idempotente. No toca insumos, rendimientos, precios, presupuestos ni APU de empresas.
-- Reversión: supabase/rollback/20261226120100_revertir_fichas_detalles_constructivos.sql
-- =============================================================================

BEGIN;
"""]
    for k, d in FICHAS.items():
        j = json.dumps(dict(esquemaSvg=SVG[k], esquema3d=ruta3d(k), **d), ensure_ascii=False)
        o.append(f"UPDATE public.master_tasks SET technical_sheet = technical_sheet || $f${j}$f$::jsonb, updated_at = now()\n"
                 f" WHERE organization_id IS NULL AND technical_sheet->>'ficha' = {q(k)};\n")
    for codigo, (_, m) in NUEVAS.items():
        k = m["ficha"]
        j = json.dumps(dict(m, esquemaSvg=SVG[k], esquema3d=ruta3d(k)), ensure_ascii=False)
        o.append(f"UPDATE public.master_tasks SET technical_sheet = $f${j}$f$::jsonb, updated_at = now()\n"
                 f" WHERE organization_id IS NULL AND code = {q(codigo)}\n"
                 f"   AND (technical_sheet IS NULL OR technical_sheet->>'ficha' = {q(k)});\n")
    o.append("""UPDATE public.master_tasks d SET technical_sheet = s.technical_sheet, updated_at = now()
  FROM public.master_tasks s
 WHERE d.organization_id IS NULL AND d.code = 'OF-AIS-201'
   AND (d.technical_sheet IS NULL OR d.technical_sheet->>'ficha' = 'MAM-CAP')
   AND s.organization_id IS NULL AND s.code = 'OF-AIS-001' AND s.technical_sheet->>'ficha' = 'MAM-CAP';

COMMIT;
""")
    escribir(f"supabase/migrations/{MIG}.sql", "\n".join(o))


if __name__ == "__main__":
    imagenes(); catalogo(); migracion()

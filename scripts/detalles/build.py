"""Detalles constructivos, tanda 1: genera los esquemas 2D y 3D de public/catalogo/fichas, los datos de
fichas.json y las migraciones de fichas (con su reversión).

Uso: python3 scripts/detalles/build.py
"""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, HERE)

import cortes, corte_muro_portante, vistas3d, vista3d_muro_portante  # noqa: E402,F401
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

MIG = "20261226120100_fichas_detalles_constructivos"
q = lambda x: "'" + x.replace("'", "''") + "'"
slug = lambda k: k.lower()
ruta3d = lambda k: f"/catalogo/fichas/3d/{slug(k)}.svg"


def escribir(ruta, texto):
    with open(os.path.join(ROOT, ruta), "w", encoding="utf-8") as f:
        f.write(texto)


def imagenes():
    for k in [*FICHAS, "MAM-POR18"]:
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
    m = corte_muro_portante.FICHA
    fichas = [f for f in fichas if f["code"] != m["ficha"]] + [{
        "code": m["ficha"], "slug": slug(m["ficha"]), "title": m["titulo"], "gremio": m["gremio"], "unit": "m²",
        "caption": m["pie"], "has3d": True, "description": m["descripcion"],
        "sections": [{"title": "Datos técnicos", "rows": [[x["label"], x["value"]] for x in m["datosTecnicos"]]},
                     {"title": "Notas de ejecución", "items": m["notas"]}]}]
    escribir(ruta, json.dumps(fichas, ensure_ascii=False, indent=1) + "\n")


def migracion():
    o = [f"""-- =============================================================================
-- Fichas técnicas del catálogo general: detalles constructivos, tanda 1 (organization_id IS NULL)
--
--   · Diez fichas con el esquema, los datos y las notas corregidos, y la ruta de su vista 3D (esquema3d).
--   · Ficha nueva MAM-POR18 en OF-MAM-107 y la del cajón hidrófugo también en OF-AIS-201.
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
    m = corte_muro_portante.FICHA
    j = json.dumps(dict(m, esquemaSvg=SVG["MAM-POR18"], esquema3d=ruta3d("MAM-POR18")), ensure_ascii=False)
    o.append(f"UPDATE public.master_tasks SET technical_sheet = $f${j}$f$::jsonb, updated_at = now()\n"
             " WHERE organization_id IS NULL AND code = 'OF-MAM-107'\n"
             "   AND (technical_sheet IS NULL OR technical_sheet->>'ficha' = 'MAM-POR18');\n")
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

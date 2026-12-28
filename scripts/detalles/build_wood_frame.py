"""Detalles constructivos de wood frame: genera los cortes y las vistas 3D de public/catalogo/fichas, los datos de
fichas.json y la migración de las dos tareas de madera que ya están en el catálogo.

Uso: python3 scripts/detalles/build_wood_frame.py
"""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, HERE)

import cortes_wood_frame, vistas3d_wood_frame  # noqa: E402,F401
from corte_base import SVG  # noqa: E402
from motor3d import SVG3D  # noqa: E402

REF = "Detalle orientativo. Escuadrías, clavado, anclajes y uniones según cálculo estructural; caños según proyecto sanitario."
CABA = "No aceptado en la Ciudad de Buenos Aires: su Código de Edificación exige materiales incombustibles en estructura y muros (art. 3.9.9.1). Solo podría usarse como solución alternativa, si la autoridad la aprueba."
CORTE, PLANTA, VISTA = (f"{x}. Esquema ilustrativo, sin escala." for x in ("Corte", "Planta", "Vista"))


def ficha(unidad, titulo, pie, descripcion, datos, notas):
    return dict(unidad=unidad, titulo=titulo, pie=pie, descripcion=descripcion, datos=datos, notas=[CABA, *notas])


FICHAS = {
    "WF-BAS": ficha("ml", "Wood frame: apoyo del muro en la platea", CORTE,
        "Encuentro del muro de madera con la platea. La madera queda lejos del agua: solera preservada sobre una banda aislante, revestimiento ventilado y vereda más baja.",
        [("Altura sobre el terreno", "20 cm o más"), ("Altura sobre la vereda", "5 cm o más"), ("Solera inferior", "madera preservada para su clase de uso"), ("Vereda", "2 % hacia afuera")],
        ["La barrera de agua y viento monta por fuera de la babeta.", "Los anclajes de tracción van en los extremos del muro y al lado de los vanos, según cálculo.", "Los herrajes y clavos en contacto con madera preservada tienen que ser compatibles con el tratamiento.", "El film bajo la platea sigue por debajo del borde, con solapes y pases sellados."]),
    "WF-PAN": ficha("m²", "Bastidor de wood frame con ventana", VISTA,
        "Estructura del muro: montantes de madera entre soleras, dintel sobre el vano y placa OSB que rigidiza.",
        [("Separación de montantes", "40 cm a eje"), ("Clavado de la placa OSB", "15 cm en bordes y 30 cm en el medio, o según cálculo"), ("Junta entre placas", "3 mm, siempre con madera detrás"), ("Dintel y escuadrías", "según cálculo")],
        ["Las juntas de las dos soleras superiores van desfasadas.", "Los montantes cortos sostienen el dintel; al costado va uno entero.", "Los montantes de arriba y abajo del vano siguen la misma modulación.", "La solera que apoya en hormigón es de madera preservada.", "La placa OSB, la aislación y el emplacado se presupuestan aparte."]),
    "WF-ESQ": ficha("ml", "Wood frame: esquina exterior", PLANTA,
        "Unión de dos muros exteriores. El montante girado da apoyo a la placa de yeso y deja lugar para la aislación en el rincón.",
        [("Aislación", "lana de vidrio de 90 mm"), ("Cámara ventilada", "listones de 2 cm"), ("Unión entre muros", "según cálculo")],
        ["Rellená el hueco de la esquina con lana antes de cerrar con la placa.", "La barrera de agua dobla la esquina sin cortarse; el solape va lejos del vértice.", "El esquinero no cierra la cámara de aire."]),
    "WF-TAB": ficha("ml", "Wood frame: tabique contra muro exterior", PLANTA,
        "Encuentro de un tabique interior no portante con el muro exterior. La membrana interior pasa entera por detrás.",
        [("Respaldo", "tirante de 2×6 de plano"), ("Aislación acústica", "lana dentro del tabique")],
        ["Colocá la membrana interior antes de levantar el tabique.", "El respaldo recibe el tabique y los bordes de las dos placas de yeso.", "Si el tabique recibe carga, necesita cálculo."]),
    "WF-VEN": ficha("ml", "Wood frame: dintel y alféizar de ventana", CORTE,
        "Ventana en muro de madera. Abajo lleva una bandeja que saca hacia afuera el agua que pueda filtrar; arriba, una babeta con goterón.",
        [("Bandeja", "5 % hacia afuera, con reborde interior"), ("Banda en las jambas", "sube 15 cm"), ("Alféizar metálico", "10 %, con goterón y retornos laterales")],
        ["La banda de abajo monta sobre la barrera; la barrera de arriba monta sobre la babeta.", "No selles el borde inferior exterior: por ahí drena la bandeja.", "El sellado de aire es continuo y va del lado interior.", "Usá espuma de baja expansión para no deformar el marco."]),
    "WF-ENT": ficha("m²", "Entrepiso de madera sobre muro de wood frame", CORTE,
        "Las vigas apoyan en la doble solera del muro de abajo y el muro de arriba se arma sobre la placa del entrepiso.",
        [("Vigas", "alto, separación y luz según cálculo"), ("Placa", "OSB de 18 mm, pegada y clavada"), ("Apoyo de la viga", "según cálculo"), ("Unión entre plantas", "flejes, según cálculo")],
        ["Los montantes de arriba van alineados con las vigas y los montantes de abajo.", "La banda de transición une las membranas interiores de las dos plantas y tiene que dejar pasar el vapor.", "Poné lana contra la viga de borde, entre las vigas.", "El piso, el cielorraso y la aislación se presupuestan aparte."]),
    "WF-TEC": ficha("ml", "Wood frame: muro, techo de chapa y alero", CORTE,
        "Apoyo del techo de madera en el muro, con cámara ventilada bajo la chapa y babeta que descarga en la canaleta.",
        [("Tirantes", "según cálculo"), ("Cámara bajo la chapa", "entrada en el alero, salida en la cumbrera"), ("Fijación al muro", "conectores, según cálculo de viento")],
        ["Los listones van a favor de la pendiente, para que corran el agua y el aire.", "La babeta de alero va debajo de la barrera y termina dentro de la canaleta.", "La entrada de aire lleva malla contra insectos.", "Las membranas interiores del muro y del techo se unen selladas.", "Trabajo en altura: arnés y línea de vida."]),
    "WF-HUM": ficha("m²", "Wood frame: muro en ducha", CORTE,
        "Muro de madera en zona húmeda. La impermeabilización es continua entre pared, piso y desagüe.",
        [("Placa", "cementicia"), ("Pendiente del piso", "2 % hacia la rejilla"), ("Impermeabilización", "en toda la ducha, hasta 2 m o más")],
        ["La placa verde resiste la humedad, pero no es impermeable.", "Reforzá el rincón con banda y sellalo con sellador flexible, sin pastina.", "Cada pase de cañería lleva manguito sellado.", "Protegé con chapa los caños que pasan cerca del borde del montante.", "El desagüe lleva brida unida a la impermeabilización."]),
    "WF-BAN": ficha("u", "Baño en wood frame sobre platea", CORTE,
        "Baño completo con el muro sanitario a la vista: refuerzos, agua, desagües, ventilación y capas del piso.",
        [("Muro técnico", "2×6, no portante"), ("Primario", "Ø 110, pendiente de 1:60 a 1:20"), ("Lavatorio", "Ø 40 hasta 3 m de largo"), ("Salida de la pileta de patio", "Ø 63"), ("Impermeabilización fuera de la ducha", "sube 15 cm o más")],
        ["El caño de 110 no entra en un muro de 2×4.", "La ventilación va en un vano sin cañerías de agua y sigue hasta el exterior.", "Dejá colocados los tacos para grifería, ducha y lavatorio antes de cerrar.", "Agua caliente a la izquierda y fría a la derecha.", "Sellá el film en cada caño que atraviesa la platea."]),
    "WF-BPA": ficha("u", "Baño en wood frame en planta alta", CORTE,
        "Los desagües corren entre las vigas y la bajada va en un conducto técnico al lado del muro portante. No se corta ninguna solera ni viga.",
        [("Ramal del inodoro", "Ø 110, 2 % de pendiente, entre vigas"), ("Desagüe de la ducha", "Ø 63, con ramal Y a 45°"), ("Bajada", "Ø 110, en conducto técnico"), ("Pendiente del piso", "2 % hacia la rejilla")],
        ["Las vigas van perpendiculares al muro sanitario.", "Una manta separa la carpeta de la placa OSB.", "Sellá los pases entre plantas con un sistema de protección al fuego.", "Forrá la bajada con lana para bajar el ruido.", "Dejá un registro en el cielorraso de abajo.", "El hueco del entrepiso y el peso de la carpeta entran en el cálculo."]),
}

# Tareas del catálogo general que ya existen → ficha. Las demás fichas esperan sus tareas (módulo wood frame).
TAREAS = {"OF-EST-228": "WF-PAN", "OF-EST-211": "WF-ENT"}
MIG = "20261226140000_fichas_wood_frame"


def escribir(ruta, texto):
    with open(os.path.join(ROOT, ruta), "w", encoding="utf-8") as f:
        f.write(texto)


def imagenes():
    for k in FICHAS:
        escribir(f"public/catalogo/fichas/{k.lower()}.svg", SVG[k])
        escribir(f"public/catalogo/fichas/3d/{k.lower()}.svg", SVG3D[k])


def catalogo():
    ruta = "src/features/catalog-media/fichas.json"
    fichas = json.load(open(os.path.join(ROOT, ruta), encoding="utf-8"))
    fichas = [f for f in fichas if f["code"] not in FICHAS] + [{
        "code": k, "slug": k.lower(), "title": m["titulo"], "gremio": "Construcción en madera", "unit": m["unidad"], "caption": m["pie"],
        "has3d": True, "description": m["descripcion"],
        "sections": [{"title": "Datos técnicos", "rows": [list(x) for x in m["datos"]]}, {"title": "Notas de ejecución", "items": m["notas"]}]} for k, m in FICHAS.items()]
    escribir(ruta, json.dumps(fichas, ensure_ascii=False, indent=1) + "\n")


def migracion():
    o = ["""-- =============================================================================
-- Fichas técnicas de las tareas de madera del catálogo general (organization_id IS NULL)
--
--   · OF-EST-228 Estructura de wood frame para muros: ficha WF-PAN, bastidor con ventana.
--   · OF-EST-211 Entrepiso de madera: ficha WF-ENT, entrepiso sobre muro.
--
-- Aplicar después de 20261226130000_corregir_apu_madera: el dibujo muestra los insumos corregidos por esa migración.
-- Generada por scripts/detalles/build_wood_frame.py: no editar a mano. Idempotente. No pisa una ficha distinta.
-- No toca insumos, rendimientos, precios, presupuestos ni APU de empresas.
-- Reversión: supabase/rollback/20261226140000_revertir_fichas_wood_frame.sql
-- =============================================================================

BEGIN;
"""]
    for codigo, k in TAREAS.items():
        m = FICHAS[k]
        j = json.dumps(dict(version=1, ficha=k, gremio="Construcción en madera", titulo=m["titulo"], descripcion=m["descripcion"], pie=m["pie"],
                            datosTecnicos=[dict(label=a, value=b) for a, b in m["datos"]], notas=m["notas"], fuente=REF, relacionadas=[],
                            esquemaSvg=SVG[k], esquema3d=f"/catalogo/fichas/3d/{k.lower()}.svg"), ensure_ascii=False)
        o.append(f"UPDATE public.master_tasks SET technical_sheet = $f${j}$f$::jsonb, updated_at = now()\n"
                 f" WHERE organization_id IS NULL AND code = '{codigo}'\n"
                 f"   AND (technical_sheet IS NULL OR technical_sheet->>'ficha' = '{k}');\n")
    o.append("COMMIT;\n")
    escribir(f"supabase/migrations/{MIG}.sql", "\n".join(o))


if __name__ == "__main__":
    imagenes(); catalogo(); migracion()

/** Explicaciones para quien no es del rubro: qué es cada opción, en una línea. */
export const OPTION_HELP: Record<string, Record<number, string>> = {
  sis: {
    1: 'Columnas, vigas y losas de hormigón sostienen la casa. Los ladrillos solo cierran.',
    2: 'Las mismas paredes sostienen el techo. No lleva columnas.',
    3: 'Un esqueleto de perfiles de acero liviano, con placas de los dos lados. Es obra en seco.',
  },
  fun: {
    1: 'Un «pie» de hormigón debajo de cada columna, unidos por vigas.',
    2: 'Una franja continua de hormigón debajo de las paredes.',
    3: 'Una losa de hormigón que apoya toda la casa sobre el terreno.',
    4: 'Columnas enterradas que buscan suelo firme más abajo.',
  },
  mext: {
    1: 'El más usado para cerrar. No sostiene la casa.', 2: 'Ladrillo reforzado, pensado para sostener.',
    3: 'Ladrillo macizo, pared gruesa.', 4: 'Ladrillo macizo, pared fina.',
    5: 'Bloque gris, rápido de levantar.', 6: 'Queda a la vista: no se revoca ni se pinta.',
  },
  mint: {
    1: 'Tipo Durlock: perfiles y placas atornilladas. Limpio y rápido.', 2: 'Pared de ladrillo de unos 15 cm terminada.',
    3: 'Pared de ladrillo más fina, de unos 10 cm.', 4: 'Ladrillo macizo, más pesada y firme.',
  },
  tcu: {
    1: 'Techo plano con rollos impermeables soldados.', 2: 'Techo plano con impermeabilizante aplicado como pintura.',
    3: 'Techo inclinado, liviano y económico.', 4: 'Techo inclinado con la teja colorada clásica.',
    5: 'Techo inclinado con tejas planas de cemento.', 6: 'Chapa con aislante en el medio, ya armada.',
  },
  est: { 1: 'Armazón de acero liviano.', 2: 'Tirantes de madera, pueden quedar a la vista.' },
  los: { 1: 'Viguetas y bloques con hormigón arriba. Es la más usada en casas.', 2: 'Hormigón macizo con hierros. Lleva más encofrado.', 3: 'Como la de viguetas, con bloques de telgopor: más liviana. Abajo lleva cielorraso suspendido.' },
  tex: { 1: 'Pared lisa, pintada.', 2: 'Con relieve y color propio: no se pinta.', 3: 'Imita bloques de piedra.', 4: 'Una sola capa con color, aplicada a máquina.' },
  tes: { 1: 'Aislante por fuera con terminación con relieve.', 2: 'Placas grises de cemento, pintadas.', 3: 'Tablas de cemento que imitan madera.' },
  tin: { 1: 'El clásico, a la cal.', 2: 'Terminación bien lisa sobre revoque grueso.', 3: 'Todo de yeso: liso y más rápido.' },
  tp: {
    1: 'Resistente y económico.', 2: 'Más duro y absorbe menos.', 3: 'Piezas de 60 x 120 cm, pocas juntas.', 4: 'Tablas encastradas, símil madera.',
    6: 'Tablas encastradas que resisten el agua.', 7: 'Madera natural, se pule y se plastifica.', 8: 'Baldosas que se pulen en obra.',
  },
  tr: { 1: 'Azulejo tradicional.', 2: 'Piezas más grandes y duras.', 3: 'Piecitas de vidrio de 2 x 2 cm.' },
  tci: { 1: 'Revoque directo sobre la losa.', 3: 'Placas colgadas: tapan caños y cables.', 4: 'Placas sueltas sobre una grilla, fáciles de levantar.', 5: 'Tablas de madera.' },
  tv: { 1: 'Vidrio simple.', 2: 'Doble vidrio: menos ruido y menos frío.', 3: 'La que más aísla, con doble vidrio.' },
  cor: { 0: 'Solo la ventana.', 1: 'Persiana de plástico.', 2: 'Persiana metálica, más segura.' },
  gas: { 1: 'Hay red en la calle.', 2: 'Con garrafas o tubos.', 3: 'Todo eléctrico.' },
  tac: { 0: 'No se cambia.', 1: 'Tanque que calienta con resistencia.', 2: 'Tanque que calienta con llama.', 3: 'Calienta al abrir la canilla.', 4: 'Calienta con el sol, en el techo.' },
  cal: { 0: '', 1: 'Una estufa a gas por ambiente, con salida al exterior.', 2: 'Una caldera calienta agua para los radiadores.', 3: 'Caños de agua caliente debajo del piso.' },
  aa: { 0: '', 1: 'Se dejan los caños y desagües listos.', 2: 'Incluye los equipos colocados.' },
  pl: { 1: 'Todo al mismo nivel.', 2: 'Suma escalera, baranda y andamio.' },
  ubic: { 1: 'Lleva fundaciones y contrapiso.', 2: 'Apoya sobre la losa que ya está.' },
};

/** Ayuda de los campos, cuando el nombre solo no alcanza. */
export const FIELD_HELP: Record<string, string> = {
  sup: 'Todo lo que tiene techo, sumando las plantas.',
  fr: 'El ancho de la casa mirándola desde la calle.',
  fo: 'Cuánto se mete la casa hacia el fondo del terreno.',
  h: 'Desde el piso hasta el techo, por dentro.',
  apoyo: 'El tramo de pared que ya existe. Ahí no se levanta muro nuevo.',
  sis: 'Es lo que sostiene la casa. Si no sabés, dejá el que viene marcado.',
  fun: 'Lo que va enterrado y apoya la casa en el terreno.',
  los: 'El «piso de hormigón» que hace de techo o separa las plantas.',
  tin: 'La capa que cubre el ladrillo por dentro, antes de pintar.',
  per: 'La suma de todos los lados de la casa.',
  lint: 'El largo de todas las paredes de adentro, puestas una al lado de la otra.',
  sven: 'Ancho por alto de cada ventana, todas sumadas.',
  mdem: 'El largo de las paredes que se tiran abajo.',
  mnue: 'El largo de las paredes que se agregan.',
  ta: 'El ancho del lote sobre la calle.',
  tl: 'El largo del lote, de la calle al fondo.',
};

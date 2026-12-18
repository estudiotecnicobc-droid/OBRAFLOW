import { describe, expect, it } from 'vitest';
import { fallbackPurchaseQty } from '../engine/chandias';

describe('fallbackPurchaseQty', () => {
  it('hormigón en múltiplos de 0,5 m³, igual que la compra sugerida', () => {
    expect(fallbackPurchaseQty('Hormigón elaborado H-21', 9.0792, 'm3')).toBe(9.5);
    expect(fallbackPurchaseQty('Hormigón elaborado H-21', 5.04, 'm3')).toBe(5.5);
    expect(fallbackPurchaseQty('Hormigón elaborado H-21', 5, 'm3')).toBe(5);
  });
  it('piezas por unidad: entero hacia arriba', () => {
    expect(fallbackPurchaseQty('Ladrillo cerámico hueco 18x18x33', 739.368, 'un')).toBe(740);
    expect(fallbackPurchaseQty('Ladrillo cerámico hueco 18x18x33', 704, 'u')).toBe(704);
  });
  it('el resto se compra exacto', () => {
    expect(fallbackPurchaseQty('Arena gruesa', 1.2474, 'm3')).toBe(1.2474);
  });
});

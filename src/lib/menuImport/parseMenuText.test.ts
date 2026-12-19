import { parseMenuText } from './parseMenuText';

describe('parseMenuText', () => {
  it('parses WhatsApp-style Ghana menu text with categories, GH₵ prices, and descriptions', () => {
    const raw = [
      'MAINS',
      'Jollof with Grilled Chicken - GH₵ 65',
      'Smoky party jollof served with shito and coleslaw',
      'Waakye Special — GHS 45.50',
      'Banku & Grilled Tilapia: 120',
      '',
      'DRINKS:',
      'Chilled Sobolo 15',
      'Fresh Pineapple Ginger - 20 cedis',
    ].join('\n');

    const result = parseMenuText(raw);
    expect(result.items).toHaveLength(5);
    expect(result.items[0]).toMatchObject({
      categoryName: 'Mains',
      name: 'Jollof with Grilled Chicken',
      description: 'Smoky party jollof served with shito and coleslaw',
      pricePesewas: 6500,
      confidence: 'high',
      flagReason: null,
    });
    expect(result.items[1]).toMatchObject({
      categoryName: 'Mains',
      name: 'Waakye Special',
      pricePesewas: 4550,
    });
    expect(result.items[2]).toMatchObject({
      categoryName: 'Mains',
      name: 'Banku & Grilled Tilapia',
      pricePesewas: 12000,
    });
    expect(result.items[3]).toMatchObject({
      categoryName: 'Drinks',
      name: 'Chilled Sobolo',
      pricePesewas: 1500,
    });
    expect(result.items[4]).toMatchObject({
      categoryName: 'Drinks',
      name: 'Fresh Pineapple Ginger',
      pricePesewas: 2000,
    });
  });

  it('flags items with missing or unreadable prices as low confidence instead of inventing zero', () => {
    const raw = ['GRILLS', 'Whole Red Snapper - Market price', 'Pork Chops - 95'].join('\n');

    const result = parseMenuText(raw);
    expect(result.items).toHaveLength(2);
    expect(result.items[0]).toMatchObject({
      name: 'Whole Red Snapper',
      pricePesewas: null,
      confidence: 'low',
    });
    expect(result.items[0]?.flagReason).toBeTruthy();
    expect(result.items[1]).toMatchObject({
      name: 'Pork Chops',
      pricePesewas: 9500,
      confidence: 'high',
    });
  });

  it('parses deterministic CSV menus with quoted descriptions and decimal prices', () => {
    const csv = [
      'Category,Name,Price,Description',
      'Rice Dishes,Fried Rice & Chicken,58,"Stir-fried rice, crispy chicken, shito"',
      'Sides,Kelewele,25.50,Spiced fried plantain with groundnuts',
    ].join('\n');

    const result = parseMenuText(csv);
    expect(result.format).toBe('csv');
    expect(result.items).toHaveLength(2);
    expect(result.items[0]).toMatchObject({
      categoryName: 'Rice Dishes',
      name: 'Fried Rice & Chicken',
      pricePesewas: 5800,
      description: 'Stir-fried rice, crispy chicken, shito',
      confidence: 'high',
    });
    expect(result.items[1]).toMatchObject({
      categoryName: 'Sides',
      name: 'Kelewele',
      pricePesewas: 2550,
    });
  });

  it('returns an empty list for blank input', () => {
    expect(parseMenuText('   \n\n  ').items).toEqual([]);
  });
});

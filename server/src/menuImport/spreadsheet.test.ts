import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { looksLikeCsvMenu, parseCsvMenu, parseDocxMenu, parseXlsxMenu } from './spreadsheet.ts';
import { parsePlainTextMenu } from './textParser.ts';

/** Builds a minimal valid uncompressed/deflated ZIP buffer for testing XLSX and DOCX parsers. */
function makeZip(entries: { name: string; data: string }[]): Uint8Array {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const rawBuf = Buffer.from(entry.data, 'utf8');
    const compBuf = deflateRawSync(rawBuf);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt32LE(compBuf.length, 18);
    local.writeUInt32LE(rawBuf.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, nameBuf, compBuf);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(compBuf.length, 20);
    central.writeUInt32LE(rawBuf.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBuf);

    offset += local.length + nameBuf.length + compBuf.length;
  }

  const centralBuf = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);

  return new Uint8Array(Buffer.concat([...locals, centralBuf, eocd]));
}

test('parseCsvMenu parses quoted fields, header aliases, Ghana prices and flags missing prices', () => {
  const csv = [
    'Section,Dish Name,Description,Price (GHS)',
    'Mains,"Jollof & Chicken","Smoky party jollof, plantain & shito",GH₵65.50',
    'Mains,Banku & Tilapia,Whole grilled tilapia,',
    'Drinks,Sobolo,Chilled hibiscus with ginger,15',
  ].join('\n');

  const items = parseCsvMenu(csv, 'menu.csv');
  assert.equal(items.length, 3);
  assert.deepEqual(items[0], {
    categoryName: 'Mains',
    name: 'Jollof & Chicken',
    description: 'Smoky party jollof, plantain & shito',
    pricePesewas: 6550,
    confidence: 'high',
    flagReason: null,
    sourceRef: 'menu.csv',
  });
  assert.equal(items[1]?.pricePesewas, null);
  assert.equal(items[1]?.confidence, 'low');
  assert.ok(items[1]?.flagReason);
  assert.equal(items[2]?.categoryName, 'Drinks');
  assert.equal(items[2]?.pricePesewas, 1500);
});

test('parseXlsxMenu reads shared strings and sheet rows from an XLSX archive', () => {
  const xlsx = makeZip([
    {
      name: 'xl/sharedStrings.xml',
      data: `<sst><si><t>Category</t></si><si><t>Name</t></si><si><t>Price</t></si><si><t>Mains</t></si><si><t>Waakye Special</t></si></sst>`,
    },
    {
      name: 'xl/worksheets/sheet1.xml',
      data: `<worksheet><sheetData>
        <row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c></row>
        <row r="2"><c r="A2" t="s"><v>3</v></c><c r="B2" t="s"><v>4</v></c><c r="C2"><v>45</v></c></row>
      </sheetData></worksheet>`,
    },
  ]);

  const items = parseXlsxMenu(xlsx, 'menu.xlsx');
  assert.equal(items.length, 1);
  assert.equal(items[0]?.categoryName, 'Mains');
  assert.equal(items[0]?.name, 'Waakye Special');
  assert.equal(items[0]?.pricePesewas, 4500);
});

test('parseDocxMenu extracts paragraphs from word/document.xml and parses dishes', () => {
  const docx = makeZip([
    {
      name: 'word/document.xml',
      data: `<w:document><w:body>
        <w:p><w:r><w:t>MAINS</w:t></w:r></w:p>
        <w:p><w:r><w:t>Jollof &amp; Chicken - GHS 65</w:t></w:r></w:p>
        <w:p><w:r><w:t>Sobolo - GHS 15</w:t></w:r></w:p>
      </w:body></w:document>`,
    },
  ]);

  const items = parseDocxMenu(docx, 'menu.docx');
  assert.equal(items.length, 2);
  assert.equal(items[0]?.name, 'Jollof & Chicken');
  assert.equal(items[0]?.pricePesewas, 6500);
  assert.equal(items[1]?.name, 'Sobolo');
  assert.equal(items[1]?.pricePesewas, 1500);
});

test('parsePlainTextMenu flags TBD and Market Price lines as missing prices without attaching them as descriptions', () => {
  const items = parsePlainTextMenu(
    'SPECIALS\nRed Red Special - GH₵ 48\nCrispy Yam Balls - TBD\nLobster Tail - Market Price',
  );
  assert.equal(items.length, 3);
  assert.equal(items[0]?.name, 'Red Red Special');
  assert.equal(items[0]?.description, null);
  assert.equal(items[0]?.pricePesewas, 4800);
  assert.equal(items[1]?.name, 'Crispy Yam Balls');
  assert.equal(items[1]?.pricePesewas, null);
  assert.equal(items[1]?.confidence, 'low');
  assert.equal(items[2]?.name, 'Lobster Tail');
  assert.equal(items[2]?.pricePesewas, null);
});

test('parsePlainTextMenu reads split-line website dishes, bullets and comma prices', () => {
  const text = [
    'MAINS',
    'Jollof & Chicken',
    'GH₵ 65',
    'Banku & Tilapia',
    'Whole grilled tilapia with pepper sauce',
    'GHS 95.50',
    '1. Waakye Special, 45',
    '• Chilled Sobolo - 15',
  ].join('\n');

  const items = parsePlainTextMenu(text, 'https://bistro.example.com/menu');
  assert.equal(items.length, 4);
  assert.equal(items[0]?.categoryName, 'MAINS');
  assert.equal(items[0]?.name, 'Jollof & Chicken');
  assert.equal(items[0]?.pricePesewas, 6500);
  assert.equal(items[1]?.name, 'Banku & Tilapia');
  assert.equal(items[1]?.description, 'Whole grilled tilapia with pepper sauce');
  assert.equal(items[1]?.pricePesewas, 9550);
  assert.equal(items[2]?.name, 'Waakye Special');
  assert.equal(items[2]?.pricePesewas, 4500);
  assert.equal(items[3]?.name, 'Chilled Sobolo');
  assert.equal(items[3]?.pricePesewas, 1500);
});

test('looksLikeCsvMenu identifies quick-manual CSV text and ignores plain menu lists', () => {
  const manualCsv = 'Category,Name,Price\n"Mains","Jollof & Chicken",65\n"Drinks","Sobolo",15';
  assert.equal(looksLikeCsvMenu(manualCsv), true);
  assert.equal(looksLikeCsvMenu('MAINS\nJollof & Chicken - 65\nWaakye - 45'), false);
});

test('parsePlainTextMenu in strict website mode ignores UI chrome, icons, years, phone numbers and cart badges', () => {
  const junk = [
    'PLATO Menu | Shawarma, Burgers, Pizza & More',
    'location_on  Loading..  keyboard_arrow_down',
    'arrow_back',
    'search  shopping_cart  person',
    'Cart',
    '0',
    'Working hours',
    '11:00 AM - 05:00 AM',
    'Phone Number',
    '+2348039999391',
    'Copyright PLATO 2026',
    'Naijilla Beef',
    'watch',
    '20',
    'Don Shawarma',
    'schedule',
    '15',
  ].join('\n');

  const items = parsePlainTextMenu(junk, 'https://orderplato.example.com/menu', { strict: true });
  assert.equal(items.length, 0);
});

test('parsePlainTextMenu reads multi-currency prices and strips glued Material icon ligatures', () => {
  const pasted = [
    'DRINKS',
    'Gatorade Zero.  ₦ 6,500add_2',
    'Salty Matcha  ₦ 7,500add_2',
    'BURGER BAR',
    'Classic Smash Burger - $12.50',
    'Jollof & Chicken - GH₵ 65',
    'arrow_back',
    'location_on Loading.. keyboard_arrow_down',
  ].join('\n');

  const items = parsePlainTextMenu(pasted, 'Pasted text');
  assert.equal(items.length, 4);
  assert.equal(items[0]?.name, 'Gatorade Zero');
  assert.equal(items[0]?.pricePesewas, 650000);
  assert.equal(items[1]?.name, 'Salty Matcha');
  assert.equal(items[1]?.pricePesewas, 750000);
  assert.equal(items[2]?.name, 'Classic Smash Burger');
  assert.equal(items[2]?.pricePesewas, 1250);
  assert.equal(items[3]?.name, 'Jollof & Chicken');
  assert.equal(items[3]?.pricePesewas, 6500);
});

test('parseCsvMenu extracts dietary tags and normalizes allergen columns', () => {
  const csv = [
    'Category,Dish,Description,Price,Dietary,Allergens',
    'Mains,Groundnut Soup,"Rich peanut stew with chicken",75,"spicy, halal","Peanuts, Tree Nuts, Milk"',
    'Mains,Banku & Tilapia,"Grilled tilapia with pepper",95,gluten-free,"Fish; Coconut"',
  ].join('\n');

  const items = parseCsvMenu(csv, 'menu.csv');
  assert.equal(items.length, 2);
  assert.deepEqual(items[0]?.dietary, ['spicy', 'halal']);
  assert.deepEqual(items[0]?.allergens, ['peanuts', 'tree_nuts', 'milk']);
  assert.deepEqual(items[1]?.dietary, ['gluten_free']);
  assert.deepEqual(items[1]?.allergens, ['fish', 'Coconut']);
});

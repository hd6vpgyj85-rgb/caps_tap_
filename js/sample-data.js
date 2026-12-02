const SAMPLE_CATEGORIES = [
  { id: 'sample-cap', slug: 'gorras', name: 'Gorras', icon: 'cap', sort_order: 1 },
  { id: 'sample-shirt', slug: 'playeras', name: 'Playeras', icon: 'shirt', sort_order: 2 },
  { id: 'sample-hoodie', slug: 'hoodies', name: 'Hoodies', icon: 'hoodie', sort_order: 3 },
  { id: 'sample-sandal', slug: 'crocs', name: 'Crocs', icon: 'sandal', sort_order: 4 },
];

const SAMPLE_PRODUCTS = [
  { id: 'sample-p1', name: 'Gorra Snapback Negra', description: 'Gorra ajustable bordada, estilo urbano.', price: 399, compare_at_price: 449, stock: 12, brand: 'Caps Tap', sizes: [], levels: [], images: [], category_id: 'sample-cap', featured: true, in_stock: true, sort_order: 1, sample: true },
  { id: 'sample-p2', name: 'Gorra Trucker Blanca', description: 'Gorra trucker con malla trasera.', price: 399, compare_at_price: null, stock: 8, brand: 'Caps Tap', sizes: [], levels: [], images: [], category_id: 'sample-cap', featured: false, in_stock: true, sort_order: 2, sample: true },
  { id: 'sample-p3', name: 'Playera Oversize Negra', description: 'Playera 100% algodón, corte oversize.', price: 329, compare_at_price: null, stock: 15, brand: 'Caps Tap', sizes: ['S', 'M', 'L', 'XL'], levels: [], images: [], category_id: 'sample-shirt', featured: true, in_stock: true, sort_order: 1, sample: true },
  { id: 'sample-p4', name: 'Playera Estampada', description: 'Playera con estampado frontal.', price: 349, compare_at_price: null, stock: 0, brand: 'Caps Tap', sizes: ['S', 'M', 'L'], levels: [], images: [], category_id: 'sample-shirt', featured: false, in_stock: true, sort_order: 2, sample: true },
  { id: 'sample-p5', name: 'Hoodie Gris Jaspe', description: 'Hoodie con bolsillo canguro y gorro ajustable.', price: 599, compare_at_price: 699, stock: 3, brand: 'Caps Tap', sizes: ['M', 'L', 'XL'], levels: [], images: [], category_id: 'sample-hoodie', featured: true, in_stock: true, sort_order: 1, sample: true },
  { id: 'sample-p6', name: 'Hoodie Negro Básico', description: 'Hoodie unisex, algodón perchado.', price: 649, compare_at_price: null, stock: 10, brand: 'Caps Tap', sizes: ['S', 'M', 'L', 'XL'], levels: [], images: [], category_id: 'sample-hoodie', featured: false, in_stock: true, sort_order: 2, sample: true },
  { id: 'sample-p7', name: 'Crocs Clásicos Negros', description: 'Crocs originales, ligeros y resistentes al agua.', price: 799, compare_at_price: null, stock: 6, brand: 'Caps Tap', sizes: ['35', '37', '39', '41'], levels: [], images: [], category_id: 'sample-sandal', featured: true, in_stock: true, sort_order: 1, sample: true },
  { id: 'sample-p8', name: 'Crocs Edición Charms', description: 'Crocs con charms decorativos incluidos.', price: 849, compare_at_price: null, stock: 9, brand: 'Caps Tap', sizes: ['36', '38', '40'], levels: [], images: [], category_id: 'sample-sandal', featured: false, in_stock: true, sort_order: 2, sample: true },
];

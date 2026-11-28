export interface CatalogSeedItem {
  name: string;
  size: string;
  category: string;
  bundle_size: number;
  cost_price: number;
  unit_price: number;
  mrp: number;
  current_stock: number;
  min_stock_alert: number;
}

export const INITIAL_CATALOG: CatalogSeedItem[] = [
  { name: "Kheer Malai Family", size: "Family Pack", category: "Biscuits & Cookies", bundle_size: 12, cost_price: 90, unit_price: 100, mrp: 115, current_stock: 120, min_stock_alert: 36 },
  { name: "Horlicks Family Red", size: "Family Pack", category: "Biscuits & Cookies", bundle_size: 12, cost_price: 95, unit_price: 105, mrp: 120, current_stock: 120, min_stock_alert: 36 },
  { name: "Brown Cookie Family", size: "Family Pack", category: "Biscuits & Cookies", bundle_size: 12, cost_price: 85, unit_price: 95, mrp: 110, current_stock: 120, min_stock_alert: 36 },
  { name: "Romancio Box", size: "Box", category: "Biscuits & Cookies", bundle_size: 12, cost_price: 110, unit_price: 125, mrp: 140, current_stock: 96, min_stock_alert: 24 },
  { name: "Royal Marie Family", size: "Family Pack", category: "Biscuits & Cookies", bundle_size: 12, cost_price: 80, unit_price: 90, mrp: 105, current_stock: 120, min_stock_alert: 36 },
  { name: "Sugar Bite Family", size: "Family Pack", category: "Biscuits & Cookies", bundle_size: 12, cost_price: 78, unit_price: 88, mrp: 100, current_stock: 120, min_stock_alert: 36 },
  { name: "Mi. Cookie Mini", size: "Mini Pack", category: "Biscuits & Cookies", bundle_size: 24, cost_price: 16, unit_price: 18, mrp: 20, current_stock: 240, min_stock_alert: 72 },
  { name: "Mi. Energy Mini", size: "Mini Pack", category: "Biscuits & Cookies", bundle_size: 24, cost_price: 16, unit_price: 18, mrp: 20, current_stock: 240, min_stock_alert: 72 },
  { name: "Kheermalai Mini", size: "Mini Pack", category: "Biscuits & Cookies", bundle_size: 24, cost_price: 17, unit_price: 19, mrp: 22, current_stock: 240, min_stock_alert: 72 },
  { name: "Lemon Chocolate Mini", size: "Mini Pack", category: "Biscuits & Cookies", bundle_size: 24, cost_price: 16, unit_price: 18, mrp: 20, current_stock: 240, min_stock_alert: 72 },
  { name: "Choco Sweet Toast Mini", size: "Mini Pack", category: "Biscuits & Cookies", bundle_size: 24, cost_price: 17, unit_price: 19, mrp: 22, current_stock: 240, min_stock_alert: 72 },
  { name: "Butter Naty Economy", size: "Economy", category: "Biscuits & Cookies", bundle_size: 24, cost_price: 24, unit_price: 27, mrp: 30, current_stock: 192, min_stock_alert: 48 },
  { name: "Sugar Free Standard 50 Takar", size: "Standard", category: "Biscuits & Cookies", bundle_size: 24, cost_price: 41, unit_price: 45, mrp: 50, current_stock: 192, min_stock_alert: 48 },
  { name: "White Digestive", size: "Standard", category: "Biscuits & Cookies", bundle_size: 24, cost_price: 42, unit_price: 46, mrp: 52, current_stock: 168, min_stock_alert: 48 },
  { name: "Digestive Plain", size: "Standard", category: "Biscuits & Cookies", bundle_size: 24, cost_price: 40, unit_price: 45, mrp: 50, current_stock: 168, min_stock_alert: 48 },
  { name: "Brown Cookie Economy 24", size: "Economy 24", category: "Biscuits & Cookies", bundle_size: 24, cost_price: 25, unit_price: 28, mrp: 32, current_stock: 192, min_stock_alert: 48 },
  { name: "La Coconut Standard", size: "Standard", category: "Biscuits & Cookies", bundle_size: 24, cost_price: 38, unit_price: 42, mrp: 48, current_stock: 168, min_stock_alert: 48 },
  { name: "New Milk Marie Economy", size: "Economy", category: "Biscuits & Cookies", bundle_size: 24, cost_price: 24, unit_price: 27, mrp: 30, current_stock: 192, min_stock_alert: 48 },
  { name: "Kheermalai Economy", size: "Economy", category: "Biscuits & Cookies", bundle_size: 24, cost_price: 25, unit_price: 28, mrp: 32, current_stock: 192, min_stock_alert: 48 },
  { name: "White Nik Nak Junior", size: "Junior", category: "Biscuits & Cookies", bundle_size: 24, cost_price: 16, unit_price: 18, mrp: 20, current_stock: 240, min_stock_alert: 72 },
  { name: "Crunch Wafer", size: "Standard", category: "Wafers", bundle_size: 24, cost_price: 17, unit_price: 19, mrp: 22, current_stock: 240, min_stock_alert: 72 },
  { name: "Mama Wafer Mini Milk", size: "Mini", category: "Wafers", bundle_size: 24, cost_price: 8, unit_price: 9, mrp: 10, current_stock: 360, min_stock_alert: 96 },
  { name: "Imperial Remote Battery", size: "AAA Pair", category: "Battery", bundle_size: 24, cost_price: 20, unit_price: 24, mrp: 30, current_stock: 240, min_stock_alert: 48 },
  { name: "Imperial Pencil Battery", size: "AA Pair", category: "Battery", bundle_size: 24, cost_price: 22, unit_price: 26, mrp: 32, current_stock: 240, min_stock_alert: 48 },
  { name: "Tarzan and Jane Chips", size: "Standard", category: "Chips & Snacks", bundle_size: 24, cost_price: 8, unit_price: 9, mrp: 10, current_stock: 360, min_stock_alert: 96 },
  { name: "Pillow Chocolate Chips", size: "Standard", category: "Chips & Snacks", bundle_size: 24, cost_price: 12, unit_price: 13.5, mrp: 15, current_stock: 288, min_stock_alert: 72 },
  { name: "Kurmure Chips Masala", size: "Standard", category: "Chips & Snacks", bundle_size: 24, cost_price: 8, unit_price: 9, mrp: 10, current_stock: 360, min_stock_alert: 96 },
  { name: "Potato Chips Standard", size: "Standard", category: "Chips & Snacks", bundle_size: 24, cost_price: 16, unit_price: 18, mrp: 20, current_stock: 240, min_stock_alert: 72 },
  { name: "Potato Chips Mini", size: "Mini", category: "Chips & Snacks", bundle_size: 24, cost_price: 8, unit_price: 9, mrp: 10, current_stock: 360, min_stock_alert: 96 },
  { name: "Strawberry Chocolate Chips", size: "Standard", category: "Chips & Snacks", bundle_size: 24, cost_price: 12, unit_price: 13.5, mrp: 15, current_stock: 288, min_stock_alert: 72 },
  { name: "Motor Bhaja Mini", size: "Mini", category: "Chips & Snacks", bundle_size: 24, cost_price: 8, unit_price: 9, mrp: 10, current_stock: 360, min_stock_alert: 96 },
  { name: "Tok Mishti Jhal Chanachur Standard", size: "Standard", category: "Chips & Snacks", bundle_size: 24, cost_price: 20, unit_price: 22.5, mrp: 25, current_stock: 192, min_stock_alert: 48 },
  { name: "Haque Lachha Semai", size: "200g", category: "Food & Semai", bundle_size: 20, cost_price: 38, unit_price: 42, mrp: 48, current_stock: 160, min_stock_alert: 40 },
];

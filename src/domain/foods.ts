import type { FoodItem } from './types';

/**
 * Kleine Lebensmittel-Liste als schneller Fallback ohne KI.
 * Werte je 100 g (bzw. je Portion, wenn `portion` gesetzt ist), gerundete Richtwerte aus üblichen Nährwerttabellen.
 */
export interface Food { name: string; kcal: number; protein: number; carbs: number; fat: number; portion?: { label: string; grams: number }; tags?: string }

export const FOODS: Food[] = [
  // Fleisch, Fisch, Eier
  { name: 'Hähnchenbrust', kcal: 110, protein: 23, carbs: 0, fat: 1.5 },
  { name: 'Putenbrust', kcal: 105, protein: 24, carbs: 0, fat: 1 },
  { name: 'Rinderhack', kcal: 250, protein: 18, carbs: 0, fat: 20, tags: 'hackfleisch' },
  { name: 'Gyros (Fleisch)', kcal: 230, protein: 20, carbs: 2, fat: 16 },
  { name: 'Lachs', kcal: 200, protein: 20, carbs: 0, fat: 13 },
  { name: 'Thunfisch (Wasser)', kcal: 110, protein: 25, carbs: 0, fat: 1 },
  { name: 'Ei', kcal: 155, protein: 13, carbs: 1, fat: 11, portion: { label: 'Stück', grams: 60 } },
  { name: 'Rührei (mit Milch, Butter)', kcal: 190, protein: 12, carbs: 2, fat: 15 },
  // Beilagen, Brot
  { name: 'Reis (gekocht)', kcal: 130, protein: 2.7, carbs: 28, fat: 0.3 },
  { name: 'Nudeln (gekocht)', kcal: 150, protein: 5, carbs: 30, fat: 0.9, tags: 'pasta spaghetti' },
  { name: 'Kartoffeln (gekocht)', kcal: 72, protein: 2, carbs: 15, fat: 0.1 },
  { name: 'Pommes', kcal: 290, protein: 3.4, carbs: 36, fat: 15 },
  { name: 'Brötchen', kcal: 260, protein: 9, carbs: 50, fat: 1.5, portion: { label: 'Stück', grams: 60 } },
  { name: 'Vollkornbrot', kcal: 220, protein: 8, carbs: 40, fat: 1.5, portion: { label: 'Scheibe', grams: 50 } },
  { name: 'Toast', kcal: 265, protein: 8, carbs: 48, fat: 4, portion: { label: 'Scheibe', grams: 25 } },
  { name: 'Haferflocken', kcal: 370, protein: 13, carbs: 59, fat: 7 },
  { name: 'Wrap (Tortilla)', kcal: 300, protein: 8, carbs: 50, fat: 7, portion: { label: 'Stück', grams: 60 } },
  // Milchprodukte
  { name: 'Milch 1,5 %', kcal: 47, protein: 3.4, carbs: 4.8, fat: 1.5 },
  { name: 'Joghurt 1,5 %', kcal: 50, protein: 4, carbs: 5, fat: 1.5 },
  { name: 'Gouda', kcal: 360, protein: 25, carbs: 0, fat: 28, tags: 'käse', portion: { label: 'Scheibe', grams: 25 } },
  { name: 'Mozzarella', kcal: 250, protein: 18, carbs: 1, fat: 19, tags: 'käse' },
  { name: 'Butter', kcal: 740, protein: 0.7, carbs: 0.6, fat: 82 },
  { name: 'Proteinshake (30 g Pulver + 300 ml Milch)', kcal: 260, protein: 34, carbs: 17, fat: 6, portion: { label: 'Shake', grams: 100 } },
  // Gerichte (Portion)
  { name: 'Spaghetti Bolognese', kcal: 750, protein: 35, carbs: 90, fat: 25, portion: { label: 'Teller', grams: 100 }, tags: 'nudeln' },
  { name: 'Pizza Margherita', kcal: 850, protein: 34, carbs: 105, fat: 30, portion: { label: 'Pizza (Lieferdienst)', grams: 100 } },
  { name: 'Pizza Salami', kcal: 1000, protein: 40, carbs: 105, fat: 45, portion: { label: 'Pizza (Lieferdienst)', grams: 100 } },
  { name: 'Döner Kebab', kcal: 700, protein: 35, carbs: 65, fat: 32, portion: { label: 'Stück', grams: 100 } },
  { name: 'Gyros-Teller mit Pommes', kcal: 1150, protein: 50, carbs: 85, fat: 65, portion: { label: 'Teller', grams: 100 }, tags: 'grieche' },
  { name: 'Burger (Fastfood)', kcal: 550, protein: 28, carbs: 45, fat: 28, portion: { label: 'Stück', grams: 100 } },
  { name: 'Currywurst mit Pommes', kcal: 900, protein: 25, carbs: 80, fat: 52, portion: { label: 'Portion', grams: 100 } },
  { name: 'Salat mit Hähnchen', kcal: 400, protein: 35, carbs: 12, fat: 22, portion: { label: 'Schüssel', grams: 100 } },
  // Obst & Gemüse
  { name: 'Banane', kcal: 95, protein: 1.1, carbs: 21, fat: 0.3, portion: { label: 'Stück', grams: 120 } },
  { name: 'Apfel', kcal: 54, protein: 0.3, carbs: 12, fat: 0.2, portion: { label: 'Stück', grams: 180 } },
  { name: 'Brokkoli', kcal: 34, protein: 2.8, carbs: 4, fat: 0.4 },
  { name: 'Tomate', kcal: 18, protein: 0.9, carbs: 3, fat: 0.2 },
  { name: 'Gurke', kcal: 15, protein: 0.6, carbs: 2, fat: 0.1 },
  { name: 'Avocado', kcal: 160, protein: 2, carbs: 2, fat: 15 },
  // Snacks, Süßes, Getränke
  { name: 'Chips', kcal: 540, protein: 6, carbs: 50, fat: 34 },
  { name: 'Salzstangen', kcal: 380, protein: 10, carbs: 78, fat: 3 },
  { name: 'Schokolade (Vollmilch)', kcal: 540, protein: 7, carbs: 56, fat: 31 },
  { name: 'Gummibärchen', kcal: 340, protein: 7, carbs: 77, fat: 0.5 },
  { name: 'Nüsse (gemischt)', kcal: 620, protein: 18, carbs: 12, fat: 54 },
  { name: 'Erdnussbutter', kcal: 600, protein: 25, carbs: 14, fat: 50 },
  { name: 'Proteinriegel', kcal: 200, protein: 20, carbs: 18, fat: 7, portion: { label: 'Riegel', grams: 100 } },
  { name: 'Cola', kcal: 42, protein: 0, carbs: 10.6, fat: 0, tags: 'getränk' },
  { name: 'Cola Zero', kcal: 0, protein: 0, carbs: 0, fat: 0, tags: 'getränk' },
  { name: 'Orangensaft', kcal: 45, protein: 0.7, carbs: 10, fat: 0.2, tags: 'getränk' },
  { name: 'Bier', kcal: 43, protein: 0.5, carbs: 3, fat: 0, tags: 'getränk' },
  { name: 'Olivenöl', kcal: 884, protein: 0, carbs: 0, fat: 100 }
];

/** Menge in Gramm (bei Portionen: Anzahl × Portionsgröße) → Nährwerte. */
export function itemFrom(f: Food, amount: number, unit: 'g' | 'portion'): FoodItem {
  const grams = unit === 'portion' && f.portion ? amount * f.portion.grams : amount;
  const factor = grams / 100;
  const r = (n: number) => Math.round(n * factor * 10) / 10;
  const label = unit === 'portion' && f.portion ? `${f.name} (${amount} ${f.portion.label})` : `${f.name} (${amount} g)`;
  return { name: label, grams: unit === 'g' ? amount : undefined, kcal: Math.round(f.kcal * factor), protein: r(f.protein), carbs: r(f.carbs), fat: r(f.fat) };
}

export function searchFoods(q: string): Food[] {
  const s = q.trim().toLowerCase();
  if (!s) return FOODS;
  return FOODS.filter(f => (f.name + ' ' + (f.tags ?? '')).toLowerCase().includes(s));
}

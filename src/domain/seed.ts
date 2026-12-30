import { productSchema, recipeSchema, type Product, type Recipe } from './schema'

const MIX = 'product-beksul-fried-chicken-mix'
const CHICKEN = 'Chicken'
const SAUCE = 'Sauce (double batch, makes extra)'

export const seedProduct: Product = productSchema.parse({
  id: MIX,
  name: 'Beksul Fried Chicken Mix',
  originalName: '백설 치킨튀김가루',
  brand: 'Beksul (CJ)',
  size: '1 kg',
  shop: 'Shilla Market (NL)',
  url: 'https://shillamarket.com/products/cj-chicken-twigimgaru-1kg',
  price: 8.95,
  currency: 'EUR',
  availability: 'sold-out',
  dateChecked: '2026-12-29',
  usageNote:
    'Not the same as Beksul Frying Mix (튀김가루). Batter ratio on the bag: 200 g mix to 340 ml cold water.',
  allergenNote: 'Contains wheat and soy. Check the package for the full allergen list.',
})

export function seedRecipe(now = Date.now()): Recipe {
  return recipeSchema.parse({
    id: 'recipe-korean-fried-chicken',
    title: 'Sweet & Spicy Korean Fried Chicken',
    servings: 2,
    tags: ['Korean', 'chicken', 'fried'],
    ingredients: [
      { id: 'chicken', group: CHICKEN, name: 'boneless chicken thigh', amount: 500, unit: 'g', note: 'in 4 cm pieces' },
      { id: 'mix-batter', group: CHICKEN, name: 'Beksul Fried Chicken Mix', amount: 70, unit: 'g', note: 'batter', productId: MIX },
      { id: 'water-batter', group: CHICKEN, name: 'cold water', amount: 120, unit: 'ml', note: 'batter' },
      { id: 'mix-dry', group: CHICKEN, name: 'Beksul Fried Chicken Mix, dry', amount: 100, unit: 'g', note: 'coating', productId: MIX },
      { id: 'oil', group: CHICKEN, name: 'Neutral oil for frying', note: 'not olive oil', scalable: false },
      { id: 'honey', group: SAUCE, name: 'honey', amount: 5, unit: 'tbsp' },
      { id: 'ketchup', group: SAUCE, name: 'ketchup', amount: 2, unit: 'tbsp' },
      { id: 'sugar', group: SAUCE, name: 'sugar', amount: 1.5, unit: 'tsp' },
      { id: 'garlic', group: SAUCE, name: 'garlic', amount: 3, unit: 'clove', note: 'minced' },
      { id: 'gochugaru', group: SAUCE, name: 'gochugaru', amount: 1, unit: 'tbsp' },
      { id: 'gochujang', group: SAUCE, name: 'gochujang', amount: 1.5, unit: 'tbsp' },
      { id: 'soy-sauce', group: SAUCE, name: 'soy sauce', amount: 1, unit: 'tbsp' },
      { id: 'water-sauce', group: SAUCE, name: 'water', amount: 1, unit: 'tbsp' },
      { id: 'vinegar', group: SAUCE, name: 'rice vinegar', amount: 1, unit: 'tsp', note: 'estimate, adjust to taste' },
      { id: 'peanuts', group: SAUCE, name: 'crushed roasted peanuts', amount: 2, unit: 'tbsp', note: 'topping', optional: true },
    ],
    steps: [
      {
        id: 'mix-sauce',
        title: 'Mix the sauce',
        text: 'Mix all sauce ingredients except the vinegar and peanuts in a cold pan.',
        ingredientIds: ['honey', 'ketchup', 'sugar', 'garlic', 'gochugaru', 'gochujang', 'soy-sauce', 'water-sauce'],
      },
      {
        id: 'heat-oil',
        title: 'Heat the oil',
        text: 'Heat the oil to 170 °C, pan no more than half full. Batter should sink slightly, then rise and bubble.',
        ingredientIds: ['oil'],
        temperatureC: 170,
        isFrying: true,
      },
      {
        id: 'coat',
        title: 'Coat the chicken',
        text: 'Pat the chicken dry. Do not add salt: the mix is seasoned. Whisk the batter until smooth and coat the chicken. Press into the dry mix, shake off the excess.',
        ingredientIds: ['chicken', 'mix-batter', 'water-batter', 'mix-dry'],
      },
      {
        id: 'first-fry',
        title: 'First fry',
        text: 'Fry at 170 °C in 2 batches, 6 min each. Turn halfway.',
        temperatureC: 170,
        timerSeconds: 360,
        batches: 2,
        isFrying: true,
      },
      {
        id: 'rest',
        title: 'Rest and reheat the oil',
        text: 'Rest on a rack for 5 min. Heat the oil to 180 °C.',
        temperatureC: 180,
        timerSeconds: 300,
        isFrying: true,
      },
      {
        id: 'second-fry',
        title: 'Second fry',
        text: 'Fry at 180 °C in 2 batches, 3-4 min each. Thickest piece must reach 74 °C. Drain on a clean rack.',
        temperatureC: 180,
        timerSeconds: 210,
        batches: 2,
        isFrying: true,
      },
      {
        id: 'simmer',
        title: 'Simmer the sauce',
        text: 'Simmer the sauce on low for 1-2 min. Remove from the heat and stir in the vinegar.',
        ingredientIds: ['vinegar'],
        timerSeconds: 90,
      },
      {
        id: 'toss',
        title: 'Toss and serve',
        text: 'Toss the chicken with half the sauce, add more to taste. Top with peanuts and serve immediately.',
        ingredientIds: ['peanuts'],
      },
    ],
    createdAt: now,
    updatedAt: now,
  })
}

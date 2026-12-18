// Recipe-shaped fixtures for the share card: short, typical and very long.
// Invented content: family recipes stay out of this public repo. Used by the layout tests and by
// scripts/share-card-samples.mjs to render sample PNGs.
import type { CardRecipe } from '@/lib/share-card-layout'

export const shortRecipe: CardRecipe = {
  title: 'Hot Cocoa',
  servings: '2',
  attribution: 'Grandma',
  ingredients: '2 cups milk\n3 tbsp cocoa powder\n3 tbsp sugar\nPinch of salt',
  instructions:
    'Warm the milk in a small pot.\n\nWhisk in the cocoa, sugar and salt until smooth and steaming.',
  notes: null,
}

export const typicalRecipe: CardRecipe = {
  title: 'Weeknight Ginger Chicken Stir-Fry',
  servings: '3–4 (about one breast per person)',
  attribution: 'Sam',
  ingredients: [
    '2–3 boneless, skinless chicken breasts, thinly sliced',
    '2–3 tbsp soy sauce (more or less, to taste)',
    '3–4 cloves garlic, minced',
    '½ onion, thinly sliced',
    'Snow peas, a big handful, trimmed (optional)',
    '½–1 cup chicken stock',
    'About 1 tbsp cornstarch',
    'Neutral oil',
    'Rice (any kind; leftover rice works great, warmed through)',
    'Sesame seeds, toasted, for garnish (optional)',
  ].join('\n'),
  instructions: [
    'Slice the chicken and onion and mince the garlic (and trim the snow peas, if using).',
    'Get the oil shimmering in a wide pan. Cook the onion and garlic for 2–3 minutes, until soft and fragrant.',
    "Add the chicken in one layer and leave it alone for a minute so it browns. Stir and cook until it's no longer pink.",
    "Whisk the cornstarch into ½ cup of the stock with the soy sauce, then pour it in. It'll thicken quickly — keep stirring.",
    'Add the snow peas and simmer a couple of minutes, until bright green but still crisp — add more stock if it gets too thick.',
    'Taste and adjust: more soy for salt, more stock to loosen it, a pinch of sugar if it needs rounding out.',
    'Spoon the rice into bowls and pile the chicken and sauce on top.',
    'Scatter over the sesame seeds.',
  ].join('\n\n'),
  notes:
    'Fast and forgiving. Swap in whatever vegetables are in the fridge, and adjust the soy and stock to make it as salty or saucy as you like.',
}

const cakeIngredients = [
  'Cake:',
  '2 cups all-purpose flour',
  '2 cups sugar',
  '1 tsp baking soda',
  '1 tsp baking powder',
  '½ tsp salt',
  '1 tbsp cinnamon',
  '4 eggs',
  '1 cup vegetable oil',
  '1 cup buttermilk',
  '2 tsp vanilla',
  '3 cups grated carrots',
  '1 cup crushed pineapple, drained',
  '1 cup chopped pecans',
  '½ cup raisins',
  'Frosting:',
  '8 oz cream cheese, softened',
  '½ cup butter, softened',
  '4 cups powdered sugar',
  '1 tsp vanilla',
  'Pinch of salt',
]

export const longRecipe: CardRecipe = {
  title: 'Grandma’s Three-Layer Carrot Cake with Cream Cheese Frosting',
  servings: 'Makes one 9-inch three-layer cake (16 slices)',
  attribution: 'From a county-fair cookbook, summer 1987, page 112',
  ingredients: cakeIngredients.join('\n'),
  instructions: Array.from(
    { length: 14 },
    (_, i) =>
      [
        'Preheat the oven to 350° and grease and flour three 9-inch round pans, lining the bottoms with parchment.',
        'Whisk the flour, baking soda, baking powder, salt and cinnamon together in a medium bowl and set aside.',
        'In a large bowl beat the eggs and sugar until pale, then stream in the oil, buttermilk and vanilla.',
        'Fold the dry ingredients into the wet in three additions, mixing only until no streaks of flour remain.',
        'Stir in the carrots, pineapple, pecans and raisins; the batter will be thick.',
        'Divide between the pans and bake 25–30 minutes, until a toothpick in the middle comes out with a few moist crumbs.',
        'Cool in the pans 10 minutes, then turn out onto racks and cool completely — at least an hour — before frosting.',
      ][i % 7],
  ).join('\n\n'),
  notes:
    'Make the layers a day ahead and wrap them well; they slice cleaner cold.\n\nGrandma always pressed extra pecans around the bottom edge. https://example.com/a-very-long-link-that-has-no-spaces-at-all-to-break-on/carrot-cake-recipe',
}

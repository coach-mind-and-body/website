/**
 * The 12 Days of Christmas recipes, added to the Food Vault once at boot (by slug).
 * Each one stays hidden from clients until its campaign day: the 3 treats on
 * Day 5 (Dec 18), the rest of the Holiday Recipe Bundle on Day 12 (Dec 25),
 * both at 12:00 AM Mountain. After seeding, the Food Vault is the source of truth.
 */
import type { RecipeIngredient } from "@shared/food";

export type CampaignRecipeSeed = {
  slug: string;
  title: string;
  description: string;
  tags: string[];
  mealSlots: ("breakfast" | "lunch" | "dinner" | "snack")[];
  prepMinutes: number;
  cookMinutes: number;
  servings: number;
  calories: number;
  fat: number;
  carbs: number;
  protein: number;
  fiber: number;
  ingredients: RecipeIngredient[];
  steps: { text: string }[];
  notes: string;
  availableFrom: string;
};

export const CHRISTMAS_2026_RECIPES: CampaignRecipeSeed[] = [
  {
    "slug": "gingerbread-protein-bites",
    "title": "Gingerbread Protein Bites",
    "description": "No-bake · makes 12 bites. LeeAnne's tip: Tastes like a gingerbread cookie. Pack 3 in a container for party-day snacking.",
    "tags": [
      "12 Days of Christmas",
      "Holiday"
    ],
    "mealSlots": [
      "snack"
    ],
    "prepMinutes": 15,
    "cookMinutes": 0,
    "servings": 4,
    "calories": 338,
    "fat": 16,
    "carbs": 31,
    "protein": 20,
    "fiber": 6,
    "ingredients": [
      {
        "name": "Rolled Oats",
        "amount": "1",
        "unit": "cup [90 g]"
      },
      {
        "name": "Almond Butter",
        "amount": "0.33",
        "unit": "cup [85 g]"
      },
      {
        "name": "Vanilla Protein Powder",
        "amount": "2",
        "unit": "scoops [60 g]"
      },
      {
        "name": "Ground Flaxseed",
        "amount": "3",
        "unit": "tbsp [21 g]"
      },
      {
        "name": "Molasses",
        "amount": "2",
        "unit": "tbsp [40 g]"
      },
      {
        "name": "Unsweetened Almond Milk",
        "amount": "2",
        "unit": "tbsp [30 ml]"
      },
      {
        "name": "Ground Ginger",
        "amount": "1.5",
        "unit": "tsp [3 g]"
      },
      {
        "name": "Ground Cinnamon",
        "amount": "1",
        "unit": "tsp [3 g]"
      },
      {
        "name": "Ground Cloves",
        "amount": "1",
        "unit": "pinch"
      }
    ],
    "steps": [
      {
        "text": "Add the oats, protein powder, flaxseed, ginger, cinnamon and cloves to a bowl and stir to combine."
      },
      {
        "text": "Add the almond butter and molasses. Stir until crumbly."
      },
      {
        "text": "Add the almond milk a little at a time, mixing until the dough holds together when squeezed."
      },
      {
        "text": "Roll into 12 balls (about 1 tbsp each)."
      },
      {
        "text": "Chill for at least 20 minutes. Store in the fridge for up to 1 week."
      }
    ],
    "notes": "12 Days of Christmas recipe. Chill time: 20 min chill.",
    "availableFrom": "2026-12-18T07:00:00.000Z"
  },
  {
    "slug": "peppermint-chocolate-chia-pudding",
    "title": "Peppermint Chocolate Chia Pudding",
    "description": "Make ahead · overnight. LeeAnne's tip: Want it festive? Add a light sprinkle of crushed candy cane on top (not included in nutrition).",
    "tags": [
      "12 Days of Christmas",
      "Holiday"
    ],
    "mealSlots": [
      "breakfast",
      "snack"
    ],
    "prepMinutes": 10,
    "cookMinutes": 0,
    "servings": 2,
    "calories": 268,
    "fat": 12,
    "carbs": 22,
    "protein": 24,
    "fiber": 11,
    "ingredients": [
      {
        "name": "Chia Seeds",
        "amount": "0.25",
        "unit": "cup [40 g]"
      },
      {
        "name": "Unsweetened Almond Milk",
        "amount": "1.25",
        "unit": "cups [300 ml]"
      },
      {
        "name": "Chocolate Protein Powder",
        "amount": "1",
        "unit": "scoop [30 g]"
      },
      {
        "name": "Unsweetened Cocoa Powder",
        "amount": "2",
        "unit": "tbsp [10 g]"
      },
      {
        "name": "Maple Syrup",
        "amount": "2",
        "unit": "tsp [14 g]"
      },
      {
        "name": "Peppermint Extract",
        "amount": "0.25",
        "unit": "tsp"
      },
      {
        "name": "Plain Nonfat Greek Yogurt",
        "amount": "0.5",
        "unit": "cup [120 g]"
      },
      {
        "name": "Cacao Nibs",
        "amount": "1",
        "unit": "tbsp [10 g]"
      }
    ],
    "steps": [
      {
        "text": "Whisk the almond milk, protein powder, cocoa powder, maple syrup and peppermint extract until smooth."
      },
      {
        "text": "Stir in the chia seeds. Wait 5 minutes, then stir again to break up clumps."
      },
      {
        "text": "Divide between 2 jars. Cover and refrigerate for at least 4 hours or overnight."
      },
      {
        "text": "Top each jar with half the Greek yogurt and cacao nibs before serving."
      }
    ],
    "notes": "12 Days of Christmas recipe. Chill time: 4 hr chill.",
    "availableFrom": "2026-12-18T07:00:00.000Z"
  },
  {
    "slug": "warm-cinnamon-apple-crumble-cups",
    "title": "Warm Cinnamon Apple Crumble Cups",
    "description": "Cozy dessert · ready in 30 min. LeeAnne's tip: Most of the sugar here comes from the apples themselves. Pears work beautifully too.",
    "tags": [
      "12 Days of Christmas",
      "Holiday"
    ],
    "mealSlots": [
      "snack"
    ],
    "prepMinutes": 10,
    "cookMinutes": 20,
    "servings": 2,
    "calories": 367,
    "fat": 14,
    "carbs": 46,
    "protein": 19,
    "fiber": 8,
    "ingredients": [
      {
        "name": "Apples, diced",
        "amount": "2",
        "unit": "medium [360 g]"
      },
      {
        "name": "Ground Cinnamon",
        "amount": "1",
        "unit": "tsp [3 g]"
      },
      {
        "name": "Water",
        "amount": "1",
        "unit": "tbsp [15 ml]"
      },
      {
        "name": "Rolled Oats",
        "amount": "0.25",
        "unit": "cup [25 g]"
      },
      {
        "name": "Almond Flour",
        "amount": "2",
        "unit": "tbsp [14 g]"
      },
      {
        "name": "Pecans, chopped",
        "amount": "2",
        "unit": "tbsp [15 g]"
      },
      {
        "name": "Maple Syrup",
        "amount": "2",
        "unit": "tsp [14 g]"
      },
      {
        "name": "Butter, melted",
        "amount": "2",
        "unit": "tsp [9 g]"
      },
      {
        "name": "Plain Nonfat Greek Yogurt",
        "amount": "0.75",
        "unit": "cup [170 g]"
      },
      {
        "name": "Vanilla Protein Powder",
        "amount": "0.5",
        "unit": "scoop [15 g]"
      }
    ],
    "steps": [
      {
        "text": "Preheat the oven to 375°F (190°C)."
      },
      {
        "text": "Toss the apples with half the cinnamon and the water. Divide between 2 oven-safe ramekins."
      },
      {
        "text": "Mix the oats, almond flour, pecans, maple syrup, butter and remaining cinnamon. Crumble over the apples."
      },
      {
        "text": "Bake for 20 minutes, until the apples are soft and the topping is golden."
      },
      {
        "text": "Stir the protein powder into the Greek yogurt and spoon on top of the warm crumble."
      }
    ],
    "notes": "12 Days of Christmas recipe.",
    "availableFrom": "2026-12-18T07:00:00.000Z"
  },
  {
    "slug": "red-and-green-christmas-egg-bake",
    "title": "Red & Green Christmas Egg Bake",
    "description": "Make ahead · feeds a crowd. LeeAnne's tip: Bake it Christmas Eve and Christmas morning is done. Leftovers reheat beautifully all week.",
    "tags": [
      "12 Days of Christmas",
      "Holiday"
    ],
    "mealSlots": [
      "breakfast"
    ],
    "prepMinutes": 15,
    "cookMinutes": 40,
    "servings": 6,
    "calories": 342,
    "fat": 13,
    "carbs": 26,
    "protein": 30,
    "fiber": 8,
    "ingredients": [
      {
        "name": "Eggs",
        "amount": "10",
        "unit": "large [500 g]"
      },
      {
        "name": "Liquid Egg Whites",
        "amount": "1",
        "unit": "cup [245 g]"
      },
      {
        "name": "Low-Fat Cottage Cheese",
        "amount": "1",
        "unit": "cup [225 g]"
      },
      {
        "name": "Black Beans, drained and rinsed",
        "amount": "2",
        "unit": "cans (15 oz) [480 g]"
      },
      {
        "name": "Baby Spinach, chopped",
        "amount": "4",
        "unit": "cups [120 g]"
      },
      {
        "name": "Red Bell Pepper, diced",
        "amount": "1",
        "unit": "large [150 g]"
      },
      {
        "name": "Broccoli Florets, chopped",
        "amount": "1",
        "unit": "cup [90 g]"
      },
      {
        "name": "Onion, diced",
        "amount": "0.5",
        "unit": "cup [75 g]"
      },
      {
        "name": "Shredded Cheddar Cheese",
        "amount": "0.5",
        "unit": "cup [56 g]"
      },
      {
        "name": "Olive Oil",
        "amount": "1",
        "unit": "tsp [5 ml]"
      },
      {
        "name": "Salt, pepper and garlic powder, to taste",
        "amount": "",
        "unit": ""
      }
    ],
    "steps": [
      {
        "text": "Preheat the oven to 375°F (190°C). Grease a 9 x 13 inch baking dish with the olive oil."
      },
      {
        "text": "Spread the beans, spinach, bell pepper, broccoli and onion evenly in the dish."
      },
      {
        "text": "Whisk the eggs, egg whites, cottage cheese and seasonings until well combined. Pour over the vegetables."
      },
      {
        "text": "Sprinkle the cheddar on top."
      },
      {
        "text": "Bake for 35 to 40 minutes, until the center is set. Rest 5 minutes, then cut into 6 squares."
      }
    ],
    "notes": "12 Days of Christmas recipe.",
    "availableFrom": "2026-12-25T07:00:00.000Z"
  },
  {
    "slug": "gingerbread-protein-overnight-oats",
    "title": "Gingerbread Protein Overnight Oats",
    "description": "Make ahead · 5 minutes. LeeAnne's tip: Make 3 jars at once for easy holiday-week breakfasts. They keep for 3 days.",
    "tags": [
      "12 Days of Christmas",
      "Holiday"
    ],
    "mealSlots": [
      "breakfast"
    ],
    "prepMinutes": 5,
    "cookMinutes": 0,
    "servings": 1,
    "calories": 549,
    "fat": 16,
    "carbs": 60,
    "protein": 47,
    "fiber": 15,
    "ingredients": [
      {
        "name": "Rolled Oats",
        "amount": "0.5",
        "unit": "cup [45 g]"
      },
      {
        "name": "Chia Seeds",
        "amount": "1",
        "unit": "tbsp [12 g]"
      },
      {
        "name": "Vanilla Protein Powder",
        "amount": "1",
        "unit": "scoop [30 g]"
      },
      {
        "name": "Plain Nonfat Greek Yogurt",
        "amount": "0.5",
        "unit": "cup [120 g]"
      },
      {
        "name": "Unsweetened Almond Milk",
        "amount": "0.5",
        "unit": "cup [120 ml]"
      },
      {
        "name": "Molasses",
        "amount": "1",
        "unit": "tsp [7 g]"
      },
      {
        "name": "Ground Ginger",
        "amount": "1",
        "unit": "tsp [2 g]"
      },
      {
        "name": "Ground Cinnamon",
        "amount": "0.5",
        "unit": "tsp [1 g]"
      },
      {
        "name": "Raspberries",
        "amount": "0.5",
        "unit": "cup [62 g]"
      },
      {
        "name": "Pecans, chopped",
        "amount": "1",
        "unit": "tbsp [7 g]"
      }
    ],
    "steps": [
      {
        "text": "Stir the oats, chia seeds, protein powder, ginger and cinnamon together in a jar."
      },
      {
        "text": "Add the Greek yogurt, almond milk and molasses. Stir until smooth."
      },
      {
        "text": "Cover and refrigerate overnight (at least 6 hours)."
      },
      {
        "text": "Top with raspberries and pecans before serving."
      }
    ],
    "notes": "12 Days of Christmas recipe. Chill time: Overnight chill.",
    "availableFrom": "2026-12-25T07:00:00.000Z"
  },
  {
    "slug": "leftover-turkey-and-white-bean-soup",
    "title": "Leftover Turkey & White Bean Soup",
    "description": "Leftover makeover · one pot. LeeAnne's tip: No turkey left? Rotisserie chicken works perfectly. This freezes well for up to 3 months.",
    "tags": [
      "12 Days of Christmas",
      "Holiday"
    ],
    "mealSlots": [
      "lunch",
      "dinner"
    ],
    "prepMinutes": 15,
    "cookMinutes": 25,
    "servings": 4,
    "calories": 377,
    "fat": 7,
    "carbs": 34,
    "protein": 44,
    "fiber": 9,
    "ingredients": [
      {
        "name": "Olive Oil",
        "amount": "1",
        "unit": "tbsp [15 ml]"
      },
      {
        "name": "Onion, diced",
        "amount": "1",
        "unit": "medium [110 g]"
      },
      {
        "name": "Carrots, diced",
        "amount": "2",
        "unit": "medium [120 g]"
      },
      {
        "name": "Celery, diced",
        "amount": "2",
        "unit": "stalks [80 g]"
      },
      {
        "name": "Garlic, minced",
        "amount": "3",
        "unit": "cloves [9 g]"
      },
      {
        "name": "Low-Sodium Chicken Broth",
        "amount": "4",
        "unit": "cups [960 ml]"
      },
      {
        "name": "Cannellini Beans, drained and rinsed",
        "amount": "2",
        "unit": "cans (15 oz) [480 g]"
      },
      {
        "name": "Cooked Turkey Breast, chopped",
        "amount": "3",
        "unit": "cups [420 g]"
      },
      {
        "name": "Kale, chopped",
        "amount": "4",
        "unit": "cups [120 g]"
      },
      {
        "name": "Dried Thyme, plus salt and pepper to taste",
        "amount": "1",
        "unit": "tsp"
      }
    ],
    "steps": [
      {
        "text": "Heat the olive oil in a large pot over medium heat. Add the onion, carrots and celery and cook for 6 to 8 minutes, until soft."
      },
      {
        "text": "Add the garlic and thyme and cook for 1 minute."
      },
      {
        "text": "Add the broth and beans. Bring to a boil, then lower to a simmer for 10 minutes."
      },
      {
        "text": "Stir in the turkey and kale. Simmer 5 more minutes, until the kale is tender."
      },
      {
        "text": "Season with salt and pepper. Mash a few beans against the side of the pot for a creamier soup."
      }
    ],
    "notes": "12 Days of Christmas recipe.",
    "availableFrom": "2026-12-25T07:00:00.000Z"
  },
  {
    "slug": "turkey-cranberry-power-bowl",
    "title": "Turkey Cranberry Power Bowl",
    "description": "Leftover makeover · 15 minutes. LeeAnne's tip: All the flavors of the holiday dinner, in one bowl that keeps you full all afternoon.",
    "tags": [
      "12 Days of Christmas",
      "Holiday"
    ],
    "mealSlots": [
      "lunch",
      "dinner"
    ],
    "prepMinutes": 15,
    "cookMinutes": 0,
    "servings": 1,
    "calories": 587,
    "fat": 23,
    "carbs": 53,
    "protein": 47,
    "fiber": 12,
    "ingredients": [
      {
        "name": "Cooked Turkey Breast, sliced",
        "amount": "4",
        "unit": "oz [113 g]"
      },
      {
        "name": "Cooked Quinoa",
        "amount": "0.5",
        "unit": "cup [93 g]"
      },
      {
        "name": "Kale, chopped",
        "amount": "2",
        "unit": "cups [40 g]"
      },
      {
        "name": "Roasted Brussels Sprouts",
        "amount": "0.5",
        "unit": "cup [85 g]"
      },
      {
        "name": "Chickpeas, drained and rinsed",
        "amount": "0.25",
        "unit": "cup [43 g]"
      },
      {
        "name": "Dried Cranberries",
        "amount": "1",
        "unit": "tbsp [10 g]"
      },
      {
        "name": "Pecans, chopped",
        "amount": "1",
        "unit": "tbsp [8 g]"
      },
      {
        "name": "Pomegranate Arils",
        "amount": "2",
        "unit": "tbsp [20 g]"
      },
      {
        "name": "Olive Oil",
        "amount": "2",
        "unit": "tsp [10 ml]"
      },
      {
        "name": "Dijon Mustard",
        "amount": "1",
        "unit": "tsp [5 g]"
      },
      {
        "name": "Apple Cider Vinegar",
        "amount": "1",
        "unit": "tbsp [15 ml]"
      }
    ],
    "steps": [
      {
        "text": "Massage the kale with a pinch of salt for 30 seconds, until it softens."
      },
      {
        "text": "Whisk the olive oil, Dijon and apple cider vinegar for the dressing."
      },
      {
        "text": "Layer the quinoa, kale, Brussels sprouts, chickpeas and turkey in a bowl."
      },
      {
        "text": "Top with cranberries, pecans and pomegranate. Drizzle with dressing."
      }
    ],
    "notes": "12 Days of Christmas recipe.",
    "availableFrom": "2026-12-25T07:00:00.000Z"
  },
  {
    "slug": "cranberry-orange-snow-globe-sparkler",
    "title": "Cranberry Orange Snow Globe Sparkler",
    "description": "Festive sip · alcohol-free. LeeAnne's tip: Bring this to the party so you always have a festive glass in hand. It's a treat to sip, not a meal.",
    "tags": [
      "12 Days of Christmas",
      "Holiday"
    ],
    "mealSlots": [
      "snack"
    ],
    "prepMinutes": 5,
    "cookMinutes": 0,
    "servings": 1,
    "calories": 70,
    "fat": 2,
    "carbs": 14,
    "protein": 1,
    "fiber": 2,
    "ingredients": [
      {
        "name": "Unsweetened Cranberry Juice",
        "amount": "0.25",
        "unit": "cup [60 ml]"
      },
      {
        "name": "Fresh Orange Juice",
        "amount": "2",
        "unit": "tbsp [30 ml]"
      },
      {
        "name": "Chia Seeds",
        "amount": "1",
        "unit": "tsp [5 g]"
      },
      {
        "name": "Sparkling Water, chilled",
        "amount": "1",
        "unit": "cup [240 ml]"
      },
      {
        "name": "Fresh Cranberries",
        "amount": "1",
        "unit": "tbsp [10 g]"
      },
      {
        "name": "Fresh Rosemary",
        "amount": "1",
        "unit": "sprig"
      },
      {
        "name": "Ice",
        "amount": "",
        "unit": ""
      }
    ],
    "steps": [
      {
        "text": "Stir the chia seeds into the cranberry and orange juice. Let sit 10 minutes, stirring once, until the seeds plump up."
      },
      {
        "text": "Fill a glass with ice and pour in the juice mixture."
      },
      {
        "text": "Top with sparkling water and stir gently. The chia seeds float like snow in a snow globe."
      },
      {
        "text": "Garnish with fresh cranberries and a rosemary sprig."
      }
    ],
    "notes": "12 Days of Christmas recipe. Chill time: 10 min chill.",
    "availableFrom": "2026-12-25T07:00:00.000Z"
  }
];

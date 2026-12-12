/**
 * Seed for the 2026 "12 Days of Christmas" campaign: Lee Anne's real gifts.
 * Inserted once at boot if the campaign does not exist yet (see ensureCampaignSchema).
 * After that, admin is the source of truth: edits there are never overwritten.
 *
 * PDFs live in campaign-assets/12-days-of-christmas/ (NOT public/) and are only
 * streamed by /api/campaign-gift after the server checks the unlock time.
 * Recipes are stored as text so the website and the app can show them.
 */
import { CHRISTMAS_SLUG, DEFAULT_CAMPAIGN_TIMEZONE, type CampaignGiftType } from "@shared/campaigns";

export type SeedDay = {
  dayNumber: number;
  title: string;
  teaser: string;
  description: string;
  giftType: CampaignGiftType;
  giftUrl: string;
  recipeBody: string | null;
  isBonus: boolean;
};

export const CHRISTMAS_2026_SEED = {
  slug: CHRISTMAS_SLUG,
  title: "12 Days of Christmas",
  subtitle: "A little gift from us to you, every day from December 14 to Christmas Day.",
  theme: "christmas",
  startDate: "2026-12-14",
  timezone: DEFAULT_CAMPAIGN_TIMEZONE,
  days: [
  {
    "dayNumber": 1,
    "title": "The Party Plate Map",
    "teaser": "The party plate trick",
    "description": "How I build a holiday plate that keeps my energy steady, and still includes pie.",
    "giftType": "pdf",
    "giftUrl": "repo:12-days-of-christmas/Day 01 - The Party Plate Map.pdf",
    "recipeBody": null,
    "isBonus": false
  },
  {
    "dayNumber": 2,
    "title": "Holiday Habit Bingo + Permission Slip",
    "teaser": "A printable game for the busiest weeks of the year",
    "description": "A printable bingo game for the holidays, plus a permission slip you'll want to frame.",
    "giftType": "pdf",
    "giftUrl": "repo:12-days-of-christmas/Day 02 - Holiday Habit Bingo and Permission Slip.pdf",
    "recipeBody": null,
    "isBonus": false
  },
  {
    "dayNumber": 3,
    "title": "Joy Snacks",
    "teaser": "A zero-calorie snack that beats a cookie",
    "description": "A little treat that isn't food, for the moments you're not really hungry. Plus the podcast episode.",
    "giftType": "pdf",
    "giftUrl": "repo:12-days-of-christmas/Day 03 - Joy Snacks.pdf",
    "recipeBody": null,
    "isBonus": false
  },
  {
    "dayNumber": 4,
    "title": "“Just One More!” Scripts",
    "teaser": "What to say when Aunt Linda insists",
    "description": "Exactly what to say when the food pushers come out, kindly and without the guilt.",
    "giftType": "pdf",
    "giftUrl": "repo:12-days-of-christmas/Day 04 - Just One More Scripts.pdf",
    "recipeBody": null,
    "isBonus": false
  },
  {
    "dayNumber": 5,
    "title": "3 Holiday Treats That Don't Start a Sugar Spiral",
    "teaser": "3 treats that taste like Christmas",
    "description": "Gingerbread bites, peppermint chocolate pudding and warm apple crumble, all with protein and fiber.",
    "giftType": "pdf",
    "giftUrl": "repo:12-days-of-christmas/Day 05 - 3 Holiday Treats.pdf",
    "recipeBody": "## Gingerbread Protein Bites\n*No-bake · makes 12 bites*\n\n**Prep time:** 15 min · **Cooking time:** 20 min chill · **Servings:** 4 servings (3 bites each)\n\n### Ingredients\n- 1 cup [90 g] Rolled Oats\n- 0.33 cup [85 g] Almond Butter\n- 2 scoops [60 g] Vanilla Protein Powder\n- 3 tbsp [21 g] Ground Flaxseed\n- 2 tbsp [40 g] Molasses\n- 2 tbsp [30 ml] Unsweetened Almond Milk\n- 1.5 tsp [3 g] Ground Ginger\n- 1 tsp [3 g] Ground Cinnamon\n- 1 pinch Ground Cloves\n\n### Directions\n1. Add the oats, protein powder, flaxseed, ginger, cinnamon and cloves to a bowl and stir to combine.\n2. Add the almond butter and molasses. Stir until crumbly.\n3. Add the almond milk a little at a time, mixing until the dough holds together when squeezed.\n4. Roll into 12 balls (about 1 tbsp each).\n5. Chill for at least 20 minutes. Store in the fridge for up to 1 week.\n\n### Nutrition per serving\n338 calories · 16.4 g fat · 30.9 g carbs · **20.5 g protein** · **6.4 g fiber** · 9.5 g sugar\n\n> **Lee Anne's tip:** Tastes like a gingerbread cookie. Pack 3 in a container for party-day snacking.\n\n---\n\n## Peppermint Chocolate Chia Pudding\n*Make ahead · overnight*\n\n**Prep time:** 10 min · **Cooking time:** 4 hr chill · **Servings:** 2 servings\n\n### Ingredients\n- 0.25 cup [40 g] Chia Seeds\n- 1.25 cups [300 ml] Unsweetened Almond Milk\n- 1 scoop [30 g] Chocolate Protein Powder\n- 2 tbsp [10 g] Unsweetened Cocoa Powder\n- 2 tsp [14 g] Maple Syrup\n- 0.25 tsp Peppermint Extract\n- 0.5 cup [120 g] Plain Nonfat Greek Yogurt\n- 1 tbsp [10 g] Cacao Nibs\n\n### Directions\n1. Whisk the almond milk, protein powder, cocoa powder, maple syrup and peppermint extract until smooth.\n2. Stir in the chia seeds. Wait 5 minutes, then stir again to break up clumps.\n3. Divide between 2 jars. Cover and refrigerate for at least 4 hours or overnight.\n4. Top each jar with half the Greek yogurt and cacao nibs before serving.\n\n### Nutrition per serving\n268 calories · 11.6 g fat · 22.4 g carbs · **24.1 g protein** · **10.8 g fiber** · 7.0 g sugar\n\n> **Lee Anne's tip:** Want it festive? Add a light sprinkle of crushed candy cane on top (not included in nutrition).\n\n---\n\n## Warm Cinnamon Apple Crumble Cups\n*Cozy dessert · ready in 30 min*\n\n**Prep time:** 10 min · **Cooking time:** 20 min · **Servings:** 2 servings\n\n### Ingredients\n- 2 medium [360 g] Apples, diced\n- 1 tsp [3 g] Ground Cinnamon\n- 1 tbsp [15 ml] Water\n- 0.25 cup [25 g] Rolled Oats\n- 2 tbsp [14 g] Almond Flour\n- 2 tbsp [15 g] Pecans, chopped\n- 2 tsp [14 g] Maple Syrup\n- 2 tsp [9 g] Butter, melted\n- 0.75 cup [170 g] Plain Nonfat Greek Yogurt\n- 0.5 scoop [15 g] Vanilla Protein Powder\n\n### Directions\n1. Preheat the oven to 375°F (190°C).\n2. Toss the apples with half the cinnamon and the water. Divide between 2 oven-safe ramekins.\n3. Mix the oats, almond flour, pecans, maple syrup, butter and remaining cinnamon. Crumble over the apples.\n4. Bake for 20 minutes, until the apples are soft and the topping is golden.\n5. Stir the protein powder into the Greek yogurt and spoon on top of the warm crumble.\n\n### Nutrition per serving\n367 calories · 14.5 g fat · 45.6 g carbs · **19.2 g protein** · **7.8 g fiber** · 26.8 g sugar\n\n> **Lee Anne's tip:** Most of the sugar here comes from the apples themselves. Pears work beautifully too.",
    "isBonus": false
  },
  {
    "dayNumber": 6,
    "title": "Why Am I Eating This?",
    "teaser": "The 60-second question that stops a mindless snack",
    "description": "The 60-second worksheet that stops a mindless snack in its tracks.",
    "giftType": "pdf",
    "giftUrl": "repo:12-days-of-christmas/Day 06 - Why Am I Eating This Worksheet.pdf",
    "recipeBody": null,
    "isBonus": false
  },
  {
    "dayNumber": 7,
    "title": "The Protein Cheat Sheet",
    "teaser": "30 grams of protein, no plain chicken breast",
    "description": "10 easy ways to hit 30 grams of protein, plus 3 no-brainer combos.",
    "giftType": "pdf",
    "giftUrl": "repo:12-days-of-christmas/Day 07 - The Protein Cheat Sheet.pdf",
    "recipeBody": null,
    "isBonus": false
  },
  {
    "dayNumber": 8,
    "title": "The Craving Swap Cheat Sheet",
    "teaser": "What your crunchy craving is really asking for",
    "description": "Sweet, salty or crunchy? What your craving is telling you, and the swap that satisfies.",
    "giftType": "pdf",
    "giftUrl": "repo:12-days-of-christmas/Day 08 - The Craving Swap Cheat Sheet.pdf",
    "recipeBody": null,
    "isBonus": false
  },
  {
    "dayNumber": 9,
    "title": "The Electrolyte Cheat Sheet",
    "teaser": "3 minerals behind the afternoon slump",
    "description": "My top 3 electrolytes, my favorite mixes, and exactly when I reach for them.",
    "giftType": "pdf",
    "giftUrl": "repo:12-days-of-christmas/Day 09 - The Electrolyte Cheat Sheet.pdf",
    "recipeBody": null,
    "isBonus": false
  },
  {
    "dayNumber": 10,
    "title": "Family Stress Without the Stress Eating",
    "teaser": "Getting through the family gathering",
    "description": "A worksheet to get through the family gathering without stress-eating the cheese ball.",
    "giftType": "pdf",
    "giftUrl": "repo:12-days-of-christmas/Day 10 - Family Stress Without the Stress Eating.pdf",
    "recipeBody": null,
    "isBonus": false
  },
  {
    "dayNumber": 11,
    "title": "The Fiber Cheat Sheet",
    "teaser": "The 10 easiest ways to sneak in fiber",
    "description": "10 easy ways to sneak in more fiber so you stay full and dodge the 3 pm crash.",
    "giftType": "pdf",
    "giftUrl": "repo:12-days-of-christmas/Day 11 - The Fiber Cheat Sheet.pdf",
    "recipeBody": null,
    "isBonus": false
  },
  {
    "dayNumber": 12,
    "title": "The 5-1-1 Fasting Starter Guide",
    "teaser": "My favorite gift of all",
    "description": "The fasting rhythm made for women's hormones, plus a New Year Reset Planner.",
    "giftType": "pdf",
    "giftUrl": "repo:12-days-of-christmas/Day 12 - 5-1-1 Fasting Guide and New Year Planner.pdf",
    "recipeBody": null,
    "isBonus": false
  },
  {
    "dayNumber": 12,
    "title": "Holiday Recipe Bundle",
    "teaser": "Holiday Recipe Bundle",
    "description": "One more gift for Christmas Day: 8 festive recipes built with protein and fiber.",
    "giftType": "pdf",
    "giftUrl": "repo:12-days-of-christmas/Grand Prize - Holiday Recipe Bundle.pdf",
    "recipeBody": "# Holiday Mornings\n*Start strong, even on the busiest days.*\n\n## Red & Green Christmas Egg Bake\n*Make ahead · feeds a crowd*\n\n**Prep time:** 15 min · **Cooking time:** 40 min · **Servings:** 6 servings\n\n### Ingredients\n- 10 large [500 g] Eggs\n- 1 cup [245 g] Liquid Egg Whites\n- 1 cup [225 g] Low-Fat Cottage Cheese\n- 2 cans (15 oz) [480 g] Black Beans, drained and rinsed\n- 4 cups [120 g] Baby Spinach, chopped\n- 1 large [150 g] Red Bell Pepper, diced\n- 1 cup [90 g] Broccoli Florets, chopped\n- 0.5 cup [75 g] Onion, diced\n- 0.5 cup [56 g] Shredded Cheddar Cheese\n- 1 tsp [5 ml] Olive Oil\n- Salt, pepper and garlic powder, to taste\n\n### Directions\n1. Preheat the oven to 375°F (190°C). Grease a 9 x 13 inch baking dish with the olive oil.\n2. Spread the beans, spinach, bell pepper, broccoli and onion evenly in the dish.\n3. Whisk the eggs, egg whites, cottage cheese and seasonings until well combined. Pour over the vegetables.\n4. Sprinkle the cheddar on top.\n5. Bake for 35 to 40 minutes, until the center is set. Rest 5 minutes, then cut into 6 squares.\n\n### Nutrition per serving\n342 calories · 13.4 g fat · 25.9 g carbs · **29.6 g protein** · **8.5 g fiber** · 4.3 g sugar\n\n> **Lee Anne's tip:** Bake it Christmas Eve and Christmas morning is done. Leftovers reheat beautifully all week.\n\n---\n\n## Gingerbread Protein Overnight Oats\n*Make ahead · 5 minutes*\n\n**Prep time:** 5 min · **Cooking time:** Overnight chill · **Servings:** 1 serving\n\n### Ingredients\n- 0.5 cup [45 g] Rolled Oats\n- 1 tbsp [12 g] Chia Seeds\n- 1 scoop [30 g] Vanilla Protein Powder\n- 0.5 cup [120 g] Plain Nonfat Greek Yogurt\n- 0.5 cup [120 ml] Unsweetened Almond Milk\n- 1 tsp [7 g] Molasses\n- 1 tsp [2 g] Ground Ginger\n- 0.5 tsp [1 g] Ground Cinnamon\n- 0.5 cup [62 g] Raspberries\n- 1 tbsp [7 g] Pecans, chopped\n\n### Directions\n1. Stir the oats, chia seeds, protein powder, ginger and cinnamon together in a jar.\n2. Add the Greek yogurt, almond milk and molasses. Stir until smooth.\n3. Cover and refrigerate overnight (at least 6 hours).\n4. Top with raspberries and pecans before serving.\n\n### Nutrition per serving\n549 calories · 15.5 g fat · 59.6 g carbs · **46.6 g protein** · **14.7 g fiber** · 14.1 g sugar\n\n> **Lee Anne's tip:** Make 3 jars at once for easy holiday-week breakfasts. They keep for 3 days.\n\n# Leftover Makeovers\n*Turn the feast into meals that refuel you.*\n\n## Leftover Turkey & White Bean Soup\n*Leftover makeover · one pot*\n\n**Prep time:** 15 min · **Cooking time:** 25 min · **Servings:** 4 servings\n\n### Ingredients\n- 1 tbsp [15 ml] Olive Oil\n- 1 medium [110 g] Onion, diced\n- 2 medium [120 g] Carrots, diced\n- 2 stalks [80 g] Celery, diced\n- 3 cloves [9 g] Garlic, minced\n- 4 cups [960 ml] Low-Sodium Chicken Broth\n- 2 cans (15 oz) [480 g] Cannellini Beans, drained and rinsed\n- 3 cups [420 g] Cooked Turkey Breast, chopped\n- 4 cups [120 g] Kale, chopped\n- 1 tsp Dried Thyme, plus salt and pepper to taste\n\n### Directions\n1. Heat the olive oil in a large pot over medium heat. Add the onion, carrots and celery and cook for 6 to 8 minutes, until soft.\n2. Add the garlic and thyme and cook for 1 minute.\n3. Add the broth and beans. Bring to a boil, then lower to a simmer for 10 minutes.\n4. Stir in the turkey and kale. Simmer 5 more minutes, until the kale is tender.\n5. Season with salt and pepper. Mash a few beans against the side of the pot for a creamier soup.\n\n### Nutrition per serving\n377 calories · 7.3 g fat · 33.8 g carbs · **44.0 g protein** · **8.7 g fiber** · 4.0 g sugar\n\n> **Lee Anne's tip:** No turkey left? Rotisserie chicken works perfectly. This freezes well for up to 3 months.\n\n---\n\n## Turkey Cranberry Power Bowl\n*Leftover makeover · 15 minutes*\n\n**Prep time:** 15 min · **Cooking time:** 0 min (uses leftovers) · **Servings:** 1 serving\n\n### Ingredients\n- 4 oz [113 g] Cooked Turkey Breast, sliced\n- 0.5 cup [93 g] Cooked Quinoa\n- 2 cups [40 g] Kale, chopped\n- 0.5 cup [85 g] Roasted Brussels Sprouts\n- 0.25 cup [43 g] Chickpeas, drained and rinsed\n- 1 tbsp [10 g] Dried Cranberries\n- 1 tbsp [8 g] Pecans, chopped\n- 2 tbsp [20 g] Pomegranate Arils\n- 2 tsp [10 ml] Olive Oil\n- 1 tsp [5 g] Dijon Mustard\n- 1 tbsp [15 ml] Apple Cider Vinegar\n\n### Directions\n1. Massage the kale with a pinch of salt for 30 seconds, until it softens.\n2. Whisk the olive oil, Dijon and apple cider vinegar for the dressing.\n3. Layer the quinoa, kale, Brussels sprouts, chickpeas and turkey in a bowl.\n4. Top with cranberries, pecans and pomegranate. Drizzle with dressing.\n\n### Nutrition per serving\n587 calories · 22.6 g fat · 52.8 g carbs · **46.6 g protein** · **12.0 g fiber** · 14.4 g sugar\n\n> **Lee Anne's tip:** All the flavors of the holiday dinner, in one bowl that keeps you full all afternoon.\n\n# Sweet Treats\n*Real treats, without the sugar spiral.*\n\n## Gingerbread Protein Bites\n*No-bake · makes 12 bites*\n\n**Prep time:** 15 min · **Cooking time:** 20 min chill · **Servings:** 4 servings (3 bites each)\n\n### Ingredients\n- 1 cup [90 g] Rolled Oats\n- 0.33 cup [85 g] Almond Butter\n- 2 scoops [60 g] Vanilla Protein Powder\n- 3 tbsp [21 g] Ground Flaxseed\n- 2 tbsp [40 g] Molasses\n- 2 tbsp [30 ml] Unsweetened Almond Milk\n- 1.5 tsp [3 g] Ground Ginger\n- 1 tsp [3 g] Ground Cinnamon\n- 1 pinch Ground Cloves\n\n### Directions\n1. Add the oats, protein powder, flaxseed, ginger, cinnamon and cloves to a bowl and stir to combine.\n2. Add the almond butter and molasses. Stir until crumbly.\n3. Add the almond milk a little at a time, mixing until the dough holds together when squeezed.\n4. Roll into 12 balls (about 1 tbsp each).\n5. Chill for at least 20 minutes. Store in the fridge for up to 1 week.\n\n### Nutrition per serving\n338 calories · 16.4 g fat · 30.9 g carbs · **20.5 g protein** · **6.4 g fiber** · 9.5 g sugar\n\n> **Lee Anne's tip:** Tastes like a gingerbread cookie. Pack 3 in a container for party-day snacking.\n\n---\n\n## Peppermint Chocolate Chia Pudding\n*Make ahead · overnight*\n\n**Prep time:** 10 min · **Cooking time:** 4 hr chill · **Servings:** 2 servings\n\n### Ingredients\n- 0.25 cup [40 g] Chia Seeds\n- 1.25 cups [300 ml] Unsweetened Almond Milk\n- 1 scoop [30 g] Chocolate Protein Powder\n- 2 tbsp [10 g] Unsweetened Cocoa Powder\n- 2 tsp [14 g] Maple Syrup\n- 0.25 tsp Peppermint Extract\n- 0.5 cup [120 g] Plain Nonfat Greek Yogurt\n- 1 tbsp [10 g] Cacao Nibs\n\n### Directions\n1. Whisk the almond milk, protein powder, cocoa powder, maple syrup and peppermint extract until smooth.\n2. Stir in the chia seeds. Wait 5 minutes, then stir again to break up clumps.\n3. Divide between 2 jars. Cover and refrigerate for at least 4 hours or overnight.\n4. Top each jar with half the Greek yogurt and cacao nibs before serving.\n\n### Nutrition per serving\n268 calories · 11.6 g fat · 22.4 g carbs · **24.1 g protein** · **10.8 g fiber** · 7.0 g sugar\n\n> **Lee Anne's tip:** Want it festive? Add a light sprinkle of crushed candy cane on top (not included in nutrition).\n\n---\n\n## Warm Cinnamon Apple Crumble Cups\n*Cozy dessert · ready in 30 min*\n\n**Prep time:** 10 min · **Cooking time:** 20 min · **Servings:** 2 servings\n\n### Ingredients\n- 2 medium [360 g] Apples, diced\n- 1 tsp [3 g] Ground Cinnamon\n- 1 tbsp [15 ml] Water\n- 0.25 cup [25 g] Rolled Oats\n- 2 tbsp [14 g] Almond Flour\n- 2 tbsp [15 g] Pecans, chopped\n- 2 tsp [14 g] Maple Syrup\n- 2 tsp [9 g] Butter, melted\n- 0.75 cup [170 g] Plain Nonfat Greek Yogurt\n- 0.5 scoop [15 g] Vanilla Protein Powder\n\n### Directions\n1. Preheat the oven to 375°F (190°C).\n2. Toss the apples with half the cinnamon and the water. Divide between 2 oven-safe ramekins.\n3. Mix the oats, almond flour, pecans, maple syrup, butter and remaining cinnamon. Crumble over the apples.\n4. Bake for 20 minutes, until the apples are soft and the topping is golden.\n5. Stir the protein powder into the Greek yogurt and spoon on top of the warm crumble.\n\n### Nutrition per serving\n367 calories · 14.5 g fat · 45.6 g carbs · **19.2 g protein** · **7.8 g fiber** · 26.8 g sugar\n\n> **Lee Anne's tip:** Most of the sugar here comes from the apples themselves. Pears work beautifully too.\n\n# Festive Sips\n*Something sparkly to hold at every party.*\n\n## Cranberry Orange Snow Globe Sparkler\n*Festive sip · alcohol-free*\n\n**Prep time:** 5 min · **Cooking time:** 10 min chill · **Servings:** 1 serving\n\n### Ingredients\n- 0.25 cup [60 ml] Unsweetened Cranberry Juice\n- 2 tbsp [30 ml] Fresh Orange Juice\n- 1 tsp [5 g] Chia Seeds\n- 1 cup [240 ml] Sparkling Water, chilled\n- 1 tbsp [10 g] Fresh Cranberries\n- 1 sprig Fresh Rosemary\n- Ice\n\n### Directions\n1. Stir the chia seeds into the cranberry and orange juice. Let sit 10 minutes, stirring once, until the seeds plump up.\n2. Fill a glass with ice and pour in the juice mixture.\n3. Top with sparkling water and stir gently. The chia seeds float like snow in a snow globe.\n4. Garnish with fresh cranberries and a rosemary sprig.\n\n### Nutrition per serving\n70 calories · 1.7 g fat · 13.7 g carbs · **1.3 g protein** · **2.2 g fiber** · 10.2 g sugar\n\n> **Lee Anne's tip:** Bring this to the party so you always have a festive glass in hand. It's a treat to sip, not a meal.\n\n*Merry Christmas from our family to yours. LeeAnne & Sara*",
    "isBonus": true
  }
] satisfies SeedDay[],
};

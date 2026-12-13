import SwiftUI

struct RecipesView: View {
    @Bindable var food: FoodViewModel
    @Bindable var auth: AuthStore
    var pane: FoodPaneBridge? = nil
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    @Environment(\.duoPosture) private var posture

    var body: some View {
        DuoNested(style: .augment) {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    TextField("Search recipes", text: $food.query)
                        .textFieldStyle(.roundedBorder)
                        .onSubmit { Task { await food.loadRecipes() } }

                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 8) {
                            ForEach(["All", "Breakfast", "Lunch", "Dinner", "Snack"], id: \.self) { label in
                                let slot = label == "All" ? nil : label.lowercased()
                                Button(label) {
                                    food.mealSlot = slot
                                    Task { await food.loadRecipes() }
                                }
                                .font(.subheadline.weight(.bold))
                                .padding(.horizontal, 14)
                                .padding(.vertical, 8)
                                .background(food.mealSlot == slot ? HTTheme.forest : Color.white)
                                .foregroundStyle(food.mealSlot == slot ? Color.white : HTTheme.forest)
                                .clipShape(Capsule())
                                .overlay(Capsule().stroke(HTTheme.roseBorder))
                            }
                        }
                    }

                    if let err = food.errorMessage {
                        Text(err).font(.caption).foregroundStyle(.red)
                    } else if food.isLoading && food.recipes.isEmpty {
                        ProgressView().frame(maxWidth: .infinity).padding(.top, 24)
                    } else if food.recipes.isEmpty {
                        Text("No recipes yet. Pull to refresh.")
                            .font(.subheadline)
                            .foregroundStyle(HTTheme.muted)
                    }

                    LazyVGrid(columns: DuoLayout.cardColumns(horizontalSizeClass), spacing: 12) {
                        ForEach(food.recipes) { recipe in
                            if posture.isOpenDisplay, let pane {
                                Button {
                                    pane.log = nil
                                    pane.recipeSlug = recipe.slug
                                } label: {
                                    recipeCard(recipe)
                                }
                                .buttonStyle(.plain)
                                .overlay {
                                    if pane.recipeSlug == recipe.slug {
                                        RoundedRectangle(cornerRadius: 24, style: .continuous)
                                            .stroke(HTTheme.gold, lineWidth: 2)
                                    }
                                }
                            } else {
                                NavigationLink(value: recipe.slug) {
                                    recipeCard(recipe)
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }
                }
                .padding(16)
            }
            .dockScrollClearance()
            .keyboardTyping()
            .background(HTTheme.cream)
            .task(id: food.sessionEpoch) { await food.loadRecipes() }
            .refreshable { await food.loadRecipes() }
        } controls: {
            DuoControlWell {
                Text("Find a recipe")
                    .font(.title3.weight(.semibold))
                    .foregroundStyle(HTTheme.forest)
                ForEach(["All", "Breakfast", "Lunch", "Dinner", "Snack"], id: \.self) { label in
                    let slot = label == "All" ? nil : label.lowercased()
                    Button(label) {
                        food.mealSlot = slot
                        Task { await food.loadRecipes() }
                    }
                    .font(.headline)
                    .frame(maxWidth: .infinity, minHeight: 48)
                    .background(food.mealSlot == slot ? HTTheme.forest : Color.white)
                    .foregroundStyle(food.mealSlot == slot ? Color.white : HTTheme.forest)
                    .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                    .buttonStyle(.plain)
                }
            }
        }
    }

    private func recipeCard(_ recipe: Recipe) -> some View {
        HTCard {
            HStack(alignment: .top, spacing: 12) {
                recipeThumb(recipe.imageUrl)
                VStack(alignment: .leading, spacing: 4) {
                    Text(recipe.title).font(.headline).foregroundStyle(HTTheme.forest).multilineTextAlignment(.leading)
                    let macros = [
                        recipe.protein.map { "\($0)g protein" },
                        recipe.carbs.map { "\($0)g carbs" },
                        recipe.fiber.map { "\($0)g fiber" },
                    ].compactMap { $0 }
                    if !macros.isEmpty {
                        Text(macros.joined(separator: " · "))
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(HTTheme.gold)
                    }
                    let mins = (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0)
                    if mins > 0 {
                        Text("\(mins) min").font(.caption).foregroundStyle(HTTheme.muted)
                    }
                }
                Spacer(minLength: 0)
            }
        }
    }

    private func recipeThumb(_ url: String?) -> some View {
        AsyncImage(url: url.flatMap(URL.init(string:))) { phase in
            switch phase {
            case .success(let img): img.resizable().scaledToFill()
            default: HTTheme.roseBorder
            }
        }
        .frame(width: 72, height: 72)
        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
    }
}

private func recipePublicURL(_ slug: String) -> URL? {
    let encoded = slug.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? slug
    return URL(string: "https://mindandbodyresetcoach.com/habit-tracker/recipes/\(encoded)")
}

private func recipeShareLine(_ description: String?) -> String {
    let line = (description ?? "")
        .replacingOccurrences(of: "\\s+", with: " ", options: .regularExpression)
        .trimmingCharacters(in: .whitespacesAndNewlines)
    if line.isEmpty { return "A protein-forward recipe from Lee Anne's vault." }
    if line.count <= 160 { return line }
    let end = line.index(line.startIndex, offsetBy: 157)
    return line[..<end].trimmingCharacters(in: .whitespaces) + "…"
}

struct RecipeDetailView: View {
    let slug: String
    @Bindable var food: FoodViewModel
    @Bindable var auth: AuthStore
    @State private var recipe: Recipe?
    @State private var servings = 1
    @State private var meal = "lunch"
    @State private var logged = false
    var embedded = false

    var body: some View {
        Group {
            if embedded {
                recipePage
            } else {
                DuoPanes(style: .augment) {
                    recipePage
                } controls: {
                    if let recipe {
                        Button(logged ? "Logged" : "Log this meal") {
                            Task {
                                await food.logRecipe(recipe, meal: meal, servings: servings)
                                logged = true
                            }
                        }
                        .font(.headline)
                        .frame(maxWidth: .infinity, minHeight: 56)
                        .background(HTTheme.forest)
                        .foregroundStyle(.white)
                        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                        .buttonStyle(.plain)
                        .disabled(logged)
                        .padding(16)
                    }
                }
            }
        }
        .toolbar {
            if let recipe, let url = recipePublicURL(recipe.slug) {
                ToolbarItem(placement: .topBarTrailing) {
                    ShareLink(
                        item: url,
                        subject: Text(recipe.title),
                        message: Text(recipeShareLine(recipe.description))
                    ) {
                        Image(systemName: "square.and.arrow.up")
                            .foregroundStyle(HTTheme.forest)
                    }
                    .accessibilityLabel("Share")
                }
            }
        }
    }

    private var recipePage: some View {
        ScrollView {
            if let recipe {
                VStack(alignment: .leading, spacing: 14) {
                    AsyncImage(url: recipe.imageUrl.flatMap(URL.init(string:))) { phase in
                        switch phase {
                        case .success(let img): img.resizable().scaledToFill()
                        default: HTTheme.roseBorder
                        }
                    }
                    .duoStage()
                    .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))

                    Text(recipe.title).font(HTTheme.serif).foregroundStyle(HTTheme.forest)
                    if let d = recipe.description { Text(d).foregroundStyle(HTTheme.muted) }

                    if recipe.showNutrition != false {
                        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: 5), spacing: 6) {
                            macro("P", recipe.protein)
                            macro("C", recipe.carbs)
                            macro("Fib", recipe.fiber)
                            macro("F", recipe.fat)
                            macro("kcal", recipe.calories)
                        }
                    }

                    if let ings = recipe.ingredients, !ings.isEmpty {
                        Text("Ingredients").font(.headline).foregroundStyle(HTTheme.forest)
                        ForEach(Array(ings.enumerated()), id: \.offset) { _, ing in
                            Text("• \(ing.amount ?? "") \(ing.unit ?? "") \(ing.name)".replacingOccurrences(of: "  ", with: " "))
                                .font(.subheadline)
                        }
                    }

                    if let steps = recipe.steps, !steps.isEmpty {
                        Text("Steps").font(.headline).foregroundStyle(HTTheme.forest)
                        ForEach(Array(steps.enumerated()), id: \.offset) { i, step in
                            Text("\(i + 1). \(step.text)").font(.subheadline)
                        }
                    }

                    Picker("Meal", selection: $meal) {
                            Text("Breakfast").tag("breakfast")
                            Text("Lunch").tag("lunch")
                            Text("Dinner").tag("dinner")
                            Text("Snack").tag("snack")
                            Text("Drink").tag("drink")
                        }
                        .pickerStyle(.segmented)
                        Stepper("Servings: \(servings)", value: $servings, in: 1...8)
                        Button(logged ? "Logged" : "Log this meal") {
                            Task {
                                await food.logRecipe(recipe, meal: meal, servings: servings)
                                logged = true
                            }
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(HTTheme.forest)
                        .disabled(logged)
                    if recipe.source == "fatsecret" {
                        FatSecretBadge()
                    }
                    if !auth.isSignedIn {
                        Text("Saved on this iPhone. Sign in under You to sync.")
                            .font(.caption)
                            .foregroundStyle(HTTheme.muted)
                    }
                }
                .padding(16)
                .dockBottomPadding()
            } else {
                ProgressView().padding(.top, 80)
            }
        }
        .dockScrollClearance()
            .keyboardTyping()
        .background(HTTheme.cream.ignoresSafeArea())
        .task { recipe = await food.recipe(slug: slug) }
    }

    private func macro(_ label: String, _ value: Int?) -> some View {
        VStack {
            Text("\(value ?? 0)").font(.headline).foregroundStyle(HTTheme.forest)
            Text(label).font(.caption2.weight(.bold)).foregroundStyle(HTTheme.muted)
        }
        .frame(maxWidth: .infinity)
        .padding(8)
        .background(Color.white)
        .clipShape(RoundedRectangle(cornerRadius: 12))
    }
}

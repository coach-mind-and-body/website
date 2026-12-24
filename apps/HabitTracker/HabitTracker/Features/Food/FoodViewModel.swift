import Foundation
import Observation

@MainActor
@Observable
final class FoodViewModel {
    var recipes: [Recipe] = []
    var query = ""
    var mealPlan: MealPlan?
    var plans: [MealPlan] = []
    var shop: [ShoppingItem] = []
    var shopBusy = false
    var shopNote: String?
    var logs: [CalorieLog] = []
    var fasting = FastingDay.empty(dateStr: MountainDate.today())
    var dateStr = MountainDate.today()
    var isLoading = false
    var errorMessage: String?
    var selectedTag: String?
    var mealSlot: String?
    var fatSecretOn = false
    var fatSecretHits: [FatSecretFood] = []
    var estimateBusy = false
    var scanBusy = false

    private let auth: AuthStore
    var isSignedIn: Bool { auth.isSignedIn }
    var sessionEpoch: Int { auth.sessionEpoch }

    init(auth: AuthStore) { self.auth = auth }

    var proteinTotal: Int { logs.reduce(0) { $0 + $1.protein } }
    var carbsTotal: Int { logs.reduce(0) { $0 + $1.carbs } }
    var fiberTotal: Int { logs.reduce(0) { $0 + $1.fiber } }
    var calorieTotal: Int { logs.reduce(0) { $0 + $1.calories } }

    func loadRecipes() async {
        isLoading = true
        defer { isLoading = false }
        do {
            let input = RecipeListInput(
                q: query.isEmpty ? nil : query,
                tag: selectedTag,
                mealSlot: mealSlot,
                favoritesOnly: nil
            )
            recipes = try await auth.client.query("food.listRecipes", input: input)
            errorMessage = nil
        } catch {
            if !error.isCancellation { errorMessage = error.localizedDescription }
        }
    }

    func recipe(slug: String) async -> Recipe? {
        try? await auth.client.query("food.getRecipe", input: SlugInput(slug: slug))
    }

    func loadPlan() async {
        plans = (try? await auth.client.query("food.listMealPlans")) ?? []
        if auth.isSignedIn {
            mealPlan = try? await auth.client.query("food.getMyMealPlan")
            return
        }
        if let id = mealPlan?.id ?? plans.first?.id {
            mealPlan = try? await auth.client.query("food.getMealPlan", input: IdInput(id: id))
        }
    }

    func choosePlan(_ id: Int) async {
        if auth.isSignedIn {
            do {
                let _: SuccessFlag = try await auth.client.mutate(
                    "food.chooseMealPlan",
                    input: MealPlanIdInput(mealPlanId: id)
                )
                errorMessage = nil
            } catch {
                if !error.isCancellation { errorMessage = error.localizedDescription }
            }
        }
        mealPlan = try? await auth.client.query("food.getMealPlan", input: IdInput(id: id))
    }

    func loadShop() async {
        guard auth.isSignedIn else {
            shop = []
            return
        }
        do {
            shop = try await auth.client.query("food.getShoppingList")
        } catch {
            if !error.isCancellation { errorMessage = error.localizedDescription }
        }
    }

    func loadLogs() async {
        if auth.isSignedIn {
            do {
                logs = try await auth.client.query("calories.getLogs", input: DateStrInput(dateStr: dateStr))
            } catch {
                if !error.isCancellation { errorMessage = error.localizedDescription }
            }
            do {
                fasting = try await auth.client.query("calories.getFasting", input: DateStrInput(dateStr: dateStr))
            } catch {
                if !error.isCancellation { errorMessage = error.localizedDescription }
            }
            publishWidgetMeals()
            return
        }
        logs = GuestLocalStore.loadCalories().filter { $0.dateStr == dateStr }
        fasting = GuestLocalStore.loadFasting().first { $0.dateStr == dateStr } ?? .empty(dateStr: dateStr)
        publishWidgetMeals()
    }

    /// Saves the one fasting answer for the open day. Guest answers stay on the device, same as meals.
    func saveFasting(didFast: Bool, hoursText: String, notes: String) async -> String? {
        let trimmedHours = hoursText.trimmingCharacters(in: .whitespacesAndNewlines)
        var hours: Double?
        if didFast, !trimmedHours.isEmpty {
            guard let value = Double(trimmedHours), value >= 0, value <= 72 else {
                return "Use whole hours or halves, like 16 or 18.5."
            }
            let halves = (value * 2).rounded()
            if abs(value * 2 - halves) > 0.001 {
                return "Use whole hours or halves, like 16 or 18.5."
            }
            hours = halves / 2
        }
        let trimmedNotes = notes.trimmingCharacters(in: .whitespacesAndNewlines)
        let entry = FastingDay(
            dateStr: dateStr,
            didFast: didFast,
            hours: hours,
            notes: trimmedNotes.isEmpty ? nil : String(trimmedNotes.prefix(2000)),
            recorded: true
        )
        if auth.isSignedIn {
            do {
                let saved: FastingDay = try await auth.client.mutate(
                    "calories.saveFasting",
                    input: SaveFastingInput(
                        dateStr: entry.dateStr,
                        didFast: entry.didFast,
                        hours: entry.hours,
                        notes: entry.notes
                    )
                )
                fasting = saved
                errorMessage = nil
                return nil
            } catch {
                if error.isCancellation { return nil }
                return error.localizedDescription
            }
        }
        var all = GuestLocalStore.loadFasting()
        if let index = all.firstIndex(where: { $0.dateStr == dateStr }) {
            all[index] = entry
        } else {
            all.insert(entry, at: 0)
        }
        GuestLocalStore.saveFasting(all)
        fasting = entry
        return nil
    }

    func logRecipe(_ recipe: Recipe, meal: String, servings: Int) async {
        let base = max(recipe.servings ?? 1, 1)
        let scale = Double(servings) / Double(base)
        let entry = CalorieLog(
            id: Int(Date().timeIntervalSince1970),
            dateStr: dateStr,
            mealType: meal,
            foodName: recipe.title,
            calories: Int(Double(recipe.calories ?? 0) * scale),
            protein: Int(Double(recipe.protein ?? 0) * scale),
            carbs: Int(Double(recipe.carbs ?? 0) * scale),
            fat: Int(Double(recipe.fat ?? 0) * scale),
            fiber: Int(Double(recipe.fiber ?? 0) * scale),
            recipeId: recipe.id,
            createdAt: Date()
        )
        if auth.isSignedIn {
            do {
                let _: SuccessFlag = try await auth.client.mutate(
                    "calories.addLog",
                    input: AddCalorieInput(
                        dateStr: dateStr,
                        mealType: meal,
                        foodName: recipe.title,
                        calories: entry.calories,
                        protein: entry.protein,
                        carbs: entry.carbs,
                        fat: entry.fat,
                        fiber: entry.fiber,
                        recipeId: recipe.id,
                        servings: servings
                    )
                )
                await loadLogs()
                publishWidgetMeals()
                NotificationCenter.default.post(name: .mbrFoodLogged, object: nil)
            } catch {
                if !error.isCancellation { errorMessage = error.localizedDescription }
            }
            return
        }
        var all = GuestLocalStore.loadCalories()
        all.insert(entry, at: 0)
        GuestLocalStore.saveCalories(all)
        logs = all.filter { $0.dateStr == dateStr }
        publishWidgetMeals()
        NotificationCenter.default.post(name: .mbrFoodLogged, object: nil)
    }

    func buildShop() async -> Bool {
        guard auth.isSignedIn else {
            errorMessage = "Sign in under You to keep a shopping list."
            return false
        }
        guard let id = mealPlan?.id else {
            errorMessage = "Pick a week first."
            return false
        }
        shopBusy = true
        shopNote = nil
        defer { shopBusy = false }
        do {
            let result: ShopBuildResult = try await auth.client.mutate(
                "food.regenerateShoppingList",
                input: MealPlanIdInput(mealPlanId: id)
            )
            await loadShop()
            let n = result.count ?? shop.count
            if n == 0 {
                shopNote = "This week’s recipes don’t have ingredients yet. Add items yourself on Shop."
            } else {
                shopNote = "Added \(n) item\(n == 1 ? "" : "s") from this week."
            }
            errorMessage = nil
            return true
        } catch {
            if !error.isCancellation { errorMessage = error.localizedDescription }
            return false
        }
    }

    func toggleShop(_ item: ShoppingItem) async {
        do {
            let _: SuccessFlag = try await auth.client.mutate(
                "food.setShoppingChecked",
                input: CheckInput(id: item.id, checked: !item.isChecked)
            )
            await loadShop()
        } catch {
            if !error.isCancellation { errorMessage = error.localizedDescription }
        }
    }

    func addShopItem(_ name: String) async {
        do {
            let _: IdInput = try await auth.client.mutate(
                "food.addShoppingItem",
                input: AddShopInput(name: name)
            )
            await loadShop()
        } catch {
            if !error.isCancellation { errorMessage = error.localizedDescription }
        }
    }

    func removeShopItem(_ item: ShoppingItem) async {
        do {
            let _: SuccessFlag = try await auth.client.mutate(
                "food.removeShoppingItem",
                input: IdInput(id: item.id)
            )
            await loadShop()
        } catch {
            if !error.isCancellation { errorMessage = error.localizedDescription }
        }
    }

    func clearCheckedShop() async {
        do {
            let _: SuccessFlag = try await auth.client.mutateEmpty("food.clearCheckedShopping")
            await loadShop()
        } catch {
            if !error.isCancellation { errorMessage = error.localizedDescription }
        }
    }

    func addManual(
        name: String,
        meal: String,
        calories: Int,
        protein: Int,
        carbs: Int,
        fat: Int,
        fiber: Int
    ) async {
        let trimmed = name.trimmingCharacters(in: .whitespaces)
        guard !trimmed.isEmpty else { return }
        if auth.isSignedIn {
            do {
                let _: SuccessFlag = try await auth.client.mutate(
                    "calories.addLog",
                    input: AddCalorieInput(
                        dateStr: dateStr,
                        mealType: meal,
                        foodName: trimmed,
                        calories: calories,
                        protein: protein,
                        carbs: carbs,
                        fat: fat,
                        fiber: fiber
                    )
                )
                await loadLogs()
                publishWidgetMeals()
                NotificationCenter.default.post(name: .mbrFoodLogged, object: nil)
            } catch {
                if !error.isCancellation { errorMessage = error.localizedDescription }
            }
            return
        }
        var all = GuestLocalStore.loadCalories()
        all.insert(
            CalorieLog(
                id: Int(Date().timeIntervalSince1970),
                dateStr: dateStr,
                mealType: meal,
                foodName: trimmed,
                calories: calories,
                protein: protein,
                carbs: carbs,
                fat: fat,
                fiber: fiber,
                createdAt: Date()
            ),
            at: 0
        )
        GuestLocalStore.saveCalories(all)
        logs = all.filter { $0.dateStr == dateStr }
        publishWidgetMeals()
        NotificationCenter.default.post(name: .mbrFoodLogged, object: nil)
    }

    func deleteLog(_ log: CalorieLog) async {
        if auth.isSignedIn {
            _ = try? await auth.client.mutate(
                "calories.deleteLog",
                input: DeleteCalorieInput(id: log.id, dateStr: dateStr)
            ) as SuccessFlag
            await loadLogs()
            publishWidgetMeals()
            NotificationCenter.default.post(name: .mbrFoodLogged, object: nil)
            return
        }
        let all = GuestLocalStore.loadCalories().filter { $0.id != log.id }
        GuestLocalStore.saveCalories(all)
        logs = all.filter { $0.dateStr == dateStr }
        publishWidgetMeals()
        NotificationCenter.default.post(name: .mbrFoodLogged, object: nil)
    }

    func updateLog(
        _ log: CalorieLog,
        name: String,
        meal: String,
        calories: Int,
        protein: Int,
        carbs: Int,
        fat: Int,
        fiber: Int
    ) async {
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }
        if auth.isSignedIn {
            do {
                let _: SuccessFlag = try await auth.client.mutate(
                    "calories.updateLog",
                    input: UpdateCalorieInput(
                        id: log.id,
                        dateStr: dateStr,
                        mealType: meal,
                        foodName: trimmed,
                        calories: calories,
                        protein: protein,
                        carbs: carbs,
                        fat: fat,
                        fiber: fiber
                    )
                )
                await loadLogs()
                errorMessage = nil
                publishWidgetMeals()
                NotificationCenter.default.post(name: .mbrFoodLogged, object: nil)
            } catch {
                if !error.isCancellation { errorMessage = error.localizedDescription }
            }
            return
        }
        var all = GuestLocalStore.loadCalories()
        guard let index = all.firstIndex(where: { $0.id == log.id }) else { return }
        all[index].mealType = meal
        all[index].foodName = trimmed
        all[index].calories = calories
        all[index].protein = protein
        all[index].carbs = carbs
        all[index].fat = fat
        all[index].fiber = fiber
        GuestLocalStore.saveCalories(all)
        logs = all.filter { $0.dateStr == dateStr }
        errorMessage = nil
        publishWidgetMeals()
        NotificationCenter.default.post(name: .mbrFoodLogged, object: nil)
    }

    func checkFatSecret() async {
        let status: FatSecretStatus? = try? await auth.client.query("food.fatsecretStatus")
        fatSecretOn = status?.configured == true
    }

    func fatSecretDetail(_ foodId: String) async -> FatSecretFood? {
        try? await auth.client.query(
            "food.fatsecretGetFood",
            input: FatSecretFoodIdInput(foodId: foodId)
        )
    }

    func searchFatSecret(_ q: String) async {
        let trimmed = q.trimmingCharacters(in: .whitespaces)
        guard fatSecretOn, !trimmed.isEmpty else {
            fatSecretHits = []
            return
        }
        do {
            let payload: FatSecretFoodsPayload = try await auth.client.query(
                "food.fatsecretSearchFoods",
                input: FatSecretSearchInput(q: trimmed)
            )
            fatSecretHits = payload.foods
            errorMessage = nil
        } catch {
            if error.isCancellation { return }
            errorMessage = error.localizedDescription
            fatSecretHits = []
        }
    }

    func estimateText(_ name: String) async -> FoodEstimate? {
        let trimmed = name.trimmingCharacters(in: .whitespaces)
        guard !trimmed.isEmpty else { return nil }
        estimateBusy = true
        defer { estimateBusy = false }
        do {
            let result: FoodEstimate = try await auth.client.mutate(
                "calories.analyzeFoodText",
                input: AnalyzeTextInput(foodName: trimmed, deviceId: AppConfig.deviceId)
            )
            errorMessage = nil
            return result
        } catch {
            if !error.isCancellation { errorMessage = error.localizedDescription }
            return nil
        }
    }

    func scanWrittenLog(_ images: [String]) async -> WrittenLogScanResult? {
        guard auth.isSignedIn else {
            errorMessage = "Sign in under You to scan a written log."
            return nil
        }
        guard !images.isEmpty else { return nil }
        scanBusy = true
        defer { scanBusy = false }
        do {
            let result: WrittenLogScanResult = try await auth.client.mutate(
                "calories.analyzeWrittenFoodLog",
                input: AnalyzeWrittenLogInput(images: images.map { WrittenLogImageInput(imageBase64: $0) })
            )
            errorMessage = nil
            return result
        } catch {
            if !error.isCancellation { errorMessage = error.localizedDescription }
            return nil
        }
    }

    func saveWrittenLogs(_ logs: [BatchCalorieLogInput]) async -> Bool {
        guard auth.isSignedIn else {
            errorMessage = "Sign in under You to save a scanned log."
            return false
        }
        guard !logs.isEmpty else { return false }
        scanBusy = true
        defer { scanBusy = false }
        do {
            let _: AddLogsResult = try await auth.client.mutate(
                "calories.addLogs",
                input: AddLogsInput(logs: logs)
            )
            let days = Set(logs.map(\.dateStr))
            if days.count == 1, let day = days.first {
                dateStr = day
            }
            await loadLogs()
            publishWidgetMeals()
            NotificationCenter.default.post(name: .mbrFoodLogged, object: nil)
            errorMessage = nil
            return true
        } catch {
            if !error.isCancellation { errorMessage = error.localizedDescription }
            return false
        }
    }

    func estimateImage(_ base64: String, hint: String?) async -> FoodEstimate? {
        estimateBusy = true
        defer { estimateBusy = false }
        do {
            let result: FoodEstimate = try await auth.client.mutate(
                "calories.analyzeFoodImage",
                input: AnalyzeImageInput(imageBase64: base64, userHint: hint, deviceId: AppConfig.deviceId)
            )
            errorMessage = nil
            return result
        } catch {
            if !error.isCancellation { errorMessage = error.localizedDescription }
            return nil
        }
    }

    func favorite(_ recipe: Recipe) async {
        guard auth.isSignedIn else { return }
        _ = try? await auth.client.mutate(
            "food.toggleFavorite",
            input: FavoriteInput(recipeId: recipe.id)
        ) as FavoriteResult
        await loadRecipes()
    }

    func publishWidgetMeals() {
        guard dateStr == MountainDate.today() else { return }
        WidgetSync.setMeals(calories: calorieTotal, proteinGrams: proteinTotal)
    }
}

private struct SaveFastingInput: Encodable {
    var dateStr: String
    var didFast: Bool
    var hours: Double?
    var notes: String?
}

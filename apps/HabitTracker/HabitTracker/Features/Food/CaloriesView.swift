import PhotosUI
import SwiftUI
import UIKit

@MainActor
@Observable
final class FoodPaneBridge {
    var log: CalorieLog?
    var recipeSlug: String?
}

struct CaloriesView: View {
    @Bindable var food: FoodViewModel
    @Bindable var auth: AuthStore
    var pane: FoodPaneBridge? = nil
    @Environment(\.duoPosture) private var posture
    @State private var showLog = false
    @State private var showScan = false
    @State private var meal = "lunch"

    private let meals = ["breakfast", "lunch", "dinner", "snack", "drink"]

    var body: some View {
        DuoNested(style: .augment) {
        if posture.isOpenDisplay {
            openTodayLog
        } else {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                dateRow
                FastingTodayCard(food: food)

                LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 12) {
                    macroChip("Protein", "\(food.proteinTotal)g")
                    macroChip("Carbs", "\(food.carbsTotal)g")
                    macroChip("Fiber", "\(food.fiberTotal)g")
                    macroChip("Calories", "\(food.calorieTotal)")
                }

                Button {
                    meal = suggestedMeal
                    showLog = true
                } label: {
                    Text("Log food")
                        .font(.headline)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 16)
                        .background(HTTheme.forest)
                        .foregroundStyle(.white)
                        .clipShape(RoundedRectangle(cornerRadius: 16))
                }
                .buttonStyle(.plain)

                Button {
                    showScan = true
                } label: {
                    Text("Scan my written log")
                        .font(.headline)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 16)
                        .background(Color.white)
                        .foregroundStyle(HTTheme.forest)
                        .clipShape(RoundedRectangle(cornerRadius: 16))
                        .overlay(RoundedRectangle(cornerRadius: 16).stroke(HTTheme.roseBorder))
                }
                .buttonStyle(.plain)

                if let err = food.errorMessage {
                    Text(err).font(.subheadline).foregroundStyle(.red)
                }

                if food.logs.isEmpty {
                    VStack(alignment: .leading, spacing: 8) {
                        Text("Nothing logged yet")
                            .font(.headline)
                            .foregroundStyle(HTTheme.forest)
                        Text("Tap Log food, or scan a page you already wrote. You can still type a meal, snap the plate, or search a packaged item.")
                            .font(.subheadline)
                            .foregroundStyle(HTTheme.muted)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    .padding(18)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(Color.white)
                    .clipShape(RoundedRectangle(cornerRadius: 18))
                    .overlay(RoundedRectangle(cornerRadius: 18).stroke(HTTheme.roseBorder))
                } else {
                    ForEach(meals, id: \.self) { slot in
                        let items = food.logs.filter { $0.mealType == slot }
                        if !items.isEmpty {
                            Text(slot.capitalized)
                                .font(.subheadline.weight(.semibold))
                                .foregroundStyle(HTTheme.gold)
                                .padding(.top, 4)
                            ForEach(items) { log in
                                if posture.isOpenDisplay, let pane {
                                    HStack(alignment: .top, spacing: 8) {
                                        Button {
                                            pane.recipeSlug = nil
                                            pane.log = log
                                        } label: {
                                            logSummary(log)
                                        }
                                        .buttonStyle(.plain)
                                        deleteLog(log)
                                    }
                                    .padding(16)
                                    .frame(maxWidth: .infinity, alignment: .leading)
                                    .background(pane.log?.id == log.id ? HTTheme.gold.opacity(0.16) : Color.white)
                                    .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
                                    .overlay(
                                        RoundedRectangle(cornerRadius: 24, style: .continuous)
                                            .stroke(pane.log?.id == log.id ? HTTheme.gold : HTTheme.roseBorder, lineWidth: 1)
                                    )
                                } else {
                                    logRow(log)
                                }
                            }
                        }
                    }
                }
            }
            .padding(16)
        }
        .dockScrollClearance()
        }
        } controls: {
            DuoControlWell {
                Text("\(food.proteinTotal)g protein · \(food.calorieTotal) cal")
                    .font(.title3.weight(.semibold))
                    .foregroundStyle(HTTheme.forest)
                Button("Log food") {
                    meal = suggestedMeal
                    showLog = true
                }
                .font(.headline)
                .frame(maxWidth: .infinity, minHeight: 52)
                .background(HTTheme.forest)
                .foregroundStyle(.white)
                .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                .buttonStyle(.plain)
                Button("Scan my written log") { showScan = true }
                    .font(.headline)
                    .frame(maxWidth: .infinity, minHeight: 52)
                    .foregroundStyle(HTTheme.forest)
            }
        }
        .keyboardTyping()
        .background(HTTheme.cream.ignoresSafeArea())
        .task(id: food.sessionEpoch) {
            await food.loadLogs()
            await food.checkFatSecret()
        }
        .refreshable { await food.loadLogs() }
        .sheet(isPresented: $showLog) {
            LogFoodSheet(food: food, meal: $meal)
        }
        .sheet(isPresented: $showScan) {
            WrittenLogScanSheet(food: food)
        }
        .onAppear { openPendingFood() }
        .onReceive(NotificationCenter.default.publisher(for: .mbrOpenDeepLink)) { _ in
            openPendingFood()
        }
    }

    private func openPendingFood() {
        guard let pending = FoodIntentStore.pending else { return }
        FoodIntentStore.pending = nil
        if pending == "scan" {
            showScan = true
        } else if pending == "log" {
            meal = suggestedMeal
            showLog = true
        }
    }

    private var suggestedMeal: String {
        let hour = Calendar.current.component(.hour, from: Date())
        switch hour {
        case 0..<10: return "breakfast"
        case 10..<15: return "lunch"
        case 15..<21: return "dinner"
        default: return "snack"
        }
    }

    /// Open inner display only. Tabs stay in the food hub. This pane is the day and the log.
    private var openTodayLog: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                openDateRow
                FastingTodayCard(food: food)
                if let err = food.errorMessage {
                    Text(err).font(.subheadline).foregroundStyle(.red)
                }
                if food.logs.isEmpty {
                    Text("Nothing logged yet. Tap Log food or Scan to start.")
                        .font(.subheadline)
                        .foregroundStyle(HTTheme.muted)
                        .fixedSize(horizontal: false, vertical: true)
                } else {
                    ForEach(FoodMealGrouping.sections(food.logs)) { section in
                        Text(section.title)
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(HTTheme.gold)
                            .padding(.top, 4)
                        ForEach(section.items) { log in
                            openLogRow(log)
                        }
                    }
                }
            }
            .padding(16)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .dockScrollClearance()
    }

    private var openDateRow: some View {
        HStack {
            Button("←") { shiftOpenDay(-1) }
            Spacer()
            Text(food.dateStr == MountainDate.today() ? "Today" : MountainDate.friendly(food.dateStr))
                .font(.title3.weight(.semibold))
            Spacer()
            Button("→") { shiftOpenDay(1) }
        }
        .foregroundStyle(HTTheme.gold)
    }

    private func shiftOpenDay(_ days: Int) {
        pane?.log = nil
        Task {
            food.dateStr = MountainDate.shift(food.dateStr, days: days)
            await food.loadLogs()
        }
    }

    private func openLogRow(_ log: CalorieLog) -> some View {
        let selected = pane?.log?.id == log.id
        return HStack(alignment: .top, spacing: 8) {
            Button {
                pane?.recipeSlug = nil
                pane?.log = log
            } label: {
                HStack {
                    if let key = log.imageUrl, key.hasPrefix("food-logs/") {
                        FoodLogPhoto(key: key, token: auth.token)
                            .frame(width: 44, height: 44)
                            .clipShape(RoundedRectangle(cornerRadius: 10))
                    }
                    VStack(alignment: .leading, spacing: 4) {
                        Text(log.foodName)
                            .font(.headline)
                            .foregroundStyle(HTTheme.forest)
                            .multilineTextAlignment(.leading)
                        Text("\(log.protein)g protein")
                            .font(.subheadline)
                            .foregroundStyle(HTTheme.muted)
                    }
                    Spacer(minLength: 0)
                }
            }
            .buttonStyle(.plain)
            deleteLog(log)
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(selected ? HTTheme.gold.opacity(0.16) : Color.white)
        .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 24, style: .continuous)
                .stroke(selected ? HTTheme.gold : HTTheme.roseBorder, lineWidth: 1)
        )
    }

    private struct FastingTodayCard: View {
        @Bindable var food: FoodViewModel
        @Environment(\.accessibilityReduceMotion) private var reduceMotion
        @State private var answered = false
        @State private var didFast = false
        @State private var hours = ""
        @State private var notes = ""
        @State private var notice: String?
        @State private var expanded = false

        private var rowAnimation: Animation? {
            if reduceMotion { return nil }
            return .easeInOut(duration: 0.28)
        }

        /// A saved answer for the day that is on screen. A previous day must not fill this row.
        private var savedToday: Bool {
            food.fasting.recorded && food.fasting.dateStr == food.dateStr
        }

        private var summary: String {
            if food.fasting.didFast {
                if let value = food.fasting.hours {
                    return "Fasted \(hoursLabel(value)) hrs"
                }
                return "Fasted"
            }
            return "Didn't fast"
        }

        var body: some View {
            HTCard(spacing: expanded ? 10 : 0) {
                if savedToday && !expanded {
                    Button {
                        pull()
                        expanded = true
                    } label: {
                        HStack(spacing: 8) {
                            Text(summary)
                                .font(.subheadline.weight(.semibold))
                                .foregroundStyle(HTTheme.forest)
                                .lineLimit(1)
                            Spacer(minLength: 8)
                            Image(systemName: "chevron.down")
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(HTTheme.gold)
                                .accessibilityHidden(true)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .accessibilityHint("Edits today's fast")
                } else {
                    HStack(spacing: 8) {
                        Text("Did you fast today?")
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(HTTheme.forest)
                            .lineLimit(1)
                            .minimumScaleFactor(0.85)
                        Spacer(minLength: 8)
                        choice("Yes", selected: answered && didFast) { choose(true) }
                        choice("No", selected: answered && !didFast) { choose(false) }
                        if expanded {
                            Button {
                                collapse()
                            } label: {
                                Image(systemName: "chevron.up")
                                    .font(.caption.weight(.semibold))
                                    .foregroundStyle(HTTheme.gold)
                                    .frame(width: 28, height: 28)
                            }
                            .buttonStyle(.plain)
                            .accessibilityLabel("Close")
                        }
                    }
                }
                if expanded {
                    editor
                        .transition(.opacity.combined(with: .move(edge: .top)))
                }
            }
            .animation(rowAnimation, value: expanded)
            .animation(rowAnimation, value: didFast)
            .onAppear(perform: pull)
            .onChange(of: food.dateStr) { _, _ in
                answered = false
                didFast = false
                hours = ""
                notes = ""
                notice = nil
                expanded = false
            }
            .onChange(of: food.fasting) { _, next in
                guard next.dateStr == food.dateStr else { return }
                pull()
            }
        }

        private var editor: some View {
            VStack(alignment: .leading, spacing: 10) {
                if answered && didFast {
                    TextField("Hours fasted", text: $hours)
                        .keyboardType(.decimalPad)
                        .textFieldStyle(.roundedBorder)
                }
                TextField("Fasting notes", text: $notes, axis: .vertical)
                    .lineLimit(2...4)
                    .textFieldStyle(.roundedBorder)
                if let notice {
                    Text(notice)
                        .font(.caption)
                        .foregroundStyle(.red)
                }
                Button("Save fasting") {
                    Task {
                        let error = await food.saveFasting(didFast: didFast, hoursText: hours, notes: notes)
                        if let error {
                            notice = error
                        } else {
                            notice = nil
                            expanded = false
                        }
                    }
                }
                .font(.headline)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 12)
                .background(HTTheme.gold)
                .foregroundStyle(Color.white)
                .clipShape(RoundedRectangle(cornerRadius: 16))
                .buttonStyle(.plain)
                .disabled(!answered)
            }
        }

        private func choose(_ fasting: Bool) {
            answered = true
            didFast = fasting
            if !fasting { hours = "" }
            notice = nil
            expanded = true
        }

        private func collapse() {
            notice = nil
            expanded = false
            pull()
        }

        private func hoursLabel(_ value: Double) -> String {
            value.truncatingRemainder(dividingBy: 1) == 0 ? String(Int(value)) : String(value)
        }

        private func pull() {
            answered = food.fasting.recorded
            didFast = food.fasting.didFast
            if let value = food.fasting.hours {
                hours = hoursLabel(value)
            } else {
                hours = ""
            }
            notes = food.fasting.notes ?? ""
        }

        private func choice(_ title: String, selected: Bool, action: @escaping () -> Void) -> some View {
            Button(title, action: action)
                .font(.subheadline.weight(.semibold))
                .padding(.horizontal, 16)
                .padding(.vertical, 8)
                .background(selected ? HTTheme.forest : Color.white)
                .foregroundStyle(selected ? Color.white : HTTheme.forest)
                .clipShape(Capsule())
                .overlay(Capsule().stroke(HTTheme.roseBorder))
                .buttonStyle(.plain)
        }
    }

    private var dateRow: some View {
        HStack {
            Button("←") {
                Task {
                    food.dateStr = MountainDate.shift(food.dateStr, days: -1)
                    await food.loadLogs()
                }
            }
            Spacer()
            Text(food.dateStr == MountainDate.today() ? "Today" : MountainDate.friendly(food.dateStr))
                .font(.title3.weight(.semibold))
            Spacer()
            Button("→") {
                Task {
                    food.dateStr = MountainDate.shift(food.dateStr, days: 1)
                    await food.loadLogs()
                }
            }
        }
        .foregroundStyle(HTTheme.gold)
    }

    private func logRow(_ log: CalorieLog) -> some View {
        HTCard {
            HStack {
                logSummary(log)
                Spacer()
                deleteLog(log)
            }
        }
    }

    private func logSummary(_ log: CalorieLog) -> some View {
        HStack {
            if let key = log.imageUrl, key.hasPrefix("food-logs/") {
                FoodLogPhoto(key: key, token: auth.token)
                    .frame(width: 44, height: 44)
                    .clipShape(RoundedRectangle(cornerRadius: 10))
            }
            VStack(alignment: .leading, spacing: 4) {
                Text(log.foodName)
                    .font(.headline)
                    .foregroundStyle(HTTheme.forest)
                Text("\(log.protein)g protein · \(log.carbs)g carbs · \(log.fiber)g fiber · \(log.calories) cal")
                    .font(.subheadline)
                    .foregroundStyle(HTTheme.muted)
            }
            Spacer(minLength: 0)
        }
    }

    private func deleteLog(_ log: CalorieLog) -> some View {
        Button(role: .destructive) {
            Task { await food.deleteLog(log) }
        } label: {
            Image(systemName: "trash")
        }
    }

    private func macroChip(_ label: String, _ value: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label.uppercased())
                .font(.caption.weight(.bold))
                .foregroundStyle(HTTheme.muted)
            Text(value)
                .font(.title.weight(.bold))
                .foregroundStyle(HTTheme.forest)
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.white)
        .clipShape(RoundedRectangle(cornerRadius: 18))
        .overlay(RoundedRectangle(cornerRadius: 18).stroke(HTTheme.roseBorder))
    }
}

/// Right pane for the Food tab on the open inner display.
struct FoodOpenPane: View {
    @Bindable var food: FoodViewModel
    @Bindable var auth: AuthStore
    var pane: FoodPaneBridge
    @State private var meal = "lunch"
    @State private var showLog = false
    @State private var showScan = false

    var body: some View {
        VStack(spacing: 0) {
            if pane.recipeSlug != nil || pane.log != nil {
                HStack {
                    Button {
                        pane.log = nil
                        pane.recipeSlug = nil
                    } label: {
                        HStack(spacing: 4) {
                            Image(systemName: "chevron.backward")
                                .font(.caption.weight(.bold))
                            Text("Close")
                                .font(.subheadline.weight(.semibold))
                        }
                        .foregroundStyle(HTTheme.forest)
                        .padding(.horizontal, 12)
                        .padding(.vertical, 6)
                        .background(HTTheme.gold.opacity(0.2))
                        .clipShape(Capsule())
                    }
                    .buttonStyle(.plain)
                    Spacer()
                }
                .padding(.horizontal, 16)
                .padding(.top, 10)
            }
            if let slug = pane.recipeSlug {
                RecipeDetailView(slug: slug, food: food, auth: auth, embedded: true)
            } else if let log = pane.log {
                ScrollView {
                    HTCard {
                        Text(log.mealType.capitalized)
                            .font(.caption.weight(.bold))
                            .foregroundStyle(HTTheme.gold)
                        Text(log.foodName)
                            .font(HTTheme.title)
                            .foregroundStyle(HTTheme.forest)
                        Text("\(log.protein)g protein · \(log.carbs)g carbs · \(log.fiber)g fiber · \(log.calories) cal")
                            .foregroundStyle(HTTheme.muted)
                    }
                    .padding(16)
                }
            } else {
                ScrollView {
                    VStack(alignment: .leading, spacing: 14) {
                        Button {
                            showLog = true
                        } label: {
                            Text("Log food")
                                .font(.title3.weight(.bold))
                                .frame(maxWidth: .infinity, minHeight: 64)
                                .background(HTTheme.forest)
                                .foregroundStyle(.white)
                                .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
                        }
                        .buttonStyle(.plain)
                        Button {
                            showScan = true
                        } label: {
                            Text("Scan my written log")
                                .font(.title3.weight(.bold))
                                .frame(maxWidth: .infinity, minHeight: 64)
                                .background(Color.white)
                                .foregroundStyle(HTTheme.forest)
                                .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
                                .overlay(RoundedRectangle(cornerRadius: 18).stroke(HTTheme.roseBorder))
                        }
                        .buttonStyle(.plain)
                        macroBar("Protein", food.proteinTotal, 100, "g")
                        macroBar("Carbs", food.carbsTotal, 200, "g")
                        macroBar("Fiber", food.fiberTotal, 30, "g")
                        macroBar("Calories", food.calorieTotal, 2000, "")
                    }
                    .padding(16)
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .background(HTTheme.cream)
        .task { await food.loadLogs() }
        .sheet(isPresented: $showLog) {
            LogFoodSheet(food: food, meal: $meal)
        }
        .sheet(isPresented: $showScan) {
            WrittenLogScanSheet(food: food)
        }
    }

    private func macroBar(_ title: String, _ value: Int, _ goal: Int, _ unit: String) -> some View {
        let fill = min(1, Double(value) / Double(max(goal, 1)))
        return VStack(alignment: .leading, spacing: 6) {
            HStack {
                Text(title)
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(HTTheme.forest)
                Spacer()
                Text("\(value)\(unit) / \(goal)\(unit)")
                    .font(.caption.weight(.bold))
                    .foregroundStyle(HTTheme.muted)
            }
            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    Capsule().fill(HTTheme.roseBorder)
                    Capsule()
                        .fill(HTTheme.gold)
                        .frame(width: max(8, geo.size.width * fill))
                }
            }
            .frame(height: 10)
        }
        .padding(12)
        .background(Color.white)
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
    }
}

/// Right pane for Food → Today on the open inner display.
/// Totals and the log form live here once. Recipes, Week, and Shop keep `FoodOpenPane`.
struct FoodTodayOpenPane: View {
    @Bindable var food: FoodViewModel
    @Bindable var auth: AuthStore
    var pane: FoodPaneBridge
    @State private var meal = "lunch"
    @State private var showLog = false
    @State private var showScan = false
    @State private var proteinGoal = 100
    @State private var fiberGoal = 25

    var body: some View {
        Group {
            if let log = pane.log {
                editPane(log)
            } else {
                totals
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .background(HTTheme.cream)
        .task(id: food.sessionEpoch) { await loadGoals() }
        .onChange(of: food.logs.map(\.id)) { _, ids in
            if let id = pane.log?.id, !ids.contains(id) {
                pane.log = nil
            }
        }
        .sheet(isPresented: $showLog) {
            LogFoodSheet(food: food, meal: $meal)
        }
        .sheet(isPresented: $showScan) {
            WrittenLogScanSheet(food: food)
        }
    }

    private var totals: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                proteinCard
                VStack(alignment: .leading, spacing: 14) {
                    smallBar("Carbs", food.carbsTotal, "g", scale: 200)
                    smallBar("Fiber", food.fiberTotal, "g", scale: fiberGoal)
                    smallBar("Calories", food.calorieTotal, "", scale: 2000)
                }
                .padding(14)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(Color.white)
                .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).stroke(HTTheme.roseBorder))

                Button {
                    meal = suggestedMeal
                    showLog = true
                } label: {
                    Text("Log food")
                        .font(.title3.weight(.bold))
                        .frame(maxWidth: .infinity, minHeight: 64)
                        .background(HTTheme.forest)
                        .foregroundStyle(.white)
                        .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
                }
                .buttonStyle(.plain)

                Button {
                    showScan = true
                } label: {
                    Text("Scan my written log")
                        .font(.title3.weight(.bold))
                        .frame(maxWidth: .infinity, minHeight: 64)
                        .background(Color.white)
                        .foregroundStyle(HTTheme.forest)
                        .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
                        .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).stroke(HTTheme.roseBorder))
                }
                .buttonStyle(.plain)
            }
            .padding(16)
        }
    }

    private var proteinCard: some View {
        let goal = max(proteinGoal, 1)
        let fill = min(1, Double(food.proteinTotal) / Double(goal))
        let percent = Int((fill * 100).rounded())
        return VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .firstTextBaseline) {
                Text("PROTEIN")
                    .font(.caption.weight(.bold))
                    .foregroundStyle(HTTheme.muted)
                Spacer()
                Text("\(percent)%")
                    .font(.subheadline.weight(.bold))
                    .foregroundStyle(fill >= 1 ? HTTheme.forest : HTTheme.gold)
            }
            HStack(alignment: .firstTextBaseline, spacing: 0) {
                Text("\(food.proteinTotal)g")
                    .font(.largeTitle.weight(.bold))
                    .foregroundStyle(HTTheme.forest)
                Text(" / \(proteinGoal)g")
                    .font(.title3.weight(.semibold))
                    .foregroundStyle(HTTheme.muted)
            }
            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    Capsule().fill(HTTheme.roseBorder)
                    Capsule()
                        .fill(fill >= 1 ? HTTheme.forest : HTTheme.gold)
                        .frame(width: food.proteinTotal == 0 ? 0 : max(8, geo.size.width * fill))
                }
            }
            .frame(height: 18)
            .accessibilityLabel("Protein \(food.proteinTotal) of \(proteinGoal) grams")
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.white)
        .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).stroke(HTTheme.roseBorder))
    }

    private func smallBar(_ title: String, _ value: Int, _ unit: String, scale: Int) -> some View {
        let fill = min(1, Double(value) / Double(max(scale, 1)))
        return VStack(alignment: .leading, spacing: 4) {
            HStack {
                Text(title)
                    .font(.caption.weight(.bold))
                    .foregroundStyle(HTTheme.muted)
                Spacer()
                Text(unit.isEmpty ? "\(value)" : "\(value)\(unit)")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(HTTheme.forest)
            }
            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    Capsule().fill(HTTheme.roseBorder)
                    Capsule()
                        .fill(HTTheme.gold)
                        .frame(width: value == 0 ? 0 : max(6, geo.size.width * fill))
                }
            }
            .frame(height: 6)
        }
    }

    private func editPane(_ log: CalorieLog) -> some View {
        VStack(spacing: 0) {
            HStack {
                Button {
                    pane.log = nil
                } label: {
                    Image(systemName: "chevron.backward")
                        .font(.body.weight(.semibold))
                        .foregroundStyle(HTTheme.forest)
                        .frame(width: 44, height: 44)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Back to totals")
                Spacer()
            }
            .padding(.leading, 8)
            LogFoodSheet(
                food: food,
                meal: $meal,
                existing: log,
                embedded: true,
                onFinished: { pane.log = nil }
            )
            .id(log.id)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
    }

    private var suggestedMeal: String {
        let hour = Calendar.current.component(.hour, from: Date())
        switch hour {
        case 0..<10: return "breakfast"
        case 10..<15: return "lunch"
        case 15..<21: return "dinner"
        default: return "snack"
        }
    }

    private func loadGoals() async {
        let habits: [Habit]
        if auth.isSignedIn {
            let payload: HabitsPayload? = try? await auth.client.query(
                "habit.getUserHabits",
                input: FromDateInput(fromDate: food.dateStr)
            )
            habits = payload?.habits.filter { $0.isActive != false } ?? []
        } else {
            habits = GuestLocalStore.loadHabits()
        }
        let protein = habits.first { $0.isNumeric && $0.title.lowercased().contains("protein") }?.targetValue ?? 0
        proteinGoal = protein > 0 ? protein : 100
        let fiber = habits.first { $0.isNumeric && $0.title.lowercased().contains("fiber") }?.targetValue ?? 0
        fiberGoal = fiber > 0 ? fiber : 25
    }
}

/// Breakfast, Lunch, Dinner, Snacks. `mealType` wins when it is one of the known meals.
/// Otherwise Mountain time: before 11:00 breakfast, 11:00–16:00 lunch, 16:00–21:00 dinner, else snacks.
enum FoodMealGrouping {
    struct Section: Identifiable {
        var title: String
        var items: [CalorieLog]
        var id: String { title }
    }

    static func sections(_ logs: [CalorieLog]) -> [Section] {
        let order: [(key: String, title: String)] = [
            ("breakfast", "Breakfast"),
            ("lunch", "Lunch"),
            ("dinner", "Dinner"),
            ("snack", "Snacks"),
            ("drink", "Drink"),
        ]
        var buckets: [String: [CalorieLog]] = [:]
        for log in logs {
            buckets[bucket(for: log), default: []].append(log)
        }
        return order.compactMap { pair in
            guard let items = buckets[pair.key], !items.isEmpty else { return nil }
            return Section(title: pair.title, items: items)
        }
    }

    private static func bucket(for log: CalorieLog) -> String {
        let raw = log.mealType.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        switch raw {
        case "breakfast", "lunch", "dinner", "snack", "drink":
            return raw
        case "snacks":
            return "snack"
        default:
            return bucketByTime(log.createdAt)
        }
    }

    private static func bucketByTime(_ date: Date?) -> String {
        guard let date else { return "snack" }
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = AppConfig.mountainTimeZone
        let hour = calendar.component(.hour, from: date)
        switch hour {
        case ..<11: return "breakfast"
        case 11..<16: return "lunch"
        case 16..<21: return "dinner"
        default: return "snack"
        }
    }
}

struct LogFoodSheet: View {
    @Bindable var food: FoodViewModel
    @Binding var meal: String
    var existing: CalorieLog? = nil
    var embedded: Bool = false
    var onFinished: (() -> Void)? = nil
    @Environment(\.dismiss) private var dismiss
    @FocusState private var focused: Bool

    @State private var name = ""
    @State private var calories = 0
    @State private var protein = 0
    @State private var proteinText = ""
    @State private var carbs = 0
    @State private var fat = 0
    @State private var fiber = 0
    @State private var showFullMacros = false
    @State private var fsQuery = ""
    @State private var fatSecretBusy = false
    @State private var photoItem: PhotosPickerItem?
    @State private var showCamera = false
    @State private var showPackaged = false
    @State private var didPrefill = false

    private let meals = ["breakfast", "lunch", "dinner", "snack", "drink"]

    var body: some View {
        if embedded {
            editor
        } else {
            NavigationStack {
                editor
                    .navigationTitle("Log food")
                    .navigationBarTitleDisplayMode(.inline)
                    .toolbar {
                        ToolbarItem(placement: .cancellationAction) {
                            Button("Cancel") { dismiss() }
                        }
                        ToolbarItemGroup(placement: .keyboard) {
                            Spacer()
                            Button("Done") { focused = false }
                        }
                    }
            }
        }
    }

    private var editor: some View {
        ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    VStack(alignment: .leading, spacing: 10) {
                        Text("Which meal?")
                            .font(.headline)
                            .foregroundStyle(HTTheme.forest)
                        LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible()), GridItem(.flexible())], spacing: 8) {
                            ForEach(meals, id: \.self) { slot in
                                Button {
                                    meal = slot
                                } label: {
                                    Text(slot.capitalized)
                                        .font(.subheadline.weight(.bold))
                                        .frame(maxWidth: .infinity)
                                        .padding(.vertical, 12)
                                        .background(meal == slot ? HTTheme.forest : Color.white)
                                        .foregroundStyle(meal == slot ? Color.white : HTTheme.forest)
                                        .clipShape(RoundedRectangle(cornerRadius: 12))
                                        .overlay(RoundedRectangle(cornerRadius: 12).stroke(HTTheme.roseBorder))
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }

                    VStack(alignment: .leading, spacing: 8) {
                        Text("What did you eat?")
                            .font(.headline)
                            .foregroundStyle(HTTheme.forest)
                        TextField("Chicken, leftover chili, yogurt…", text: $name, axis: .vertical)
                            .lineLimit(2...4)
                            .padding(14)
                            .background(HTTheme.cream)
                            .clipShape(RoundedRectangle(cornerRadius: 14))
                            .focused($focused)

                        HStack(spacing: 10) {
                            actionButton(title: "Estimate", system: "sparkles") {
                                Task { await runTextAI() }
                            }
                            .disabled(name.trimmingCharacters(in: .whitespaces).isEmpty || food.estimateBusy)

                            PhotosPicker(selection: $photoItem, matching: .images) {
                                actionLabel(title: "Photo", system: "photo")
                            }

                            Button {
                                showCamera = true
                            } label: {
                                actionLabel(title: "Camera", system: "camera")
                            }
                            .buttonStyle(.plain)
                        }

                        if food.estimateBusy {
                            HStack(spacing: 8) {
                                ProgressView()
                                Text("Estimating…")
                                    .font(.subheadline)
                                    .foregroundStyle(HTTheme.muted)
                            }
                        }

                        if let err = food.errorMessage, !food.estimateBusy {
                            Text(err)
                                .font(.subheadline)
                                .foregroundStyle(.red)
                        }
                    }

                    if food.fatSecretOn {
                        DisclosureGroup("Search a packaged food instead", isExpanded: $showPackaged) {
                            VStack(alignment: .leading, spacing: 10) {
                                Text("Bars, yogurt cups, restaurant items with a label.")
                                    .font(.subheadline)
                                    .foregroundStyle(HTTheme.muted)
                                HStack {
                                    TextField("Search…", text: $fsQuery)
                                        .padding(12)
                                        .background(HTTheme.cream)
                                        .clipShape(RoundedRectangle(cornerRadius: 12))
                                    Button("Search") {
                                        Task { await food.searchFatSecret(fsQuery) }
                                    }
                                    .font(.subheadline.weight(.bold))
                                    .foregroundStyle(HTTheme.forest)
                                }
                                ForEach(food.fatSecretHits.prefix(6)) { hit in
                                    Button {
                                        Task { await applyFatSecret(hit) }
                                    } label: {
                                        VStack(alignment: .leading, spacing: 2) {
                                            Text(hit.brand.map { "\(hit.name) · \($0)" } ?? hit.name)
                                                .font(.subheadline.weight(.semibold))
                                                .foregroundStyle(HTTheme.forest)
                                            Text(fatSecretSubtitle(hit))
                                                .font(.caption)
                                                .foregroundStyle(HTTheme.muted)
                                        }
                                        .frame(maxWidth: .infinity, alignment: .leading)
                                        .padding(.vertical, 6)
                                    }
                                    .buttonStyle(.plain)
                                    .disabled(fatSecretBusy)
                                }
                            }
                            .padding(.top, 8)
                            FatSecretBadge()
                        }
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(HTTheme.forest)
                    }

                    VStack(alignment: .leading, spacing: 8) {
                        Text("Protein (grams)")
                            .font(.headline)
                            .foregroundStyle(HTTheme.forest)
                        Text("This is the number that matters most.")
                            .font(.subheadline)
                            .foregroundStyle(HTTheme.muted)
                        TextField("e.g. 25", text: $proteinText)
                            .keyboardType(.numberPad)
                            .font(.title2)
                            .padding(14)
                            .background(HTTheme.cream)
                            .clipShape(RoundedRectangle(cornerRadius: 14))
                            .onChange(of: proteinText) { _, next in
                                protein = Int(next.filter(\.isNumber)) ?? 0
                            }
                    }

                    if showFullMacros {
                        HStack {
                            field("Calories", $calories)
                            field("Carbs", $carbs)
                        }
                        HStack {
                            field("Fat", $fat)
                            field("Fiber", $fiber)
                        }
                    } else {
                        Button("Add calories and other macros") { showFullMacros = true }
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(HTTheme.muted)
                    }

                    if food.fatSecretOn {
                        FatSecretBadge()
                    }

                    if embedded, let existing {
                        Button(role: .destructive) {
                            Task {
                                await food.deleteLog(existing)
                                onFinished?()
                            }
                        } label: {
                            Text("Remove")
                                .font(.headline)
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 14)
                                .foregroundStyle(.red)
                        }
                        .buttonStyle(.plain)
                    }

                    Button {
                        Task { await save() }
                    } label: {
                        Text("Save \(meal)")
                            .font(.headline)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 16)
                            .background(name.trimmingCharacters(in: .whitespaces).isEmpty || fatSecretBusy ? HTTheme.muted.opacity(0.35) : HTTheme.forest)
                            .foregroundStyle(.white)
                            .clipShape(RoundedRectangle(cornerRadius: 16))
                    }
                    .buttonStyle(.plain)
                    .disabled(name.trimmingCharacters(in: .whitespaces).isEmpty || fatSecretBusy)
                }
                .padding(20)
            }
            .keyboardTyping()
            .background(HTTheme.cream.ignoresSafeArea())
            .sheet(isPresented: $showCamera) {
                CameraPicker(
                    onImage: { image in
                        showCamera = false
                        Task { await applyImage(image) }
                    },
                    onCancel: { showCamera = false }
                )
            }
            .onChange(of: photoItem) { _, item in
                guard let item else { return }
                Task {
                    if let data = try? await item.loadTransferable(type: Data.self),
                       let image = UIImage(data: data) {
                        await applyImage(image)
                    }
                    photoItem = nil
                }
            }
            .onAppear(perform: prefill)
    }

    private func save() async {
        if let existing {
            await food.updateLog(
                existing,
                name: name,
                meal: meal,
                calories: calories,
                protein: protein,
                carbs: carbs,
                fat: fat,
                fiber: fiber
            )
            guard food.errorMessage == nil else { return }
        } else {
            await food.addManual(
                name: name,
                meal: meal,
                calories: calories,
                protein: protein,
                carbs: carbs,
                fat: fat,
                fiber: fiber
            )
        }
        if let onFinished {
            onFinished()
        } else {
            dismiss()
        }
    }

    private func prefill() {
        guard embedded, let existing, !didPrefill else { return }
        didPrefill = true
        name = existing.foodName
        if meals.contains(existing.mealType) {
            meal = existing.mealType
        }
        calories = existing.calories
        protein = existing.protein
        proteinText = "\(existing.protein)"
        carbs = existing.carbs
        fat = existing.fat
        fiber = existing.fiber
        showFullMacros = existing.calories > 0 || existing.carbs > 0 || existing.fat > 0 || existing.fiber > 0
    }

    private func actionButton(title: String, system: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            actionLabel(title: title, system: system)
        }
        .buttonStyle(.plain)
    }

    private func actionLabel(title: String, system: String) -> some View {
        VStack(spacing: 6) {
            Image(systemName: system)
            Text(title)
                .font(.caption.weight(.bold))
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 14)
        .background(Color.white)
        .foregroundStyle(HTTheme.forest)
        .clipShape(RoundedRectangle(cornerRadius: 14))
        .overlay(RoundedRectangle(cornerRadius: 14).stroke(HTTheme.roseBorder))
    }

    private func field(_ label: String, _ value: Binding<Int>) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label)
                .font(.caption.weight(.bold))
                .foregroundStyle(HTTheme.muted)
            TextField("0", value: value, format: .number)
                .keyboardType(.numberPad)
                .padding(12)
                .background(HTTheme.cream)
                .clipShape(RoundedRectangle(cornerRadius: 12))
        }
    }

    private func runTextAI() async {
        guard let est = await food.estimateText(name) else { return }
        applyEstimate(est)
    }

    private func applyImage(_ image: UIImage) async {
        guard let data = ImageJPEG.jpegData(image, compressionQuality: 0.7) else { return }
        let b64 = "data:image/jpeg;base64," + data.base64EncodedString()
        guard let est = await food.estimateImage(b64, hint: name) else { return }
        applyEstimate(est)
    }

    private func applyEstimate(_ est: FoodEstimate) {
        name = est.foodName
        calories = est.calories
        setProteinGrams(est.protein)
        carbs = est.carbs
        fat = est.fat
        fiber = est.fiber
        showFullMacros = true
    }

    private func applyFatSecret(_ hit: FatSecretFood) async {
        applyHit(hit)
        fsQuery = ""
        food.fatSecretHits = []
        fatSecretBusy = true
        defer { fatSecretBusy = false }
        guard let detail = await food.fatSecretDetail(hit.foodId) else { return }
        applyHit(detail)
    }

    private func applyHit(_ hit: FatSecretFood) {
        name = hit.brand.map { "\(hit.name) · \($0)" } ?? hit.name
        calories = hit.calories
        setProteinGrams(hit.protein)
        carbs = hit.carbs
        fat = hit.fat
        if let grams = hit.fiber { fiber = grams }
        showFullMacros = true
    }

    private func setProteinGrams(_ grams: Int) {
        protein = grams
        proteinText = "\(grams)"
    }

    private func fatSecretSubtitle(_ hit: FatSecretFood) -> String {
        if hit.protein > 0 || hit.calories > 0 {
            return "\(hit.protein)g protein · \(hit.calories) cal"
        }
        return "Tap to fill"
    }
}

struct FatSecretBadge: View {
    var body: some View {
        Link(destination: URL(string: "https://www.fatsecret.com")!) {
            VStack(spacing: 4) {
                AsyncImage(url: URL(string: "https://platform.fatsecret.com/api/static/images/powered_by_fatsecret_horizontal_brand.png")) { phase in
                    if case .success(let img) = phase {
                        img.resizable().scaledToFit().frame(height: 22)
                    } else {
                        Text("Powered by fatsecret")
                            .font(.caption)
                            .foregroundStyle(HTTheme.muted)
                    }
                }
            }
            .frame(maxWidth: .infinity)
            .padding(.top, 8)
        }
        .accessibilityLabel("Powered by fatsecret")
    }
}

private struct WrittenDraft: Identifiable {
    let id = UUID()
    var mealType: String
    var time: String
    var foodName: String
    var portion: String
    var calories: Int
    var protein: Int
    var carbs: Int
    var fat: Int
    var fiber: Int
    var confidence: String
    var unclear: Bool
    var note: String
    var imageIndex: Int
    var dateStr: String
    var imageUrl: String?
}

struct WrittenLogScanSheet: View {
    @Bindable var food: FoodViewModel
    @Environment(\.dismiss) private var dismiss

    @State private var pages: [UIImage] = []
    @State private var photoItems: [PhotosPickerItem] = []
    @State private var showCamera = false
    @State private var drafts: [WrittenDraft] = []
    @State private var sharedDate = ""
    @State private var localError: String?
    @State private var didRead = false

    private let meals = ["breakfast", "lunch", "dinner", "snack", "drink"]

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text("Photograph the page you wrote, not the plate. A meal or a whole day is fine, up to 4 pages. Nothing is saved until you review it.")
                        .font(.subheadline)
                        .foregroundStyle(HTTheme.muted)
                        .fixedSize(horizontal: false, vertical: true)

                    if !food.isSignedIn {
                        Text("Sign in under You first. The photo is saved with your account so your coach can see it.")
                            .font(.subheadline)
                            .foregroundStyle(HTTheme.forest)
                    } else if drafts.isEmpty {
                        picker
                    }

                    if didRead && drafts.isEmpty && !food.scanBusy {
                        Text("Nothing on that page was readable. Try a closer photo in better light.")
                            .font(.subheadline)
                            .foregroundStyle(HTTheme.forest)
                    }

                    if !drafts.isEmpty {
                        review
                    }

                    if food.scanBusy {
                        HStack(spacing: 8) {
                            ProgressView()
                            Text(drafts.isEmpty ? "Reading your handwriting…" : "Saving…")
                                .font(.subheadline)
                                .foregroundStyle(HTTheme.muted)
                        }
                    }

                    if let localError {
                        Text(localError)
                            .font(.subheadline)
                            .foregroundStyle(.red)
                    }
                }
                .padding(20)
            }
            .keyboardTyping()
            .background(HTTheme.cream.ignoresSafeArea())
            .navigationTitle("Written log")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Close") { dismiss() }
                }
            }
            .onAppear { if sharedDate.isEmpty { sharedDate = food.dateStr } }
            .sheet(isPresented: $showCamera) {
                CameraPicker(
                    onImage: { image in
                        showCamera = false
                        guard pages.count < 4 else { return }
                        pages.append(image)
                        drafts = []
                        didRead = false
                    },
                    onCancel: { showCamera = false }
                )
            }
            .onChange(of: photoItems) { _, items in
                Task { await loadPicked(items) }
            }
        }
    }

    private var picker: some View {
        VStack(alignment: .leading, spacing: 12) {
            if !pages.isEmpty {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        ForEach(Array(pages.enumerated()), id: \.offset) { index, image in
                            ZStack(alignment: .topTrailing) {
                                Image(uiImage: image)
                                    .resizable()
                                    .scaledToFill()
                                    .frame(width: 72, height: 96)
                                    .clipShape(RoundedRectangle(cornerRadius: 12))
                                Button {
                                    pages.remove(at: index)
                                    drafts = []
                                    didRead = false
                                } label: {
                                    Image(systemName: "xmark.circle.fill")
                                        .foregroundStyle(HTTheme.forest)
                                        .background(Circle().fill(Color.white))
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }
                }
            }

            HStack(spacing: 10) {
                PhotosPicker(selection: $photoItems, maxSelectionCount: 4, matching: .images) {
                    scanActionLabel(title: "Choose pages", system: "photo")
                }
                Button {
                    showCamera = true
                } label: {
                    scanActionLabel(title: "Camera", system: "camera")
                }
                .buttonStyle(.plain)
                .disabled(pages.count >= 4)
            }

            Button {
                Task { await readPages() }
            } label: {
                Text("Read my log")
                    .font(.headline)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 16)
                    .background(pages.isEmpty || food.scanBusy ? HTTheme.muted.opacity(0.35) : HTTheme.forest)
                    .foregroundStyle(.white)
                    .clipShape(RoundedRectangle(cornerRadius: 16))
            }
            .buttonStyle(.plain)
            .disabled(pages.isEmpty || food.scanBusy)
        }
    }

    private var review: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                TextField("YYYY-MM-DD", text: $sharedDate)
                    .padding(12)
                    .background(Color.white)
                    .clipShape(RoundedRectangle(cornerRadius: 12))
                Button("Apply to all") {
                    guard sharedDate.range(of: #"^\d{4}-\d{2}-\d{2}$"#, options: .regularExpression) != nil else {
                        localError = "Use a date like 2026-11-10."
                        return
                    }
                    for index in drafts.indices {
                        drafts[index].dateStr = sharedDate
                    }
                    localError = nil
                }
                .font(.subheadline.weight(.bold))
                .foregroundStyle(HTTheme.forest)
            }

            ForEach($drafts) { $draft in
                VStack(alignment: .leading, spacing: 8) {
                    if draft.unclear || draft.confidence == "low" {
                        Text(draft.note.isEmpty ? "Check this one — the handwriting was hard to read." : draft.note)
                            .font(.caption)
                            .foregroundStyle(HTTheme.forest)
                            .padding(8)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(Color(red: 0.98, green: 0.93, blue: 0.91))
                            .clipShape(RoundedRectangle(cornerRadius: 10))
                    }
                    HStack {
                        if draft.imageIndex >= 0, draft.imageIndex < pages.count {
                            Image(uiImage: pages[draft.imageIndex])
                                .resizable()
                                .scaledToFill()
                                .frame(width: 44, height: 44)
                                .clipShape(RoundedRectangle(cornerRadius: 8))
                        }
                        Picker("Meal", selection: $draft.mealType) {
                            ForEach(meals, id: \.self) { slot in
                                Text(slot.capitalized).tag(slot)
                            }
                        }
                        .pickerStyle(.menu)
                        Spacer()
                        Button(role: .destructive) {
                            drafts.removeAll { $0.id == draft.id }
                        } label: {
                            Image(systemName: "trash")
                        }
                    }
                    TextField("Food", text: $draft.foodName, axis: .vertical)
                        .lineLimit(1...3)
                        .padding(12)
                        .background(HTTheme.cream)
                        .clipShape(RoundedRectangle(cornerRadius: 12))
                    HStack {
                        TextField("Portion", text: $draft.portion)
                        TextField("Time", text: $draft.time)
                    }
                    .padding(12)
                    .background(HTTheme.cream)
                    .clipShape(RoundedRectangle(cornerRadius: 12))
                    TextField("Date", text: $draft.dateStr)
                        .padding(12)
                        .background(HTTheme.cream)
                        .clipShape(RoundedRectangle(cornerRadius: 12))
                    HStack {
                        scanField("Cal", $draft.calories)
                        scanField("Pro", $draft.protein)
                        scanField("Carb", $draft.carbs)
                    }
                    HStack {
                        scanField("Fat", $draft.fat)
                        scanField("Fiber", $draft.fiber)
                    }
                }
                .padding(12)
                .background(Color.white)
                .clipShape(RoundedRectangle(cornerRadius: 16))
                .overlay(RoundedRectangle(cornerRadius: 16).stroke(HTTheme.roseBorder))
            }

            Button {
                Task { await saveAll() }
            } label: {
                Text("Save all")
                    .font(.headline)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 16)
                    .background(food.scanBusy ? HTTheme.muted.opacity(0.35) : HTTheme.forest)
                    .foregroundStyle(.white)
                    .clipShape(RoundedRectangle(cornerRadius: 16))
            }
            .buttonStyle(.plain)
            .disabled(food.scanBusy || drafts.isEmpty)
        }
    }

    private func scanActionLabel(title: String, system: String) -> some View {
        VStack(spacing: 6) {
            Image(systemName: system)
            Text(title)
                .font(.caption.weight(.bold))
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 14)
        .background(Color.white)
        .foregroundStyle(HTTheme.forest)
        .clipShape(RoundedRectangle(cornerRadius: 14))
        .overlay(RoundedRectangle(cornerRadius: 14).stroke(HTTheme.roseBorder))
    }

    private func scanField(_ label: String, _ value: Binding<Int>) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label)
                .font(.caption.weight(.bold))
                .foregroundStyle(HTTheme.muted)
            TextField("0", value: value, format: .number)
                .keyboardType(.numberPad)
                .padding(8)
                .background(HTTheme.cream)
                .clipShape(RoundedRectangle(cornerRadius: 10))
        }
    }

    private func loadPicked(_ items: [PhotosPickerItem]) async {
        var images: [UIImage] = []
        for item in items.prefix(4) {
            if let data = try? await item.loadTransferable(type: Data.self),
               let image = UIImage(data: data) {
                images.append(image)
            }
        }
        if !images.isEmpty {
            pages = images
            drafts = []
            didRead = false
        }
    }

    private func readPages() async {
        localError = nil
        var payloads: [String] = []
        for image in pages {
            guard let payload = scanJpegDataUrl(from: image) else {
                localError = "One of those photos is too large. Move closer and try again."
                return
            }
            payloads.append(payload)
        }
        guard let result = await food.scanWrittenLog(payloads) else {
            localError = food.errorMessage
            didRead = true
            return
        }
        didRead = true
        let allowed = Set(meals)
        drafts = result.entries.map { entry in
            WrittenDraft(
                mealType: allowed.contains(entry.mealType) ? entry.mealType : "snack",
                time: entry.time ?? "",
                foodName: entry.foodName,
                portion: entry.portion ?? "",
                calories: entry.calories,
                protein: entry.protein,
                carbs: entry.carbs,
                fat: entry.fat,
                fiber: entry.fiber,
                confidence: entry.confidence,
                unclear: entry.unclear,
                note: entry.note ?? "",
                imageIndex: entry.imageIndex,
                dateStr: food.dateStr,
                imageUrl: result.images.first { $0.index == entry.imageIndex }?.key
            )
        }
        if drafts.isEmpty {
            localError = "Nothing on that page was readable. Try a closer photo in better light."
        }
    }

    private func saveAll() async {
        let dateOK = drafts.allSatisfy {
            $0.dateStr.range(of: #"^\d{4}-\d{2}-\d{2}$"#, options: .regularExpression) != nil
        }
        guard dateOK else {
            localError = "Use dates like 2026-11-10."
            return
        }
        guard drafts.allSatisfy({ !$0.foodName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }) else {
            localError = "Add a name or remove the blank row."
            return
        }
        let payload = drafts.map { draft in
            BatchCalorieLogInput(
                dateStr: draft.dateStr,
                mealType: draft.mealType,
                foodName: draft.foodName.trimmingCharacters(in: .whitespacesAndNewlines),
                portion: blankToNil(draft.portion),
                time: blankToNil(draft.time),
                calories: max(0, draft.calories),
                protein: max(0, draft.protein),
                carbs: max(0, draft.carbs),
                fat: max(0, draft.fat),
                fiber: max(0, draft.fiber),
                imageUrl: draft.imageUrl
            )
        }
        let saved = await food.saveWrittenLogs(payload)
        if saved {
            dismiss()
        } else {
            localError = food.errorMessage
        }
    }
}

private struct FoodLogPhoto: View {
    let key: String
    let token: String?
    @State private var image: UIImage?

    var body: some View {
        Group {
            if let image {
                Image(uiImage: image)
                    .resizable()
                    .scaledToFill()
            } else {
                HTTheme.cream
            }
        }
        .task(id: token ?? "") { await load() }
    }

    private func load() async {
        guard let token, !token.isEmpty else { return }
        guard var comps = URLComponents(
            url: AppConfig.apiRoot.appending(path: "api/food-log-photo"),
            resolvingAgainstBaseURL: false
        ) else { return }
        comps.queryItems = [URLQueryItem(name: "key", value: key)]
        guard let url = comps.url else { return }
        var request = URLRequest(url: url)
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        guard let (data, response) = try? await URLSession.shared.data(for: request),
              (response as? HTTPURLResponse)?.statusCode == 200,
              let loaded = UIImage(data: data) else { return }
        image = loaded
    }
}

private func blankToNil(_ value: String) -> String? {
    let trimmed = value.trimmingCharacters(in: .whitespacesAndNewlines)
    return trimmed.isEmpty ? nil : trimmed
}

private func scanJpegDataUrl(from image: UIImage) -> String? {
    guard let rendered = ImageJPEG.downscaled(image) else { return nil }
    var quality: CGFloat = 0.65
    var data = rendered.jpegData(compressionQuality: quality)
    while let current = data, current.count > 3_500_000, quality > 0.35 {
        quality -= 0.15
        data = rendered.jpegData(compressionQuality: quality)
    }
    guard let data, data.count < 4_000_000 else { return nil }
    return "data:image/jpeg;base64," + data.base64EncodedString()
}

private struct CameraPicker: UIViewControllerRepresentable {
    var onImage: (UIImage) -> Void
    var onCancel: () -> Void

    func makeUIViewController(context: Context) -> UIImagePickerController {
        let picker = UIImagePickerController()
        picker.sourceType = UIImagePickerController.isSourceTypeAvailable(.camera) ? .camera : .photoLibrary
        picker.delegate = context.coordinator
        return picker
    }

    func updateUIViewController(_ uiViewController: UIImagePickerController, context: Context) {}

    func makeCoordinator() -> Coordinator { Coordinator(onImage: onImage, onCancel: onCancel) }

    final class Coordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
        let onImage: (UIImage) -> Void
        let onCancel: () -> Void
        init(onImage: @escaping (UIImage) -> Void, onCancel: @escaping () -> Void) {
            self.onImage = onImage
            self.onCancel = onCancel
        }
        func imagePickerController(
            _ picker: UIImagePickerController,
            didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]
        ) {
            // SwiftUI owns this sheet via `showCamera`. A UIKit dismiss here
            // walks up and also closes the parent Log food / written-log sheet.
            if let image = info[.originalImage] as? UIImage {
                onImage(image)
            } else {
                onCancel()
            }
        }
        func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
            onCancel()
        }
    }
}

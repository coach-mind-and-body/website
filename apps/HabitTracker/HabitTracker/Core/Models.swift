import Foundation

struct Habit: Codable, Identifiable, Hashable {
    let id: Int
    var title: String
    var description: String?
    var type: String
    var targetValue: Int?
    var unit: String?
    var isActive: Bool?
    var order: Int?

    var isNumeric: Bool { type == "numeric" }
}

struct HabitLog: Codable, Hashable {
    var id: Int?
    var userHabitId: Int
    var dateStr: String
    var completed: Bool
    var numericValue: Int?

    var stableId: String { "\(userHabitId)-\(dateStr)" }
}

struct DailyNote: Codable, Hashable {
    var dateStr: String
    var note: String
}

struct HabitsPayload: Codable {
    var habits: [Habit]
    var logs: [HabitLog]
    var notes: [DailyNote]?
    var shareHabitsWithCoach: Bool?
}

struct ToggleLogInput: Encodable {
    let userHabitId: Int
    let dateStr: String
    let completed: Bool
    let numericValue: Int?
}

struct SuccessFlag: Decodable {
    let success: Bool?
}

struct FromDateInput: Encodable {
    let fromDate: String
}

struct Recipe: Codable, Identifiable, Hashable {
    let id: Int
    var slug: String
    var title: String
    var description: String?
    var imageUrl: String?
    var source: String?
    var tags: [String]?
    var mealSlots: [String]?
    var prepMinutes: Int?
    var cookMinutes: Int?
    var servings: Int?
    var calories: Int?
    var protein: Int?
    var carbs: Int?
    var fat: Int?
    var fiber: Int?
    var ingredients: [RecipeIngredient]?
    var steps: [RecipeStep]?
    var notes: String?
    var showNutrition: Bool?
    var isPublished: Bool?
    var isFeatured: Bool?
    var isFavorite: Bool?
}

struct RecipeIngredient: Codable, Hashable {
    var name: String
    var amount: String?
    var unit: String?
    var notes: String?
}

struct RecipeStep: Codable, Hashable {
    var text: String
}

struct RecipeListInput: Encodable {
    var q: String?
    var tag: String?
    var mealSlot: String?
    var favoritesOnly: Bool?
}

struct SlugInput: Encodable {
    let slug: String
}

struct MealPlanSlot: Codable, Hashable {
    var id: Int?
    var dayOfWeek: Int
    var slot: String
    var servings: Int?
    var recipeId: Int?
    var recipe: Recipe?
}

struct MealPlan: Codable, Identifiable, Hashable {
    var id: Int
    var title: String
    var description: String?
    var notes: String?
    var showNutrition: Bool?
    var assigned: Bool?
    var slots: [MealPlanSlot]?
}

struct FastingDay: Codable, Equatable {
    var dateStr: String
    var didFast: Bool
    var hours: Double?
    var notes: String?
    var recorded: Bool

    static func empty(dateStr: String) -> FastingDay {
        FastingDay(dateStr: dateStr, didFast: false, hours: nil, notes: nil, recorded: false)
    }
}

struct CalorieLog: Codable, Identifiable, Hashable {
    var id: Int
    var dateStr: String
    var mealType: String
    var foodName: String
    var calories: Int
    var protein: Int
    var carbs: Int
    var fat: Int
    var fiber: Int
    var recipeId: Int?
    var imageUrl: String?
    /// When the row was saved. Duo uses this only if `mealType` is missing.
    var createdAt: Date?

    init(
        id: Int,
        dateStr: String,
        mealType: String,
        foodName: String,
        calories: Int,
        protein: Int,
        carbs: Int,
        fat: Int,
        fiber: Int,
        recipeId: Int? = nil,
        imageUrl: String? = nil,
        createdAt: Date? = nil
    ) {
        self.id = id
        self.dateStr = dateStr
        self.mealType = mealType
        self.foodName = foodName
        self.calories = calories
        self.protein = protein
        self.carbs = carbs
        self.fat = fat
        self.fiber = fiber
        self.recipeId = recipeId
        self.imageUrl = imageUrl
        self.createdAt = createdAt
    }

    private enum CodingKeys: String, CodingKey {
        case id, dateStr, mealType, foodName, calories, protein, carbs, fat, fiber, recipeId, imageUrl, createdAt
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(Int.self, forKey: .id)
        dateStr = try c.decode(String.self, forKey: .dateStr)
        mealType = try c.decodeIfPresent(String.self, forKey: .mealType) ?? ""
        foodName = try c.decode(String.self, forKey: .foodName)
        calories = try c.decodeIfPresent(Int.self, forKey: .calories) ?? 0
        protein = try c.decodeIfPresent(Int.self, forKey: .protein) ?? 0
        carbs = try c.decodeIfPresent(Int.self, forKey: .carbs) ?? 0
        fat = try c.decodeIfPresent(Int.self, forKey: .fat) ?? 0
        fiber = try c.decodeIfPresent(Int.self, forKey: .fiber) ?? 0
        recipeId = try c.decodeIfPresent(Int.self, forKey: .recipeId)
        imageUrl = try c.decodeIfPresent(String.self, forKey: .imageUrl)
        // A bad timestamp must not drop the rest of the day's log.
        createdAt = (try? c.decodeIfPresent(Date.self, forKey: .createdAt)) ?? nil
    }

    func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(id, forKey: .id)
        try c.encode(dateStr, forKey: .dateStr)
        try c.encode(mealType, forKey: .mealType)
        try c.encode(foodName, forKey: .foodName)
        try c.encode(calories, forKey: .calories)
        try c.encode(protein, forKey: .protein)
        try c.encode(carbs, forKey: .carbs)
        try c.encode(fat, forKey: .fat)
        try c.encode(fiber, forKey: .fiber)
        try c.encodeIfPresent(recipeId, forKey: .recipeId)
        try c.encodeIfPresent(imageUrl, forKey: .imageUrl)
        try c.encodeIfPresent(createdAt, forKey: .createdAt)
    }
}

struct DateStrInput: Encodable {
    let dateStr: String
}

struct AddCalorieInput: Encodable {
    let dateStr: String
    let mealType: String
    let foodName: String
    let calories: Int
    let protein: Int
    let carbs: Int
    let fat: Int
    let fiber: Int
    var recipeId: Int?
    var servings: Int?
}

struct ShoppingItem: Codable, Identifiable, Hashable {
    var id: Int
    var name: String
    var amount: String?
    var unit: String?
    var aisle: String?
    var isChecked: Bool
    var source: String?
}

struct MealPlanIdInput: Encodable {
    let mealPlanId: Int
}

struct ShopBuildResult: Decodable {
    var success: Bool?
    var count: Int?
}

struct CheckInput: Encodable {
    let id: Int
    let checked: Bool
}

struct AddShopInput: Encodable {
    let name: String
    var amount: String?
}

struct IdInput: Codable {
    let id: Int
}

struct CoachThread: Codable {
    var conversationId: Int
    var coachName: String
    var messages: [CoachMessage]
}

struct ReplyPreview: Codable, Hashable {
    var id: Int
    var content: String?
    var senderName: String?
}

enum ChatDay {
    static func key(_ date: Date?) -> String {
        guard let date else { return "" }
        let c = Calendar.current
        return "\(c.component(.year, from: date))-\(c.component(.month, from: date))-\(c.component(.day, from: date))"
    }

    static func label(_ date: Date?) -> String {
        guard let date else { return "" }
        let cal = Calendar.current
        if cal.isDateInToday(date) { return "Today" }
        if cal.isDateInYesterday(date) { return "Yesterday" }
        let days = cal.dateComponents([.day], from: cal.startOfDay(for: date), to: cal.startOfDay(for: Date())).day ?? 0
        let f = DateFormatter()
        f.locale = .current
        if days > 1 && days < 7 {
            f.setLocalizedDateFormatFromTemplate("EEEE")
        } else {
            f.setLocalizedDateFormatFromTemplate("EEE MMM d")
        }
        return f.string(from: date)
    }

    static func time(_ date: Date?) -> String {
        guard let date else { return "" }
        let f = DateFormatter()
        f.timeStyle = .short
        return f.string(from: date)
    }
}

struct CoachMessage: Codable, Identifiable, Hashable {
    var id: Int
    var direction: String
    var senderName: String?
    var content: String?
    var mediaUrl: String?
    var createdAt: Date?
    var isAutomated: Bool?
    var pending: Bool?
    var replyToId: Int?
    var replyTo: ReplyPreview?

    var isMine: Bool { direction == "inbound" }

    var recipeSlug: String? {
        guard let content else { return nil }
        guard let match = content.range(of: #"/habit-tracker/recipes/([a-z0-9-]+)"#, options: .regularExpression) else {
            return nil
        }
        let slice = content[match]
        return slice.split(separator: "/").last.map(String.init)
    }

    var isImageAttachment: Bool {
        guard let mediaUrl else { return false }
        return mediaUrl.range(of: #"\.(png|jpe?g|gif|webp|svg)(\?|$)"#, options: [.regularExpression, .caseInsensitive]) != nil
    }
}

struct UnreadCount: Codable {
    var count: Int
}

struct SendCoachInput: Encodable {
    var content: String?
    var mediaUrl: String?
    var replyToId: Int?
}

struct DeviceTokenInput: Encodable {
    var token: String
}

struct InboxConversation: Codable, Identifiable, Hashable {
    var id: Int
    var platform: String?
    var userName: String?
    var contactPhone: String?
    var contactEmail: String?
    var unreadCount: Int?
    var lastMessagePreview: String?
    var lastMessageAt: Date?
}

struct AdminThreadPayload: Codable {
    var conversation: InboxConversation?
    var messages: [AdminChatMessage]
}

struct AdminChatMessage: Codable, Identifiable, Hashable {
    var id: Int
    var direction: String?
    var senderName: String?
    var content: String?
    var mediaUrl: String?
    var createdAt: Date?
    var status: String?
    var type: String?
    var replyToId: Int?
    var replyTo: ReplyPreview?
    var pending: Bool?

    var isMine: Bool { direction == "outbound" }
}

struct ConversationIdInput: Encodable {
    var id: Int
}

struct SendAdminMessageInput: Encodable {
    var conversationId: Int
    var content: String?
    var mediaUrl: String?
    var replyToId: Int?
}

struct AdminTypingInput: Encodable {
    var conversationId: Int
}

struct HabitTemplateRow: Codable, Identifiable, Hashable {
    var id: Int
    var title: String
    var description: String?
    var type: String?
    var targetValue: Int?
    var unit: String?
    var order: Int?
    var isActive: Bool?
}

struct SaveHabitTemplateInput: Encodable {
    var id: Int?
    var title: String
    var description: String?
    var type: String
    var targetValue: Int?
    var unit: String?
    var order: Int
    var isActive: Bool
}

struct TemplateIdInput: Encodable {
    var id: Int
}

struct CommonFileRow: Codable, Identifiable, Hashable {
    var id: Int
    var fileName: String
    var fileUrl: String
    var mimeType: String?
}

struct CoachPhotoInput: Encodable {
    let mimeType: String
    let base64Data: String
}

struct CoachPhotoResult: Decodable {
    let url: String
}

struct FavoriteInput: Encodable {
    let recipeId: Int
}

struct FavoriteResult: Decodable {
    let favorited: Bool
}

struct MeUser: Codable {
    var id: Int?
    var name: String?
    var email: String?
    var role: String?
    var shareHabitsWithCoach: Bool?
}

struct ShareInput: Encodable {
    let share: Bool
}

struct FitnessLog: Codable, Identifiable, Hashable {
    var id: Int
    var dateStr: String
    var exerciseName: String
    var sets: Int
    var reps: Int
    var weight: Int
    var durationMinutes: Int
}

struct FitnessAddInput: Encodable {
    let dateStr: String
    let exerciseName: String
    var sets: Int = 1
    var reps: Int = 0
    var weight: Int = 0
    var durationMinutes: Int = 0
}

struct WorkoutInterval: Codable, Hashable, Identifiable {
    var startTime: Double
    var endTime: Double
    var title: String
    var description: String?
    var id: String { "\(startTime)-\(title)" }

    var startSeconds: Int { Int(startTime) }
    var durationSeconds: Int { max(1, Int(endTime - startTime)) }

    var startLabel: String {
        let m = startSeconds / 60
        let s = startSeconds % 60
        return String(format: "%d:%02d", m, s)
    }
}

struct WorkoutVideo: Codable, Identifiable, Hashable {
    var id: Int
    var title: String
    var description: String?
    var videoUrl: String
    var category: String?
    var intervalsJson: String?
    var durationSeconds: Int?
    var thumbnailUrl: String?
    var playbackKind: String?
    var locked: Bool?
    var streamReady: Bool?

    var isStream: Bool { playbackKind == "stream" }
    var isLocked: Bool { locked == true }

    /// Stream cards receive a same-origin proxy path. Resolve it against the API host.
    var resolvedThumbnailURL: URL? {
        if let raw = thumbnailUrl?.trimmingCharacters(in: .whitespacesAndNewlines), !raw.isEmpty {
            if let absolute = URL(string: raw), absolute.scheme != nil {
                return absolute
            }
            return URL(string: raw, relativeTo: AppConfig.apiRoot)?.absoluteURL
        }
        return YouTubeID.parse(videoUrl).map(YouTubeID.thumbURL)
    }

    var intervals: [WorkoutInterval] {
        guard let raw = intervalsJson, let data = raw.data(using: .utf8),
              let parsed = try? JSONDecoder().decode([WorkoutInterval].self, from: data)
        else { return [] }
        return parsed.sorted { $0.startTime < $1.startTime }
    }
}

struct WorkoutPlayback: Codable, Hashable {
    var kind: String
    var videoUrl: String?
    var playbackUrl: String?
    var iframeUrl: String?
    var expiresAt: String?
    var intervalsJson: String?
}

struct WorkoutPlaybackInput: Encodable {
    let id: Int
}

struct PodcastEpisode: Codable, Identifiable, Hashable {
    var id: String
    var title: String
    var description: String?
    var thumbnail: String?
    var publishedAt: String?
    var videoId: String
    var slug: String?
    var habitActionsJson: String?
}

struct PodcastPayload: Codable {
    var episodes: [PodcastEpisode]
}

struct Challenge: Codable, Identifiable, Hashable {
    var id: Int
    var title: String
    var description: String?
    var durationDays: Int?
    var startDate: String?
    var endDate: String?
    var isActive: Bool?
    var isFeatured: Bool?
    var linkedPodcastSlug: String?
    var themeTag: String?
}

struct ChallengeJournalPrompts: Codable, Hashable {
    var noticed: String
    var glad: String
    var hard: String
}

struct ChallengeTodayDay: Codable, Hashable {
    var n: Int
    var dateStr: String
    var weekday: String
    var title: String
    var win: String
    var format: String
    var formatLabel: String
    var assignmentTitle: String?
    var assignmentSteps: [String]?
    var done: Bool?
    var journal: ChallengeJournalPrompts?
}

struct ChallengeJournalEntry: Codable, Hashable {
    var noticed: String?
    var glad: String?
    var hard: String?
}

struct ChallengeGuideImage: Codable, Hashable, Identifiable {
    var title: String
    var alt: String?
    var url: String
    var id: String { url }
}

struct ChallengeFoodLevel: Codable, Hashable, Identifiable {
    var type: String
    var description: String?
    var examples: String?
    var id: String { type }
}

struct ChallengeMealPlanRow: Codable, Hashable, Identifiable {
    var weekday: String
    var breakfast: String?
    var snack: String?
    var lunch: String?
    var dinner: String?
    var id: String { weekday }
}

struct ChallengeFlipIt: Codable, Hashable {
    var headline: String?
    var mantra: String?
    var checks: [String]?
    var compareRows: [String]?
}

struct ChallengePlateCombos: Codable, Hashable {
    var breakfast: [String]?
    var lunch: [String]?
    var dinner: [String]?
    var snacks: [String]?
}

struct ChallengePlate: Codable, Hashable {
    var protein: String?
    var fat: String?
    var fiber: String?
    var carbsNote: String?
    var unicityNote: String?
    var combos: ChallengePlateCombos?
}

struct ChallengeGuides: Codable, Hashable {
    var levels: [ChallengeFoodLevel]?
    var mealPlan: [ChallengeMealPlanRow]?
    var flipIt: ChallengeFlipIt?
    var plate: ChallengePlate?
}

struct ChallengeWeekDay: Codable, Hashable, Identifiable {
    var n: Int
    var dateStr: String
    var weekday: String
    var weekdayShort: String?
    var title: String
    var win: String
    var format: String
    var formatLabel: String
    var assignmentTitle: String?
    var assignmentSteps: [String]?
    var done: Bool?
    var isToday: Bool?
    var isFuture: Bool?
    var liveOpen: Bool?
    var meetUrl: String?
    var videoUrl: String?
    var replayEmbedUrl: String?
    var prompts: ChallengeJournalPrompts?
    var journal: ChallengeJournalEntry?
    var id: String { dateStr }

    var shortLabel: String {
        if let s = weekdayShort, !s.isEmpty { return s }
        return String(weekday.prefix(1)).uppercased()
    }
}

struct ChallengeTodayPayload: Codable, Hashable {
    var enrolled: Bool
    var challengeId: Int?
    var userChallengeId: Int?
    var title: String?
    var startsOn: String?
    var endsOn: String?
    var beforeStart: Bool?
    var afterEnd: Bool?
    var today: ChallengeTodayDay?
    var meetUrl: String?
    var videoUrl: String?
    var replayEmbedUrl: String?
    var liveTime: String?
    var journal: ChallengeJournalEntry?
    var guides: ChallengeGuides?
    var guideImages: [ChallengeGuideImage]?
    var documents: [ChallengeGuideImage]?
    var previewDays: [ChallengeTodayDay]?
    var week: [ChallengeWeekDay]?
}

struct ClaimEnrollmentInput: Encodable {
    let token: String
    var deviceId: String?
}

struct SaveChallengeJournalInput: Encodable {
    let userChallengeId: Int
    let dateStr: String
    var noticed: String?
    var glad: String?
    var hard: String?
    var deviceId: String?
}

struct UserChallenge: Codable, Identifiable, Hashable {
    var id: Int
    var challengeId: Int
    var status: String?
    var startDate: String?
}

struct ChallengeLog: Codable, Identifiable, Hashable {
    var id: Int?
    var userChallengeId: Int
    var dateStr: String
}

struct UserChallengesPayload: Codable {
    var challenges: [UserChallenge]
    var logs: [ChallengeLog]?
}

struct JoinChallengeInput: Encodable {
    let challengeId: Int
    var deviceId: String?
}

struct ToggleChallengeLogInput: Encodable {
    let userChallengeId: Int
    let dateStr: String
    let completed: Bool
    var deviceId: String?
}

struct AppUpdate: Codable, Identifiable, Hashable {
    var id: Int
    var title: String
    var message: String
    var videoUrl: String?
}

struct WeeklyInsight: Codable, Hashable {
    var weekCompletedDays: Int?
    var lastWeekCompletedDays: Int?
    var currentStreak: Int?
    var bestStreak: Int?
    var victoryDaysThisWeek: Int?
    var bestWeekday: String?
    var topHabitTitle: String?
    var headline: String?
    var body: String?
    var tip: String?
}

struct VictoryList: Codable, Identifiable, Hashable {
    var id: Int?
    var dateStr: String
    var win1: String?
    var win2: String?
    var win3: String?
}

struct SaveVictoryInput: Encodable {
    let dateStr: String
    let win1: String
    let win2: String
    let win3: String
    var deviceId: String?
}

struct VictoryQueryInput: Encodable {
    var fromDate: String?
    var deviceId: String?
}

struct HabitAction: Codable, Hashable {
    var title: String
    var type: String?
    var targetValue: Int?
    var unit: String?
    var description: String?
}

struct DeleteCalorieInput: Encodable {
    let id: Int
    let dateStr: String
}

struct UpdateCalorieInput: Encodable {
    let id: Int
    let dateStr: String
    let mealType: String
    let foodName: String
    let calories: Int
    let protein: Int
    let carbs: Int
    let fat: Int
    let fiber: Int
}

struct FoodEstimate: Codable, Hashable {
    var foodName: String
    var calories: Int
    var protein: Int
    var carbs: Int
    var fat: Int
    var fiber: Int
}

struct AnalyzeTextInput: Encodable {
    let foodName: String
    var deviceId: String?
}

struct AnalyzeImageInput: Encodable {
    let imageBase64: String
    var userHint: String?
    var deviceId: String?
}

struct WrittenLogImageInput: Encodable {
    let imageBase64: String
}

struct AnalyzeWrittenLogInput: Encodable {
    let images: [WrittenLogImageInput]
}

struct ScannedFoodEntry: Decodable {
    var mealType: String
    var time: String?
    var foodName: String
    var portion: String?
    var calories: Int
    var protein: Int
    var carbs: Int
    var fat: Int
    var fiber: Int
    var confidence: String
    var unclear: Bool
    var note: String?
    var imageIndex: Int
}

struct WrittenLogStoredImage: Decodable {
    var index: Int
    var key: String
}

struct WrittenLogScanResult: Decodable {
    var entries: [ScannedFoodEntry]
    var images: [WrittenLogStoredImage]
}

struct BatchCalorieLogInput: Encodable {
    let dateStr: String
    let mealType: String
    let foodName: String
    var portion: String?
    var time: String?
    let calories: Int
    let protein: Int
    let carbs: Int
    let fat: Int
    let fiber: Int
    var imageUrl: String?
}

struct AddLogsInput: Encodable {
    let logs: [BatchCalorieLogInput]
}

struct AddLogsResult: Decodable {
    var success: Bool?
    var saved: Int?
}

struct FatSecretStatus: Codable {
    var configured: Bool?
}

struct FatSecretSearchInput: Encodable {
    let q: String
    var page: Int?
}

struct FatSecretFoodIdInput: Encodable {
    let foodId: String
}

struct FatSecretFood: Codable, Identifiable, Hashable {
    var foodId: String
    var name: String
    var brand: String?
    var description: String?
    var calories: Int
    var protein: Int
    var carbs: Int
    var fat: Int
    var fiber: Int?
    var id: String { foodId }
}

struct FatSecretFoodsPayload: Codable {
    var foods: [FatSecretFood]
    var total: Int?
}

struct DeviceIdInput: Encodable {
    var deviceId: String?
}

struct SyncHabitInput: Encodable {
    var title: String
    var description: String?
    var type: String
    var targetValue: Int?
    var unit: String?
    var order: Int
    var isActive: Bool
}

struct SaveNoteInput: Encodable {
    let dateStr: String
    let note: String
}

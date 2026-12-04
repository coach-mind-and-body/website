import SwiftUI

/// Module body from the hub. The API stores the same HTML the website renders.
/// This keeps headings, lists, breaks, and emphasis instead of collapsing them into one paragraph.
/// A link on its own line, and any bare URL, is a button. A labeled link inside a sentence stays tappable text.
struct ProgramRichText: View {
    var source: String = ""
    var blocks: [ProgramHTML.Block]? = nil
    @State private var safari: IdentifiedURL?

    var body: some View {
        let rendered = blocks ?? ProgramHTML.blocks(from: source)
        VStack(alignment: .leading, spacing: 14) {
            ForEach(Array(rendered.enumerated()), id: \.offset) { _, block in
                blockView(block)
            }
        }
        .environment(\.openURL, OpenURLAction { url in
            openLink(url)
            return .handled
        })
        .sheet(item: $safari) { item in
            InAppSafari(url: item.url)
        }
    }

    @ViewBuilder
    private func blockView(_ block: ProgramHTML.Block) -> some View {
        switch block {
        case .heading(let level, let text):
            Text(text)
                .font(headingFont(level))
                .foregroundStyle(HTTheme.forest)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, level == 1 ? 4 : 8)
        case .eyebrow(let label, let body):
            VStack(alignment: .leading, spacing: 4) {
                Text(label)
                    .font(.caption.weight(.bold))
                    .foregroundStyle(HTTheme.gold)
                    .textCase(.uppercase)
                    .tracking(0.8)
                if !body.characters.isEmpty {
                    linkedText(body)
                }
            }
        case .paragraph(let text):
            linkedText(text)
        case .bullets(let items):
            listBlock(items, numbered: false)
        case .numbers(let items):
            listBlock(items, numbered: true)
        case .link(let url, let title):
            linkButton(url: url, title: title)
        case .rule:
            Rectangle()
                .fill(HTTheme.roseBorder)
                .frame(height: 1)
                .padding(.vertical, 4)
        }
    }

    private func listBlock(_ items: [ProgramHTML.ListItem], numbered: Bool) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            ForEach(Array(items.enumerated()), id: \.offset) { index, item in
                listRow(item, marker: numbered ? "\(index + 1)." : "•")
            }
        }
    }

    @ViewBuilder
    private func listRow(_ item: ProgramHTML.ListItem, marker: String) -> some View {
        switch item {
        case .text(let text):
            HStack(alignment: .firstTextBaseline, spacing: 10) {
                listMarker(marker)
                linkedText(text)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
        case .link(let url, let title):
            HStack(alignment: .center, spacing: 10) {
                listMarker(marker)
                linkButton(url: url, title: title)
            }
        case .group(let parts):
            HStack(alignment: .firstTextBaseline, spacing: 10) {
                listMarker(marker)
                VStack(alignment: .leading, spacing: 8) {
                    ForEach(Array(parts.enumerated()), id: \.offset) { _, part in
                        listPart(part)
                    }
                }
            }
        }
    }

    @ViewBuilder
    private func listPart(_ item: ProgramHTML.ListItem) -> some View {
        switch item {
        case .text(let text):
            linkedText(text)
                .frame(maxWidth: .infinity, alignment: .leading)
        case .link(let url, let title):
            linkButton(url: url, title: title)
        case .group(let parts):
            VStack(alignment: .leading, spacing: 8) {
                ForEach(Array(parts.enumerated()), id: \.offset) { _, part in
                    switch part {
                    case .text(let text):
                        linkedText(text)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    case .link(let url, let title):
                        linkButton(url: url, title: title)
                    case .group:
                        EmptyView()
                    }
                }
            }
        }
    }

    private func listMarker(_ marker: String) -> some View {
        Text(marker)
            .font(.body.weight(.bold))
            .foregroundStyle(HTTheme.gold)
    }

    private func linkedText(_ text: AttributedString) -> some View {
        Text(text)
            .font(.body)
            .foregroundStyle(HTTheme.forest)
            .tint(HTTheme.gold)
            .fixedSize(horizontal: false, vertical: true)
    }

    private func linkButton(url: URL, title: String?) -> some View {
        let kind = ProgramLinkKind(url: url)
        let label = kind.label(title)
        return Button {
            openLink(url)
        } label: {
            HStack(alignment: .center, spacing: 10) {
                Image(systemName: kind.symbol)
                    .accessibilityHidden(true)
                Text(label)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
                Spacer(minLength: 0)
            }
            .font(.body.weight(.semibold))
            .foregroundStyle(HTTheme.forest)
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(HTTheme.gold)
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
        .accessibilityHint("Opens in the app")
    }

    /// Site paths the app already claims go through DeepLink.fromWebURL. Everything else stays in this sheet.
    private func openLink(_ url: URL) {
        if let link = DeepLink.fromWebURL(url) {
            DeepLink.post(link)
            return
        }
        let scheme = (url.scheme ?? "").lowercased()
        guard scheme == "https" || scheme == "http" else { return }
        safari = IdentifiedURL(url: url)
    }

    private func headingFont(_ level: Int) -> Font {
        switch level {
        case 1:
            return .system(.title, design: .serif).weight(.bold)
        case 2:
            return .system(.title2, design: .serif).weight(.bold)
        default:
            return .system(.title3, design: .serif).weight(.semibold)
        }
    }
}

struct ProgramLessonSection {
    var blocks: [ProgramHTML.Block]
    var answerAfter: Bool
}

/// Splits a lesson so a written answer can sit under the Homework heading.
func programLessonSections(from source: String) -> [ProgramLessonSection] {
    let blocks = ProgramHTML.blocks(from: source)
    var sections: [ProgramLessonSection] = []
    var current: [ProgramHTML.Block] = []
    var inHomework = false
    for block in blocks {
        if case .heading(_, let text) = block,
           text.trimmingCharacters(in: .whitespacesAndNewlines).caseInsensitiveCompare("Homework") == .orderedSame {
            if !current.isEmpty {
                sections.append(ProgramLessonSection(blocks: current, answerAfter: false))
                current = []
            }
            current.append(block)
            inHomework = true
            continue
        }
        if inHomework, case .heading = block {
            sections.append(ProgramLessonSection(blocks: current, answerAfter: true))
            current = [block]
            inHomework = false
            continue
        }
        current.append(block)
    }
    if !current.isEmpty {
        sections.append(ProgramLessonSection(blocks: current, answerAfter: inHomework))
    }
    if sections.isEmpty {
        return [ProgramLessonSection(blocks: [], answerAfter: false)]
    }
    return sections
}

/// Friendly name and symbol for a module link button. Colors and type stay in HTTheme.
private enum ProgramLinkKind {
    case form
    case video
    case generic

    init(url: URL) {
        let host = (url.host ?? "").lowercased()
        let path = url.path.lowercased()
        if host == "forms.gle" || host.hasSuffix(".forms.gle") {
            self = .form
            return
        }
        if (host == "docs.google.com" || host.hasSuffix(".docs.google.com")) && path.contains("/forms") {
            self = .form
            return
        }
        if Self.isVideo(host) {
            self = .video
            return
        }
        self = .generic
    }

    var symbol: String {
        switch self {
        case .form: return "doc.text"
        case .video: return "play.circle"
        case .generic: return "arrow.up.right"
        }
    }

    func label(_ title: String?) -> String {
        let trimmed = title?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        if !trimmed.isEmpty { return trimmed }
        switch self {
        case .form: return "Open form"
        case .video: return "Watch video"
        case .generic: return "Open link"
        }
    }

    private static func isVideo(_ host: String) -> Bool {
        let names = ["youtube.com", "youtu.be", "youtube-nocookie.com", "vimeo.com"]
        return names.contains { host == $0 || host.hasSuffix(".\($0)") }
    }
}

enum ProgramHTML {
    enum ListItem {
        case text(AttributedString)
        case link(url: URL, title: String?)
        indirect case group([ListItem])
    }

    enum Block {
        case heading(level: Int, text: String)
        case eyebrow(label: String, body: AttributedString)
        case paragraph(AttributedString)
        case bullets([ListItem])
        case numbers([ListItem])
        case link(url: URL, title: String?)
        case rule
    }

    static func blocks(from source: String) -> [Block] {
        let trimmed = source.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return [] }
        if !trimmed.contains("<") {
            return plain(trimmed)
        }
        return parse(trimmed)
    }

    private struct Run {
        var text: String
        var bold: Bool
        var italic: Bool
        var link: URL?
    }

    private enum Token {
        case text(String)
        case open(String, String)
        case close(String)
        case empty(String)
    }

    private static func parse(_ html: String) -> [Block] {
        let cleaned = html.replacingOccurrences(
            of: "(?is)<!--.*?-->|<(script|style)\\b[^>]*>.*?</\\1>",
            with: "",
            options: .regularExpression
        )
        var builder = Builder()
        for token in tokenize(cleaned) {
            builder.consume(token)
        }
        builder.finish()
        return builder.blocks
    }

    private static func tokenize(_ html: String) -> [Token] {
        let pattern = "<\\s*(/?)\\s*([A-Za-z][A-Za-z0-9]*)\\b([^>]*)>"
        guard let regex = try? NSRegularExpression(pattern: pattern) else { return [.text(html)] }
        let ns = html as NSString
        let full = NSRange(location: 0, length: ns.length)
        let matches = regex.matches(in: html, range: full)
        var tokens: [Token] = []
        var cursor = 0
        for match in matches {
            let range = match.range
            if range.location > cursor {
                tokens.append(.text(ns.substring(with: NSRange(location: cursor, length: range.location - cursor))))
            }
            let slash = ns.substring(with: match.range(at: 1))
            let name = ns.substring(with: match.range(at: 2)).lowercased()
            let rest = ns.substring(with: match.range(at: 3))
            let selfClosing = slash.isEmpty && (rest.trimmingCharacters(in: .whitespaces).hasSuffix("/") || name == "br" || name == "hr" || name == "img")
            if !slash.isEmpty {
                tokens.append(.close(name))
            } else if selfClosing {
                tokens.append(.empty(name))
            } else {
                tokens.append(.open(name, rest))
            }
            cursor = range.location + range.length
        }
        if cursor < ns.length {
            tokens.append(.text(ns.substring(from: cursor)))
        }
        return tokens
    }

    private struct Builder {
        var blocks: [Block] = []
        var runs: [Run] = []
        var bold = 0
        var italic = 0
        var link: URL?
        var heading: Int?
        var listOrdered = false
        var inList = false
        var inItem = false
        var items: [[Run]] = []
        var inParagraph = false
        var skip = 0

        mutating func consume(_ token: Token) {
            switch token {
            case .text(let raw):
                guard skip == 0 else { return }
                let text = ProgramHTML.collapse(ProgramHTML.decode(raw))
                if text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                    if inParagraph || inItem || heading != nil, text.contains(" ") || !runs.isEmpty {
                        return
                    }
                    return
                }
                if heading == nil && !inParagraph && !inItem && !inList {
                    inParagraph = true
                }
                runs.append(Run(text: text, bold: bold > 0, italic: italic > 0, link: link))
            case .open(let name, let rest):
                guard skip == 0 else {
                    if name == "script" || name == "style" { skip += 1 }
                    return
                }
                open(name, rest)
            case .close(let name):
                if name == "script" || name == "style" {
                    skip = max(0, skip - 1)
                    return
                }
                guard skip == 0 else { return }
                close(name)
            case .empty(let name):
                guard skip == 0 else { return }
                if name == "br" {
                    runs.append(Run(text: "\n", bold: false, italic: false, link: nil))
                } else if name == "hr" {
                    flushParagraph()
                    closeList()
                    blocks.append(.rule)
                }
            }
        }

        mutating func finish() {
            flushParagraph()
            closeList()
        }

        mutating func open(_ name: String, _ rest: String) {
            switch name {
            case "script", "style":
                skip += 1
            case "h1", "h2", "h3", "h4", "h5", "h6":
                flushParagraph()
                closeList()
                heading = Int(String(name.dropFirst())) ?? 2
                inParagraph = true
            case "p", "blockquote":
                if !inItem {
                    flushParagraph()
                    inParagraph = true
                }
            case "ul":
                flushParagraph()
                closeList()
                inList = true
                listOrdered = false
            case "ol":
                flushParagraph()
                closeList()
                inList = true
                listOrdered = true
            case "li":
                if !inList {
                    inList = true
                    listOrdered = false
                }
                if inItem { closeItem() }
                inItem = true
                runs = []
            case "strong", "b":
                bold += 1
            case "em", "i":
                italic += 1
            case "a":
                if let href = ProgramHTML.attribute("href", in: rest), let url = ProgramHTML.webURL(href, allowSitePath: true) {
                    link = url
                }
            default:
                break
            }
        }

        mutating func close(_ name: String) {
            switch name {
            case "h1", "h2", "h3", "h4", "h5", "h6":
                let row = ProgramHTML.tidy(runs)
                if let button = ProgramHTML.soleButton(from: row) {
                    blocks.append(.link(url: button.url, title: button.title))
                } else {
                    let title = row.map(\.text).joined().trimmingCharacters(in: .whitespacesAndNewlines)
                    if !title.isEmpty {
                        blocks.append(.heading(level: heading ?? 2, text: title))
                    }
                }
                runs = []
                heading = nil
                inParagraph = false
            case "p", "blockquote":
                if inItem { return }
                flushParagraph()
            case "li":
                closeItem()
            case "ul", "ol":
                closeList()
            case "strong", "b":
                bold = max(0, bold - 1)
            case "em", "i":
                italic = max(0, italic - 1)
            case "a":
                link = nil
            default:
                break
            }
        }

        mutating func closeItem() {
            let item = ProgramHTML.tidy(runs)
            if !item.isEmpty { items.append(item) }
            runs = []
            inItem = false
        }

        mutating func closeList() {
            if inItem { closeItem() }
            guard inList else { return }
            let rendered = ProgramHTML.listItems(from: items)
            if !rendered.isEmpty {
                blocks.append(listOrdered ? .numbers(rendered) : .bullets(rendered))
            }
            items = []
            inList = false
            listOrdered = false
        }

        mutating func flushParagraph() {
            guard heading == nil else { return }
            let source = runs
            runs = []
            inParagraph = false
            guard !inItem && !inList else { return }
            for line in ProgramHTML.lines(from: source) {
                blocks.append(contentsOf: ProgramHTML.blocks(fromLine: line))
            }
        }
    }

    private static func lines(from runs: [Run]) -> [[Run]] {
        var rows: [[Run]] = [[]]
        for run in runs {
            let parts = run.text.components(separatedBy: "\n")
            for (index, part) in parts.enumerated() {
                if index > 0 { rows.append([]) }
                if part.isEmpty { continue }
                var next = run
                next.text = part
                rows[rows.count - 1].append(next)
            }
        }
        return rows
    }

    private static func tidy(_ runs: [Run]) -> [Run] {
        var copy = runs
        while let first = copy.first, first.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            copy.removeFirst()
        }
        while let last = copy.last, last.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            copy.removeLast()
        }
        guard !copy.isEmpty else { return [] }
        copy[0].text = copy[0].text.replacingOccurrences(of: "^\\s+", with: "", options: .regularExpression)
        let last = copy.count - 1
        copy[last].text = copy[last].text.replacingOccurrences(of: "\\s+$", with: "", options: .regularExpression)
        return copy.filter { !$0.text.isEmpty }
    }

    private struct LinkSpec {
        var url: URL
        var title: String?
    }

    private enum Segment {
        case runs([Run])
        case link(LinkSpec)
    }

    private enum URLPiece {
        case text(String)
        case url(URL)
    }

    private static func blocks(fromLine source: [Run]) -> [Block] {
        let row = tidy(source)
        guard !row.isEmpty else { return [] }
        if let eyebrow = eyebrowLine(from: row) {
            return eyebrow
        }
        return flow(row)
    }

    private static func eyebrowLine(from row: [Run]) -> [Block]? {
        guard let first = row.first, first.bold else { return nil }
        let label = first.text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard label.count > 1, label.count <= 48, label.hasSuffix(":") else { return nil }
        let name = String(label.dropLast()).trimmingCharacters(in: .whitespacesAndNewlines)
        guard !name.isEmpty else { return nil }
        let rest = tidy(Array(row.dropFirst()))
        if rest.isEmpty {
            return [.eyebrow(label: name, body: AttributedString())]
        }
        let flowed = flow(rest)
        if flowed.count == 1, case .paragraph(let text) = flowed[0] {
            return [.eyebrow(label: name, body: text)]
        }
        if let firstBlock = flowed.first, case .paragraph(let text) = firstBlock {
            return [.eyebrow(label: name, body: text)] + Array(flowed.dropFirst())
        }
        return [.eyebrow(label: name, body: AttributedString())] + flowed
    }

    private static func flow(_ row: [Run]) -> [Block] {
        if let button = soleButton(from: row) {
            return [.link(url: button.url, title: button.title)]
        }
        var blocks: [Block] = []
        for segment in segments(from: row) {
            switch segment {
            case .runs(let runs):
                let text = attributed(runs)
                if !text.characters.isEmpty {
                    blocks.append(.paragraph(text))
                }
            case .link(let spec):
                blocks.append(.link(url: spec.url, title: spec.title))
            }
        }
        return blocks
    }

    /// The whole line is one link, or the whole line is a bare URL.
    private static func soleButton(from runs: [Run]) -> LinkSpec? {
        let row = tidy(runs)
        guard !row.isEmpty else { return nil }
        let linked = row.filter { $0.link != nil }
        let loose = row.filter { $0.link == nil }.map(\.text).joined()
        let urls = Array(Set(linked.compactMap(\.link)))
        if urls.count == 1, isPunctuationOnly(loose), let url = linked.compactMap(\.link).first {
            let text = linked.map(\.text).joined().trimmingCharacters(in: .whitespacesAndNewlines)
            if text.isEmpty || isURLLikeDisplay(text) {
                return LinkSpec(url: url, title: nil)
            }
            return LinkSpec(url: url, title: text)
        }
        if linked.isEmpty, let url = bareURL(row.map(\.text).joined()) {
            return LinkSpec(url: url, title: nil)
        }
        return nil
    }

    private static func segments(from runs: [Run]) -> [Segment] {
        var segments: [Segment] = []
        var buffer: [Run] = []
        func flush() {
            let cleaned = tidy(buffer)
            buffer = []
            if !cleaned.isEmpty { segments.append(.runs(cleaned)) }
        }
        for run in runs {
            if let url = run.link {
                let visible = run.text.trimmingCharacters(in: .whitespacesAndNewlines)
                if visible.isEmpty || isURLLikeDisplay(visible) {
                    flush()
                    segments.append(.link(LinkSpec(url: url, title: nil)))
                    continue
                }
                buffer.append(run)
                continue
            }
            let pieces = splitBareURLs(run.text)
            let hasURL = pieces.contains { piece in
                if case .url = piece { return true }
                return false
            }
            if !hasURL {
                buffer.append(run)
                continue
            }
            for piece in pieces {
                switch piece {
                case .text(let text):
                    guard !text.isEmpty else { continue }
                    var next = run
                    next.text = text
                    next.link = nil
                    buffer.append(next)
                case .url(let url):
                    flush()
                    segments.append(.link(LinkSpec(url: url, title: nil)))
                }
            }
        }
        flush()
        return segments
    }

    private static func listItems(from groups: [[Run]]) -> [ListItem] {
        groups.compactMap { runs in
            var lineBlocks: [Block] = []
            for line in lines(from: runs) {
                lineBlocks.append(contentsOf: blocks(fromLine: line))
            }
            return listItem(from: lineBlocks)
        }
    }

    private static func listItem(from blocks: [Block]) -> ListItem? {
        var parts: [ListItem] = []
        for block in blocks {
            switch block {
            case .paragraph(let text):
                if !text.characters.isEmpty { parts.append(.text(text)) }
            case .link(let url, let title):
                parts.append(.link(url: url, title: title))
            case .eyebrow(let label, let body):
                var text = AttributedString(label)
                text.font = .body.bold()
                text.foregroundColor = HTTheme.gold
                if !body.characters.isEmpty {
                    text.append(AttributedString(" "))
                    text.append(body)
                }
                parts.append(.text(text))
            case .heading(_, let title):
                let trimmed = title.trimmingCharacters(in: .whitespacesAndNewlines)
                if !trimmed.isEmpty {
                    var text = AttributedString(trimmed)
                    text.font = .body.bold()
                    text.foregroundColor = HTTheme.forest
                    parts.append(.text(text))
                }
            case .bullets, .numbers, .rule:
                break
            }
        }
        if parts.isEmpty { return nil }
        if parts.count == 1 { return parts[0] }
        return .group(parts)
    }

    private static func attributed(_ runs: [Run]) -> AttributedString {
        var out = AttributedString()
        for run in tidy(runs) {
            var piece = AttributedString(run.text)
            if run.bold && run.italic {
                piece.font = .body.bold().italic()
            } else if run.bold {
                piece.font = .body.bold()
            } else if run.italic {
                piece.font = .body.italic()
            }
            if let link = run.link {
                piece.link = link
                piece.underlineStyle = .single
                piece.foregroundColor = HTTheme.gold
            } else {
                piece.foregroundColor = HTTheme.forest
            }
            out.append(piece)
        }
        return out
    }

    private static func collapse(_ text: String) -> String {
        text.replacingOccurrences(of: "\\s+", with: " ", options: .regularExpression)
    }

    private static func decode(_ raw: String) -> String {
        var text = raw.replacingOccurrences(of: "\u{00A0}", with: " ")
        var output = ""
        var index = text.startIndex
        while index < text.endIndex {
            if text[index] == "&", let end = text[index...].firstIndex(of: ";"), text.distance(from: index, to: end) < 12 {
                let token = String(text[index...end])
                if token.hasPrefix("&#") {
                    let body = token.dropFirst(2).dropLast()
                    let scalar: UInt32?
                    if body.first == "x" || body.first == "X" {
                        scalar = UInt32(body.dropFirst(), radix: 16)
                    } else {
                        scalar = UInt32(body)
                    }
                    if let scalar, let unicode = UnicodeScalar(scalar) {
                        output.append(Character(unicode))
                        index = text.index(after: end)
                        continue
                    }
                }
            }
            output.append(text[index])
            index = text.index(after: index)
        }
        text = output
        let named = [
            "&nbsp;": " ",
            "&ndash;": "–",
            "&mdash;": "—",
            "&rsquo;": "’",
            "&lsquo;": "‘",
            "&rdquo;": "”",
            "&ldquo;": "“",
            "&hellip;": "…",
            "&quot;": "\"",
            "&#39;": "'",
            "&apos;": "'",
            "&frac12;": "½",
            "&lt;": "<",
            "&gt;": ">",
            "&amp;": "&",
        ]
        for (key, value) in named {
            text = text.replacingOccurrences(of: key, with: value)
        }
        return text
    }

    private static func attribute(_ name: String, in rest: String) -> String? {
        let pattern = "\\b\(name)\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')"
        guard let regex = try? NSRegularExpression(pattern: pattern, options: [.caseInsensitive]) else { return nil }
        let ns = rest as NSString
        guard let match = regex.firstMatch(in: rest, range: NSRange(location: 0, length: ns.length)) else { return nil }
        if match.range(at: 1).location != NSNotFound { return decode(ns.substring(with: match.range(at: 1))) }
        if match.range(at: 2).location != NSNotFound { return decode(ns.substring(with: match.range(at: 2))) }
        return nil
    }

    private static func plain(_ text: String) -> [Block] {
        let normalized = text.replacingOccurrences(of: "\r\n", with: "\n").replacingOccurrences(of: "\r", with: "\n")
        var blocks: [Block] = []
        for chunk in normalized.components(separatedBy: "\n\n") {
            let trimmed = chunk.trimmingCharacters(in: .whitespacesAndNewlines)
            if trimmed.isEmpty { continue }
            if trimmed.hasPrefix("#") {
                let title = String(trimmed.drop(while: { $0 == "#" || $0 == " " }))
                if !title.isEmpty {
                    if let block = standalonePlainLink(title) {
                        blocks.append(block)
                    } else {
                        blocks.append(.heading(level: 2, text: title))
                    }
                }
                continue
            }
            let lines = trimmed.components(separatedBy: "\n").map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }
            if !lines.isEmpty && lines.allSatisfy({ $0.hasPrefix("- ") || $0.hasPrefix("* ") || $0.hasPrefix("• ") }) {
                let items = lines.compactMap { line -> ListItem? in
                    let body = String(line.dropFirst(2)).trimmingCharacters(in: .whitespaces)
                    guard !body.isEmpty else { return nil }
                    if let block = standalonePlainLink(body), case .link(let url, let title) = block {
                        return .link(url: url, title: title)
                    }
                    return listItem(from: proseWithBareURLs(body))
                }
                if !items.isEmpty {
                    blocks.append(.bullets(items))
                    continue
                }
            }
            blocks.append(contentsOf: plainChunk(trimmed))
        }
        return blocks
    }

    /// Keeps ordinary paragraphs together. A line that is only a link becomes a button.
    private static func plainChunk(_ text: String) -> [Block] {
        var blocks: [Block] = []
        var prose: [String] = []
        func flush() {
            let raw = prose.joined(separator: "\n").trimmingCharacters(in: .whitespacesAndNewlines)
            prose.removeAll()
            guard !raw.isEmpty else { return }
            blocks.append(contentsOf: proseWithBareURLs(raw))
        }
        for line in text.components(separatedBy: "\n") {
            let trimmed = line.trimmingCharacters(in: .whitespaces)
            if let block = standalonePlainLink(trimmed) {
                flush()
                blocks.append(block)
            } else {
                prose.append(line)
            }
        }
        flush()
        return blocks
    }

    private static func proseWithBareURLs(_ text: String) -> [Block] {
        let pieces = splitBareURLs(text)
        if pieces.count == 1, case .text = pieces[0] {
            return [.paragraph(inline(text))]
        }
        var blocks: [Block] = []
        for piece in pieces {
            switch piece {
            case .text(let raw):
                let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
                guard trimmed.contains(where: { $0.isLetter || $0.isNumber }) else { continue }
                blocks.append(.paragraph(inline(trimmed)))
            case .url(let url):
                blocks.append(.link(url: url, title: nil))
            }
        }
        if blocks.isEmpty {
            return [.paragraph(inline(text))]
        }
        return blocks
    }

    private static func standalonePlainLink(_ line: String) -> Block? {
        let trimmed = line.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return nil }
        if let url = bareURL(trimmed) {
            return .link(url: url, title: nil)
        }
        if let link = wholeMarkdownLink(trimmed) {
            let title = isBareURLText(link.label) ? nil : link.label
            return .link(url: link.url, title: title)
        }
        return nil
    }

    private static func wholeMarkdownLink(_ line: String) -> (label: String, url: URL)? {
        let pattern = #"^\[([^\]]+)\]\(([^)\s]+)\)$"#
        guard let regex = try? NSRegularExpression(pattern: pattern) else { return nil }
        let ns = line as NSString
        let range = NSRange(location: 0, length: ns.length)
        guard let match = regex.firstMatch(in: line, range: range), match.range == range else { return nil }
        let label = ns.substring(with: match.range(at: 1))
        let dest = ns.substring(with: match.range(at: 2))
        guard let url = webURL(dest, allowSitePath: true) ?? bareURL(label) else { return nil }
        return (label, url)
    }

    private static func isBareURLText(_ text: String) -> Bool {
        bareURL(text) != nil
    }

    /// Visible text that is a URL, even when the characters won't parse cleanly. The href is what we open.
    private static func isURLLikeDisplay(_ text: String) -> Bool {
        if isBareURLText(text) { return true }
        let lower = text.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        if lower.hasPrefix("http://") || lower.hasPrefix("https://") || lower.hasPrefix("www.") { return true }
        let host = String(lower.split(separator: "/").first ?? "")
        let known = ["forms.gle", "youtu.be", "youtube.com", "youtube-nocookie.com", "vimeo.com", "docs.google.com"]
        return known.contains { host == $0 || host.hasSuffix(".\($0)") }
    }

    private static func isPunctuationOnly(_ text: String) -> Bool {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return true }
        let marks = CharacterSet(charactersIn: ".,;:!?)]}\"'")
        return trimmed.unicodeScalars.allSatisfy { marks.contains($0) }
    }

    private static func bareURL(_ text: String) -> URL? {
        var trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return nil }
        if trimmed.hasPrefix("<"), trimmed.hasSuffix(">"), trimmed.count >= 3 {
            let inner = String(trimmed.dropFirst().dropLast()).trimmingCharacters(in: .whitespacesAndNewlines)
            if looksLikeURL(inner) { trimmed = inner }
        }
        while let first = trimmed.first, "([\"'".contains(first) {
            trimmed.removeFirst()
        }
        while let last = trimmed.last, ".,;:!?\"'".contains(last) {
            trimmed.removeLast()
        }
        if trimmed.last == ")", !trimmed.contains("(") { trimmed.removeLast() }
        if trimmed.last == "]", !trimmed.contains("[") { trimmed.removeLast() }
        guard looksLikeURL(trimmed) else { return nil }
        if !trimmed.contains("://") {
            return webURL("https://" + trimmed, allowSitePath: false)
        }
        return webURL(trimmed, allowSitePath: false)
    }

    private static func looksLikeURL(_ text: String) -> Bool {
        let lower = text.lowercased()
        if lower.hasPrefix("http://") || lower.hasPrefix("https://") || lower.hasPrefix("www.") {
            return true
        }
        let host = String(lower.split(separator: "/").first ?? "")
        let known = ["forms.gle", "youtu.be", "youtube.com", "youtube-nocookie.com", "vimeo.com", "docs.google.com"]
        return known.contains { host == $0 || host.hasSuffix(".\($0)") }
    }

    /// http(s) only. Root-relative hrefs resolve on the coaching site so universal links still match.
    private static func webURL(_ raw: String, allowSitePath: Bool) -> URL? {
        var s = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !s.isEmpty else { return nil }
        let lower = s.lowercased()
        if lower.hasPrefix("mailto:") || lower.hasPrefix("tel:") || lower.hasPrefix("javascript:") {
            return nil
        }
        if s.hasPrefix("//") {
            s = "https:" + s
        } else if allowSitePath && s.hasPrefix("/") {
            s = "https://mindandbodyresetcoach.com" + s
        } else if !s.contains("://") && (lower.hasPrefix("www.") || (s.contains(".") && !s.contains(" "))) {
            s = "https://" + s
        }
        guard let url = URL(string: s) else { return nil }
        let scheme = (url.scheme ?? "").lowercased()
        guard scheme == "http" || scheme == "https" else { return nil }
        guard let host = url.host, host.contains(".") else { return nil }
        return url
    }

    private static func splitBareURLs(_ text: String) -> [URLPiece] {
        let pattern = #"\[([^\]]+)\]\(([^)\s]+)\)|https?://[^\s<>"']+|www\.[^\s<>"']+|(?:[a-z0-9-]+\.)?(?:forms\.gle|youtu\.be|youtube\.com|youtube-nocookie\.com|vimeo\.com|docs\.google\.com)/[^\s<>"']+"#
        guard let regex = try? NSRegularExpression(pattern: pattern, options: [.caseInsensitive]) else {
            return [.text(text)]
        }
        let ns = text as NSString
        let matches = regex.matches(in: text, range: NSRange(location: 0, length: ns.length))
        if matches.isEmpty { return [.text(text)] }
        var pieces: [URLPiece] = []
        var cursor = 0
        func appendText(_ raw: String) {
            guard !raw.isEmpty else { return }
            if case .text(let existing) = pieces.last {
                pieces[pieces.count - 1] = .text(existing + raw)
            } else {
                pieces.append(.text(raw))
            }
        }
        for match in matches {
            let start = match.range.location
            if start > cursor {
                appendText(ns.substring(with: NSRange(location: cursor, length: start - cursor)))
            }
            let raw = ns.substring(with: match.range)
            let labelRange = match.range(at: 1)
            if labelRange.location != NSNotFound {
                let label = ns.substring(with: labelRange)
                let dest = ns.substring(with: match.range(at: 2))
                if isBareURLText(label), let url = webURL(dest, allowSitePath: true) ?? bareURL(label) {
                    pieces.append(.url(url))
                } else {
                    appendText(raw)
                }
            } else if !isURLBoundary(ns, at: start) {
                appendText(raw)
            } else {
                let trimmed = trimURLToken(raw)
                if let url = bareURL(trimmed.core) {
                    pieces.append(.url(url))
                } else {
                    appendText(raw)
                }
            }
            cursor = start + match.range.length
        }
        if cursor < ns.length {
            appendText(ns.substring(from: cursor))
        }
        return pieces.isEmpty ? [.text(text)] : pieces
    }

    private static func isURLBoundary(_ ns: NSString, at location: Int) -> Bool {
        if location <= 0 { return true }
        let prev = ns.substring(with: NSRange(location: location - 1, length: 1))
        guard let ch = prev.first else { return true }
        if ch.isLetter || ch.isNumber || ch == "@" || ch == "/" || ch == "." { return false }
        return true
    }

    private static func trimURLToken(_ raw: String) -> (core: String, trailing: String) {
        var core = raw
        var trailing = ""
        let simple: Set<Character> = [".", ",", ";", ":", "!", "?", "\"", "'"]
        while let last = core.last, simple.contains(last) {
            trailing.insert(last, at: trailing.startIndex)
            core.removeLast()
        }
        if core.last == ")", !core.contains("(") {
            trailing.insert(")", at: trailing.startIndex)
            core.removeLast()
        }
        if core.last == "]", !core.contains("[") {
            trailing.insert("]", at: trailing.startIndex)
            core.removeLast()
        }
        if core.last == ">", !core.contains("<") {
            trailing.insert(">", at: trailing.startIndex)
            core.removeLast()
        }
        return (core, trailing)
    }

    private static func inline(_ markdown: String) -> AttributedString {
        let options = AttributedString.MarkdownParsingOptions(interpretedSyntax: .inlineOnlyPreservingWhitespace)
        if let parsed = try? AttributedString(markdown: markdown, options: options) {
            return parsed
        }
        return AttributedString(markdown)
    }
}

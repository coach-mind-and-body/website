import Foundation
import Network

/// Relays live Apple Watch stats from the iPhone to the Apple TV app.
/// Matches the TV listener: Bonjour `_mbr-workout._tcp`, newline-delimited JSON.
/// Fails silently when no Watch stats are available or no TV is on the network.
@MainActor
final class WatchStatsRelay {
    static let shared = WatchStatsRelay()

    private var browser: NWBrowser?
    private var connection: NWConnection?
    private var latestLine: Data?
    private var sendLoop: Task<Void, Never>?
    private var isActive = false

    private init() {}

    func start() {
        guard LiveWorkoutLogic.liveWatchStatsEnabled() else {
            stop()
            return
        }
        isActive = true
        startBrowserIfNeeded()
        startSendLoopIfNeeded()
    }

    func stop() {
        isActive = false
        sendLoop?.cancel()
        sendLoop = nil
        latestLine = nil
        connection?.cancel()
        connection = nil
        browser?.cancel()
        browser = nil
    }

    func publish(_ stats: LiveWorkoutStats) {
        guard isActive, LiveWorkoutLogic.liveWatchStatsEnabled() else { return }
        switch stats.phase {
        case .starting, .running, .paused, .recovering, .disconnected:
            break
        default:
            return
        }
        latestLine = encode(stats)
        sendLatest()
    }

    private func startBrowserIfNeeded() {
        guard browser == nil else { return }
        let descriptor = NWBrowser.Descriptor.bonjour(type: AppConfig.bonjourServiceType, domain: nil)
        let parameters = NWParameters.tcp
        parameters.includePeerToPeer = true
        let browser = NWBrowser(for: descriptor, using: parameters)
        browser.browseResultsChangedHandler = { [weak self] results, _ in
            Task { @MainActor in
                self?.connectIfNeeded(results)
            }
        }
        browser.stateUpdateHandler = { [weak self] state in
            Task { @MainActor in
                if case .failed = state {
                    self?.browser?.cancel()
                    self?.browser = nil
                }
            }
        }
        browser.start(queue: .main)
        self.browser = browser
    }

    private func connectIfNeeded(_ results: Set<NWBrowser.Result>) {
        guard isActive, connection == nil else { return }
        guard let result = results.first else { return }
        let parameters = NWParameters.tcp
        parameters.includePeerToPeer = true
        let connection = NWConnection(to: result.endpoint, using: parameters)
        connection.stateUpdateHandler = { [weak self] state in
            Task { @MainActor in
                guard let self else { return }
                switch state {
                case .ready:
                    self.sendLatest()
                case .failed, .cancelled:
                    if self.connection === connection {
                        self.connection = nil
                    }
                default:
                    break
                }
            }
        }
        connection.start(queue: .main)
        self.connection = connection
    }

    private func startSendLoopIfNeeded() {
        guard sendLoop == nil else { return }
        sendLoop = Task { [weak self] in
            while !Task.isCancelled {
                await MainActor.run {
                    self?.sendLatest()
                    if self?.connection == nil, let browser = self?.browser {
                        self?.connectIfNeeded(browser.browseResults)
                    } else if self?.browser == nil, self?.isActive == true {
                        self?.startBrowserIfNeeded()
                    }
                }
                try? await Task.sleep(for: .milliseconds(800))
            }
        }
    }

    private func sendLatest() {
        guard let connection, connection.state == .ready, let latestLine else { return }
        connection.send(content: latestLine, completion: .contentProcessed { [weak self] error in
            guard error != nil else { return }
            Task { @MainActor in
                self?.connection?.cancel()
                self?.connection = nil
            }
        })
    }

    private func encode(_ stats: LiveWorkoutStats) -> Data? {
        var object: [String: Any] = [
            "v": 1,
            "calories": Int(stats.activeCalories.rounded()),
            "elapsedSeconds": Double(stats.elapsedSeconds),
        ]
        if let heartRate = stats.heartRate, heartRate > 0 {
            object["heartRate"] = Int(heartRate.rounded())
        }
        if let effort = stats.effort {
            object["effort"] = effort.rawValue
        }
        guard var data = try? JSONSerialization.data(withJSONObject: object, options: []) else {
            return nil
        }
        data.append(0x0A)
        return data
    }
}

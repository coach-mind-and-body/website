import Foundation
import Network
import Observation

/// Apple TV listens on the local network. The iPhone app connects and relays Watch stats.
@MainActor
@Observable
final class WatchStatsListener {
    private(set) var isListening = false
    private(set) var statusText = "Watch stats idle"
    private var listener: NWListener?
    private var connections: [ObjectIdentifier: NWConnection] = [:]
    private var buffers: [ObjectIdentifier: Data] = [:]
    private weak var store: WatchStatsStore?

    func start(store: WatchStatsStore) {
        self.store = store
        guard listener == nil else { return }
        do {
            let parameters = NWParameters.tcp
            parameters.includePeerToPeer = true
            let listener = try NWListener(using: parameters)
            listener.service = NWListener.Service(name: "Mind and Body Reset", type: AppConfig.bonjourServiceType)
            listener.stateUpdateHandler = { [weak self] state in
                Task { @MainActor in
                    self?.handle(state)
                }
            }
            listener.newConnectionHandler = { [weak self] connection in
                Task { @MainActor in
                    self?.accept(connection)
                }
            }
            listener.start(queue: .main)
            self.listener = listener
            isListening = true
            statusText = "Listening for iPhone Watch stats"
        } catch {
            statusText = "Could not start Watch stats listener"
            isListening = false
        }
    }

    func stop() {
        connections.values.forEach { $0.cancel() }
        connections.removeAll()
        buffers.removeAll()
        listener?.cancel()
        listener = nil
        isListening = false
        statusText = "Watch stats idle"
    }

    private func handle(_ state: NWListener.State) {
        switch state {
        case .ready:
            isListening = true
            statusText = "Listening for iPhone Watch stats"
        case .failed:
            isListening = false
            statusText = "Watch stats listener failed"
            listener = nil
        case .cancelled:
            isListening = false
            statusText = "Watch stats idle"
        default:
            break
        }
    }

    private func accept(_ connection: NWConnection) {
        let id = ObjectIdentifier(connection)
        connections[id] = connection
        buffers[id] = Data()
        connection.stateUpdateHandler = { [weak self] state in
            Task { @MainActor in
                if case .failed = state { self?.drop(id) }
                if case .cancelled = state { self?.drop(id) }
            }
        }
        connection.start(queue: .main)
        receive(on: connection, id: id)
        statusText = "iPhone connected"
    }

    private func receive(on connection: NWConnection, id: ObjectIdentifier) {
        connection.receive(minimumIncompleteLength: 1, maximumLength: 16_384) { [weak self] data, _, isComplete, error in
            Task { @MainActor in
                guard let self else { return }
                if let data, !data.isEmpty {
                    self.ingest(data, id: id)
                }
                if isComplete || error != nil {
                    self.drop(id)
                    return
                }
                self.receive(on: connection, id: id)
            }
        }
    }

    private func ingest(_ data: Data, id: ObjectIdentifier) {
        var buffer = buffers[id] ?? Data()
        buffer.append(data)
        while let range = buffer.range(of: Data([0x0A])) {
            let line = buffer.subdata(in: buffer.startIndex..<range.lowerBound)
            buffer.removeSubrange(buffer.startIndex...range.lowerBound)
            decode(line)
        }
        if buffer.count > 32_768 {
            buffer.removeAll()
        }
        buffers[id] = buffer
        if !buffer.isEmpty, buffer.last != 0x0A {
            decode(buffer)
        }
    }

    private func decode(_ data: Data) {
        guard !data.isEmpty else { return }
        if let packet = try? JSONDecoder().decode(WatchStatsPacket.self, from: data) {
            store?.apply(packet, source: "Apple Watch")
        }
    }

    private func drop(_ id: ObjectIdentifier) {
        connections[id]?.cancel()
        connections[id] = nil
        buffers[id] = nil
        if connections.isEmpty {
            statusText = isListening ? "Listening for iPhone Watch stats" : "Watch stats idle"
        }
    }
}

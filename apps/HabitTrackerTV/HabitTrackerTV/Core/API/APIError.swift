import Foundation

enum APIError: LocalizedError {
    case notConfigured
    case unauthorized
    case empty
    case server(String)
    case badPayload(String)
    case http(Int, String)
    case network(Error)

    var errorDescription: String? {
        switch self {
        case .notConfigured: return "The app is not configured."
        case .unauthorized: return "Please sign in again."
        case .empty: return "Empty response."
        case .server(let message): return message
        case .badPayload(let message): return "Unexpected response: \(message)"
        case .http(let code, let message): return "Server \(code): \(message)"
        case .network(let error): return error.localizedDescription
        }
    }
}

extension Error {
    var isCancellation: Bool {
        if self is CancellationError { return true }
        if (self as? URLError)?.code == .cancelled { return true }
        if let api = self as? APIError, case .network(let inner) = api {
            return inner.isCancellation
        }
        let ns = self as NSError
        return ns.domain == NSURLErrorDomain && ns.code == NSURLErrorCancelled
    }
}

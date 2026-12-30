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
        case .notConfigured: return "We couldn't reach Mind & Body Reset just now. Please try again."
        case .unauthorized: return "Please sign in again."
        case .empty: return "We couldn't load that just now. Please try again."
        case .server(let message): return message
        case .badPayload: return "We couldn't load that just now. Please try again."
        case .http: return "We couldn't load that just now. Please try again."
        case .network: return "Please check your connection and try again."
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

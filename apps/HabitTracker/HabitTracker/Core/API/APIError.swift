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
        case .server(let m): return m
        case .badPayload: return "We couldn't load that just now. Please try again."
        case .http: return "We couldn't load that just now. Please try again."
        case .network: return "Please check your connection and try again."
        }
    }
}

extension Error {
    /// Task or URLSession cancellation (a refresh superseded by another, a date change, `.task` restart).
    /// Not a failure to show. Leaves any real message already on screen alone.
    var isCancellation: Bool {
        if self is CancellationError { return true }
        if (self as? URLError)?.code == .cancelled { return true }
        if let api = self as? APIError, case .network(let inner) = api {
            return inner.isCancellation
        }
        let ns = self as NSError
        // NSURLErrorCancelled is -999.
        return ns.domain == NSURLErrorDomain && ns.code == NSURLErrorCancelled
    }
}

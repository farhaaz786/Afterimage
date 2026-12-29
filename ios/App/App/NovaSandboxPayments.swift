// Experiment only. Not compiled into ordinary Debug, physical iPhone or Release.
// No Capacitor bridge, production endpoints, credentials or game wallet access.
#if DEBUG && targetEnvironment(simulator) && NOVA_SANDBOX_PAYMENT_TEST
import Foundation
import UIKit
import StoreKit

@available(iOS 16.0, *)
private enum NovaSandboxPaymentError: Error {
    case disabled, invalidCredential, invalidResponse, accountMismatch, unavailable, notDelivered
}

@available(iOS 16.0, *)
private final class NovaNoRedirects: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest,
                    completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}

@available(iOS 16.0, *)
private struct NovaSandboxWallet: Decodable {
    let paidCoins: Int
    let underReview: Bool
    let appAccountToken: UUID
}

@available(iOS 16.0, *)
private struct NovaSandboxAck: Decodable {
    let transactionId: String
    let productId: String
    let appAccountToken: UUID
    let environment: String
}

@available(iOS 16.0, *)
private struct NovaSandboxDelivery: Decodable {
    let result: String
    let wallet: NovaSandboxWallet
    let ack: NovaSandboxAck?
}

@available(iOS 16.0, *)
private final class NovaSandboxTransport {
    // The backend is loopback-only; never accept a URL from web content/input.
    private let base = "http://127.0.0.1:8787"
    private let credential: String
    private let session: URLSession
    init(credential: String) throws {
        guard credential.range(of: "^[A-Za-z0-9_-]{43}$", options: .regularExpression) != nil else {
            throw NovaSandboxPaymentError.invalidCredential
        }
        self.credential = credential
        let config = URLSessionConfiguration.ephemeral
        config.timeoutIntervalForRequest = 15
        config.timeoutIntervalForResource = 25
        config.urlCache = nil
        config.httpCookieStorage = nil
        config.urlCredentialStorage = nil
        config.httpShouldSetCookies = false
        config.requestCachePolicy = .reloadIgnoringLocalCacheData
        session = URLSession(configuration: config, delegate: NovaNoRedirects(), delegateQueue: nil)
    }
    deinit { session.invalidateAndCancel() }
    private func request<T: Decodable>(_ path: String, payload: Data? = nil) async throws -> T {
        guard ["/v1/wallet", "/v1/purchases"].contains(path),
              let url = URL(string: base + path) else { throw NovaSandboxPaymentError.invalidResponse }
        var req = URLRequest(url: url)
        req.setValue("Bearer " + credential, forHTTPHeaderField: "Authorization")
        req.setValue("application/json", forHTTPHeaderField: "Accept")
        if let payload = payload {
            req.httpMethod = "POST"
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
            req.httpBody = payload
        }
        let (data, response) = try await session.data(for: req)
        guard let http = response as? HTTPURLResponse, http.statusCode == 200,
              http.url == url, data.count <= 65536,
              http.mimeType == "application/json" else { throw NovaSandboxPaymentError.invalidResponse }
        return try JSONDecoder().decode(T.self, from: data)
    }
    func wallet() async throws -> NovaSandboxWallet {
        let wallet: NovaSandboxWallet = try await request("/v1/wallet")
        guard wallet.paidCoins >= 0 else { throw NovaSandboxPaymentError.invalidResponse }
        return wallet
    }
    func deliver(_ jws: String) async throws -> NovaSandboxDelivery {
        guard jws.utf8.count <= 120000,
              jws.range(of: "^[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+$", options: .regularExpression) != nil else {
            throw NovaSandboxPaymentError.invalidResponse
        }
        return try await request("/v1/purchases", payload: JSONEncoder().encode(["signedTransaction": jws]))
    }
}

@available(iOS 16.0, *)
@MainActor
private final class NovaSandboxCoordinator {
    static let products: Set<String> = [
        "com.farhaaz.novastreak.sandbox.coins500",
        "com.farhaaz.novastreak.sandbox.coins2500"
    ]
    private let transport: NovaSandboxTransport
    private(set) var wallet: NovaSandboxWallet?
    private var busy = false
    private var updates: Task<Void, Never>?
    private var recoveryNeeded = false
    var onChange: (() -> Void)?
    init(credential: String) throws { transport = try NovaSandboxTransport(credential: credential) }
    deinit { updates?.cancel() }

    private func preflight() async throws {
        let env = ProcessInfo.processInfo.environment
        guard env["NOVA_SANDBOX_STOREKIT"] == "1", env["NOVA_LOCAL_STOREKIT"] != "1",
              Bundle.main.bundleIdentifier == "com.farhaaz.novastreak" else { throw NovaSandboxPaymentError.disabled }
        guard case .verified(let app) = try await AppTransaction.shared,
              app.environment == .sandbox else { throw NovaSandboxPaymentError.disabled }
    }
    private func refreshWallet() async throws {
        let fresh = try await transport.wallet()
        if let previous = wallet, previous.appAccountToken != fresh.appAccountToken {
            throw NovaSandboxPaymentError.accountMismatch
        }
        wallet = fresh
        onChange?()
    }
    // A successful response is not sufficient: bind acknowledgement to the
    // precise verified transaction and authenticated server wallet.
    private func deliver(_ result: VerificationResult<StoreKit.Transaction>) async throws {
        guard case .verified(let transaction) = result,
              transaction.environment == .sandbox,
              Self.products.contains(transaction.productID),
              transaction.productType == .consumable,
              transaction.revocationDate == nil,
              let account = wallet?.appAccountToken,
              transaction.appAccountToken == account else { throw NovaSandboxPaymentError.accountMismatch }
        let reply = try await transport.deliver(result.jwsRepresentation)
        guard reply.wallet.appAccountToken == account,
              reply.wallet.paidCoins >= 0 else { throw NovaSandboxPaymentError.accountMismatch }
        wallet = reply.wallet
        onChange?()
        guard ["granted", "already-granted"].contains(reply.result),
              !reply.wallet.underReview, let ack = reply.ack,
              ack.transactionId == String(transaction.id),
              ack.productId == transaction.productID,
              ack.appAccountToken == account, ack.environment == "Sandbox" else {
            // Leave unfinished for recovery or review. No local coin grant.
            throw NovaSandboxPaymentError.notDelivered
        }
        await transaction.finish()
    }

    private func recoverUnfinished() async throws {
        var failures = false
        for await result in StoreKit.Transaction.unfinished {
            // Never touch local test, production, unverified or another
            // account's transactions. StoreKit retains unfinished entries.
            guard case .verified(let t) = result,
                  t.environment == .sandbox,
                  Self.products.contains(t.productID),
                  t.appAccountToken == wallet?.appAccountToken else { continue }
            do { try await deliver(result) } catch { failures = true }
        }
        if failures { throw NovaSandboxPaymentError.notDelivered }
    }
    private func startUpdates() {
        guard updates == nil else { return }
        updates = Task { @MainActor [weak self] in
            for await result in StoreKit.Transaction.updates {
                guard !Task.isCancelled, let self = self else { return }
                guard case .verified(let t) = result, t.environment == .sandbox,
                      Self.products.contains(t.productID),
                      t.appAccountToken == self.wallet?.appAccountToken else { continue }
                self.recoveryNeeded = true
                if !self.busy { try? await self.connectAndRecover() }
            }
        }
    }
    private func completeOperation() {
        busy = false
        if recoveryNeeded {
            recoveryNeeded = false
            Task { @MainActor [weak self] in try? await self?.connectAndRecover() }
        }
    }
    func connectAndRecover() async throws {
        guard !busy else { throw NovaSandboxPaymentError.unavailable }
        busy = true; defer { completeOperation() }
        try await preflight()
        try await refreshWallet()
        startUpdates()
        recoveryNeeded = false
        try await recoverUnfinished()
        try await refreshWallet()
        // Updates arriving during recovery are coalesced into another pass.
        // A failed delivery remains unfinished for the next explicit refresh.
    }
    func purchase(_ productId: String) async throws -> String {
        guard !busy, Self.products.contains(productId),
              ProcessInfo.processInfo.environment["NOVA_SANDBOX_ALLOW_PURCHASE"] == "1" else {
            throw NovaSandboxPaymentError.disabled
        }
        busy = true; defer { completeOperation() }
        try await preflight()
        try await refreshWallet()
        guard let account = wallet?.appAccountToken, wallet?.underReview == false,
              let product = try await Product.products(for: [productId]).first,
              product.id == productId, product.type == .consumable else { throw NovaSandboxPaymentError.unavailable }
        switch try await product.purchase(options: [.appAccountToken(account)]) {
        case .success(let result):
            guard case .verified(let t) = result, t.productID == productId else { throw NovaSandboxPaymentError.accountMismatch }
            try await deliver(result)
            return "Sandbox delivery acknowledged"
        case .userCancelled: return "Cancelled — no coins granted"
        case .pending: return "Pending — no coins granted"
        @unknown default: throw NovaSandboxPaymentError.unavailable
        }
    }
}

// Separate native development screen; the ordinary Nova Streak game is not
// loaded in this mode. No credential or raw receipt crosses the web bridge.
@available(iOS 16.0, *)
@MainActor
final class NovaSandboxPaymentViewController: UIViewController {
    private var coordinator: NovaSandboxCoordinator?
    private let credential = UITextField()
    private let status = UILabel()
    private let balance = UILabel()
    private var controls: [UIButton] = []
    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        let title = UILabel()
        title.text = "Nova Streak • Sandbox test"
        title.font = .preferredFont(forTextStyle: .title2)
        title.numberOfLines = 0
        credential.placeholder = "Local sandbox recovery credential"
        credential.isSecureTextEntry = true
        credential.autocorrectionType = .no
        credential.autocapitalizationType = .none
        credential.borderStyle = .roundedRect
        balance.text = "Wallet not connected"
        status.text = "Simulator only. No live payments."
        status.numberOfLines = 0
        let connect = makeButton("Connect / recover", action: #selector(connect))
        let small = makeButton("Test 500 coins", action: #selector(buySmall))
        let large = makeButton("Test 2,500 coins", action: #selector(buyLarge))
        controls = [connect, small, large]
        let stack = UIStackView(arrangedSubviews: [title,credential,balance,connect,small,large,status])
        stack.axis = .vertical
        stack.spacing = 16
        stack.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(stack)
        NSLayoutConstraint.activate([
            stack.leadingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.leadingAnchor, constant: 24),
            stack.trailingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.trailingAnchor, constant: -24),
            stack.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: 24)
        ])
        updateButtons()
    }
    private func makeButton(_ title: String, action: Selector) -> UIButton {
        let button = UIButton(type: .system)
        button.setTitle(title, for: .normal)
        button.addTarget(self, action: action, for: .touchUpInside)
        button.heightAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true
        return button
    }
    private func updateButtons() {
        controls.first?.isEnabled = true
        let allowed = coordinator?.wallet?.underReview == false &&
            ProcessInfo.processInfo.environment["NOVA_SANDBOX_ALLOW_PURCHASE"] == "1"
        for button in controls.dropFirst() { button.isEnabled = allowed }
    }
    private func showWallet() {
        if let wallet = coordinator?.wallet {
            balance.text = "Sandbox coins: \(wallet.paidCoins)" + (wallet.underReview ? " (under review)" : "")
        }
    }
    @objc private func connect() {
        let input = credential.text ?? ""
        credential.text = nil
        credential.resignFirstResponder()
        run {
            if !input.isEmpty {
                let next = try NovaSandboxCoordinator(credential: input)
                self.coordinator = next
                next.onChange = { [weak self] in self?.showWallet() }
            }
            guard let coordinator = self.coordinator else { throw NovaSandboxPaymentError.invalidCredential }
            try await coordinator.connectAndRecover()
            return "Wallet refreshed"
        }
    }
    @objc private func buySmall() { buy("com.farhaaz.novastreak.sandbox.coins500") }
    @objc private func buyLarge() { buy("com.farhaaz.novastreak.sandbox.coins2500") }
    private func buy(_ id: String) {
        run {
            guard let coordinator = self.coordinator else { throw NovaSandboxPaymentError.unavailable }
            return try await coordinator.purchase(id)
        }
    }
    private func run(_ operation: @escaping @MainActor () async throws -> String) {
        for button in controls { button.isEnabled = false }
        Task { @MainActor in
            defer { self.showWallet(); self.updateButtons() }
            do { self.status.text = try await operation() }
            catch { self.status.text = "Sandbox unavailable or awaiting recovery. No local reward." }
        }
    }
}
#endif

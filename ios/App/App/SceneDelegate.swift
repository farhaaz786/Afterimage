import UIKit
import Capacitor
import StoreKit

#if !DEBUG
#error("Founder-only AdMob demo branch must not be distributed.")
#endif

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        #if DEBUG && targetEnvironment(simulator) && NOVA_SANDBOX_PAYMENT_TEST
        if #available(iOS 16.0, *),
           ProcessInfo.processInfo.environment["NOVA_SANDBOX_STOREKIT"] == "1",
           ProcessInfo.processInfo.environment["NOVA_LOCAL_STOREKIT"] != "1" {
            window?.rootViewController = NovaSandboxPaymentViewController()
        } else {
            window?.rootViewController = NovaTestViewController()
        }
        #else
        window?.rootViewController = NovaTestViewController()
        #endif
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    // Notification Centre / Control Centre can deactivate a scene without
    // hiding the WKWebView document. Forward the actual UIKit lifecycle.
    func sceneWillResignActive(_ scene: UIScene) {
        (window?.rootViewController as? NovaTestViewController)?.bridge?.triggerWindowJSEvent(eventName: "novaSceneInactive")
    }

    func sceneDidEnterBackground(_ scene: UIScene) {
        (window?.rootViewController as? NovaTestViewController)?.bridge?.triggerWindowJSEvent(eventName: "novaSceneInactive")
    }

    func sceneDidBecomeActive(_ scene: UIScene) {
        (window?.rootViewController as? NovaTestViewController)?.bridge?.triggerWindowJSEvent(eventName: "novaSceneActive")
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

// Only the founder's Debug build may register the local StoreKit test bridge.

class NovaTestViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        if #available(iOS 16.0, *) {
            bridge?.registerPluginInstance(NovaLocalStorePlugin())
        }
    }
}

@available(iOS 16.0, *)
@objc(NovaLocalStorePlugin)
final class NovaLocalStorePlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "NovaLocalStorePlugin"
    let jsName = "NovaLocalStore"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "refresh", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "buy", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restore", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "finish", returnType: CAPPluginReturnPromise)
    ]
    private let allowed: Set<String> = [
        "com.farhaaz.novastreak.localtest.noads",
        "com.farhaaz.novastreak.localtest.coins500",
        "com.farhaaz.novastreak.localtest.coins2500",
        "com.farhaaz.novastreak.localtest.premium"
    ]
    private var busy = false
    private var enabled: Bool {
        ProcessInfo.processInfo.environment["NOVA_LOCAL_STOREKIT"] == "1"
    }
    private var transactionUpdates: Task<Void, Never>?

    override func load() {
        super.load()
        guard enabled else { return }
        // A notification is only a refresh hint, never a grant or finish request.
        transactionUpdates = Task { @MainActor [weak self] in
            for await result in StoreKit.Transaction.updates {
                guard !Task.isCancelled, let self = self else { return }
                guard case .verified(let transaction) = result,
                      transaction.environment == .xcode,
                      self.allowed.contains(transaction.productID) else { continue }
                // Also refresh after a refund/revocation, even though valid() excludes it.
                self.notifyListeners("localStoreChanged", data: [:], retainUntilConsumed: true)
            }
        }
    }

    deinit { transactionUpdates?.cancel() }

    private func valid(_ transaction: StoreKit.Transaction) -> Bool {
        transaction.environment == .xcode && allowed.contains(transaction.productID) && transaction.revocationDate == nil
    }
    private func item(_ transaction: StoreKit.Transaction) -> [String: Any] {
        ["id": String(transaction.id), "productId": transaction.productID]
    }
    @MainActor private func snapshot() async throws -> [String: Any] {
        let products = try await Product.products(for: allowed)
        var entitlements: [String] = []
        for await result in StoreKit.Transaction.currentEntitlements {
            if case .verified(let t) = result, valid(t) { entitlements.append(t.productID) }
        }
        var unfinished: [[String: Any]] = []
        for await result in StoreKit.Transaction.unfinished {
            if case .verified(let t) = result, valid(t) { unfinished.append(item(t)) }
        }
        return [
            "products": products.map { ["id": $0.id, "name": $0.displayName, "price": $0.displayPrice] },
            "entitlements": entitlements,
            "unfinished": unfinished
        ]
    }
    @objc func refresh(_ call: CAPPluginCall) {
        Task { @MainActor in
            guard enabled, !busy else { call.reject("Local StoreKit configuration not enabled or busy."); return }
            busy = true; defer { busy = false }
            do { call.resolve(try await snapshot()) }
            catch { call.reject("Could not load local test store.") }
        }
    }
    @objc func buy(_ call: CAPPluginCall) {
        Task { @MainActor in
            guard enabled, !busy, let id = call.getString("productId"), allowed.contains(id) else {
                call.reject("Local StoreKit purchase unavailable."); return
            }
            busy = true; defer { busy = false }
            do {
                guard let product = try await Product.products(for: [id]).first else { call.reject("Test product unavailable."); return }
                switch try await product.purchase() {
                case .success(let result):
                    guard case .verified(let transaction) = result, valid(transaction), transaction.productID == id else {
                        call.reject("Not a verified local Xcode transaction."); return
                    }
                    call.resolve(["status": "verified", "transaction": item(transaction)])
                case .userCancelled: call.resolve(["status": "cancelled"])
                case .pending: call.resolve(["status": "pending"])
                @unknown default: call.reject("Unknown purchase result.")
                }
            } catch { call.reject("Local test purchase failed.") }
        }
    }
    @objc func finish(_ call: CAPPluginCall) {
        Task { @MainActor in
            guard enabled, !busy, let id = call.getString("id") else { call.reject("Unable to finish transaction."); return }
            busy = true; defer { busy = false }
            for await result in StoreKit.Transaction.unfinished {
                if case .verified(let t) = result, valid(t), String(t.id) == id {
                    await t.finish(); call.resolve(); return
                }
            }
            call.reject("Verified unfinished transaction not found.")
        }
    }
    @objc func restore(_ call: CAPPluginCall) {
        Task { @MainActor in
            guard enabled, !busy else { call.reject("Local StoreKit restore unavailable."); return }
            busy = true; defer { busy = false }
            do {
                try await AppStore.sync()
                call.resolve(try await snapshot())
            } catch { call.reject("Local test restore failed.") }
        }
    }
}

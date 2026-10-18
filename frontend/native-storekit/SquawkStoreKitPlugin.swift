import Foundation
import StoreKit
import WebKit
import Capacitor

@objc(SquawkStoreKitPlugin)
public class SquawkStoreKitPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SquawkStoreKitPlugin"
    public let jsName = "SquawkStoreKit"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "products", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restore", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "recover", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "manage", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "refund", returnType: CAPPluginReturnPromise)
    ]
    private let ids: Set<String> = [
        "com.jp3aviation.squawkking.credits3", "com.jp3aviation.squawkking.credits10",
        "com.jp3aviation.squawkking.starter.monthly", "com.jp3aviation.squawkking.pro.monthly"
    ]
    private var observer: Task<Void, Never>?
    private var purchasing = false

    override public func load() {
        observer = Task { @MainActor [weak self] in
            for await result in StoreKit.Transaction.updates {
                guard let self else { return }
                // A failed delivery stays unfinished for recovery after sign-in/network recovery.
                _ = try? await self.deliver(result)
            }
        }
    }
    deinit { observer?.cancel() }

    @MainActor private func trustedWebView() throws -> WKWebView {
        guard let web = bridge?.webView,
              let url = web.url, url.scheme == "https",
              url.host == "web-production-5a733.up.railway.app", url.port == nil || url.port == 443 else {
            throw failure("Purchases are available only on the trusted Squawk King site.")
        }
        return web
    }
    private func failure(_ message: String) -> NSError {
        NSError(domain: "SquawkStoreKit", code: 1, userInfo: [NSLocalizedDescriptionKey: message])
    }

    /// Fetch through WKWebView so the app's HttpOnly session cookie stays in its cookie jar.
    @MainActor private func api(_ path: String, _ body: [String: Any], method: String = "POST") async throws -> [String: Any] {
        let web = try trustedWebView()
        let result = try await web.callAsyncJavaScript("""
            const response = await fetch(path, { method, credentials: 'same-origin',
                headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Purchase could not be activated.');
            return data;
            """, arguments: ["path": path, "body": body, "method": method], in: nil, contentWorld: .page)
        guard let object = result as? [String: Any] else { throw failure("Invalid billing response.") }
        return object
    }

    @MainActor private func deliver(_ result: VerificationResult<StoreKit.Transaction>) async throws -> [String: Any] {
        guard case .verified(let transaction) = result, ids.contains(transaction.productID) else {
            throw failure("Apple could not verify this purchase.")
        }
        let delivery = try await api("/api/billing/apple/verify", ["signedTransaction": result.jwsRepresentation])
        guard delivery["delivered"] as? Bool == true,
              delivery["transactionId"] as? String == String(transaction.id) else {
            throw failure("Purchase has not been delivered. Sign in to the original account and restore purchases.")
        }
        // The server has committed the balance before the transaction is finished.
        await transaction.finish()
        _ = try? await trustedWebView().evaluateJavaScript("window.dispatchEvent(new Event('apple-billing-updated'))")
        return delivery
    }

    @objc func products(_ call: CAPPluginCall) {
        Task { @MainActor in
            do {
                _ = try trustedWebView()
                let products = try await Product.products(for: ids)
                call.resolve(["products": products.map { ["id": $0.id, "displayName": $0.displayName, "displayPrice": $0.displayPrice] }])
            } catch { call.reject(error.localizedDescription) }
        }
    }

    @objc func purchase(_ call: CAPPluginCall) {
        Task { @MainActor in
            guard !purchasing else { call.reject("A purchase is already in progress."); return }
            guard let id = call.getString("productId"), ids.contains(id) else { call.reject("Unknown product."); return }
            purchasing = true
            defer { purchasing = false }
            do {
                _ = try trustedWebView()
                guard let product = try await Product.products(for: [id]).first else { throw failure("Product is unavailable in your App Store.") }
                let prepared = try await api("/api/billing/apple/prepare", ["productId": id])
                guard let rawToken = prepared["appAccountToken"] as? String, let token = UUID(uuidString: rawToken) else { throw failure("Account binding unavailable.") }
                let result = try await product.purchase(options: [.appAccountToken(token)])
                switch result {
                case .success(let verified):
                    let delivered = try await deliver(verified)
                    call.resolve(["status": "purchased", "duplicateStarter": delivered["duplicateStarter"] as? Bool ?? false])
                case .userCancelled:
                    _ = try? await api("/api/billing/apple/prepare", ["productId": id], method: "DELETE")
                    call.resolve(["status": "cancelled"])
                case .pending: call.resolve(["status": "pending"])
                @unknown default: call.reject("Purchase state is unknown. Restore Purchases before trying again.")
                }
            } catch { call.reject(error.localizedDescription) }
        }
    }

    @MainActor private func recoverTransactions() async throws -> Int {
        _ = try trustedWebView()
        var count = 0
        var seen = Set<UInt64>()
        var firstError: Error?
        for await result in StoreKit.Transaction.unfinished {
            guard case .verified(let t) = result, ids.contains(t.productID) else { continue }
            seen.insert(t.id)
            do { _ = try await deliver(result); count += 1 } catch { if firstError == nil { firstError = error } }
        }
        for await result in StoreKit.Transaction.currentEntitlements {
            guard case .verified(let t) = result, ids.contains(t.productID), !seen.contains(t.id) else { continue }
            do { _ = try await deliver(result); count += 1 } catch { if firstError == nil { firstError = error } }
        }
        if let firstError { throw firstError }
        return count
    }
    @objc func recover(_ call: CAPPluginCall) {
        Task { @MainActor in
            do { call.resolve(["restored": try await recoverTransactions()]) }
            catch { call.reject(error.localizedDescription) }
        }
    }
    @objc func restore(_ call: CAPPluginCall) {
        Task { @MainActor in
            do {
                _ = try trustedWebView()
                try await AppStore.sync() // Only this explicit user action can prompt for Apple credentials.
                call.resolve(["restored": try await recoverTransactions()])
            } catch { call.reject(error.localizedDescription) }
        }
    }
    @objc func manage(_ call: CAPPluginCall) {
        Task { @MainActor in
            do {
                let web = try trustedWebView()
                guard let scene = web.window?.windowScene else { throw failure("No active app window.") }
                try await AppStore.showManageSubscriptions(in: scene)
                _ = try? await recoverTransactions()
                call.resolve()
            } catch { call.reject(error.localizedDescription) }
        }
    }
    @objc func refund(_ call: CAPPluginCall) {
        Task { @MainActor in
            do {
                let web = try trustedWebView()
                guard let scene = web.window?.windowScene, let raw = call.getString("transactionId"), let id = UInt64(raw) else { throw failure("Transaction and active window required.") }
                _ = try await StoreKit.Transaction.beginRefundRequest(for: id, in: scene)
                call.resolve()
            } catch { call.reject(error.localizedDescription) }
        }
    }
}

import Capacitor
import WebKit

@objc(SquawkBridgeViewController)
class SquawkBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(SquawkStoreKitPlugin())
        let script = """
        if (window === window.top && location.origin === 'https://web-production-5a733.up.railway.app') {
          const invoke = (method, args = {}) => window.Capacitor.nativePromise('SquawkStoreKit', method, args);
          Object.defineProperty(window, 'SquawkStoreKit', { writable: false, configurable: false, value: Object.freeze({
            products: () => invoke('products'), purchase: args => invoke('purchase', args),
            restore: () => invoke('restore'), recover: () => invoke('recover'),
            manage: () => invoke('manage'), refund: args => invoke('refund', args)
          }) });
        }
        """
        webView?.configuration.userContentController.addUserScript(WKUserScript(source: script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }
}

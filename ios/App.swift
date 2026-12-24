// Generate Clouds as an iOS app: a full-screen web view on the page files copied into the app (web/).
// The page is not changed for the app. This file only supplies what a web view does not do by itself:
// saving files (share sheet), the location, the motion sensors, and links that leave the page.
// Built by ios/build.sh; no Xcode project.
import UIKit
import WebKit
import CoreLocation

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication, configurationForConnecting session: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let configuration = UISceneConfiguration(name: nil, sessionRole: session.role)
        configuration.delegateClass = SceneDelegate.self
        return configuration
    }
}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: windowScene)
        window.rootViewController = WebController()
        window.makeKeyAndVisible()
        self.window = window
    }
}

final class WebController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate, WKScriptMessageHandler, CLLocationManagerDelegate {
    private var web: WKWebView!
    private let location = CLLocationManager()
    private var waiting: [Int] = []                          // location requests from the page, by number
    private var saving: [ObjectIdentifier: URL] = [:]        // downloads in progress

    // A web view would ask for the location a second time on the page's behalf, so the app answers the page itself.
    private static let locationShim = """
    (function () {
      window.gcApp = true;    // the page words its "saved" message for the app
      var waiting = {}, next = 1;
      window.__gcLocation = function (id, ok, lat, lon, acc) {
        var w = waiting[id]; if (!w) return; delete waiting[id];
        if (ok) w.ok({ coords: { latitude: lat, longitude: lon, accuracy: acc }, timestamp: Date.now() });
        else if (w.fail) w.fail({ code: 1, message: 'The location was not shared.' });
      };
      navigator.geolocation.getCurrentPosition = function (ok, fail) {
        var id = next++; waiting[id] = { ok: ok, fail: fail };
        window.webkit.messageHandlers.gcLocation.postMessage(id);
      };
    })();
    """

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    override func loadView() {
        let configuration = WKWebViewConfiguration()
        configuration.allowsInlineMediaPlayback = true
        configuration.mediaTypesRequiringUserActionForPlayback = []
        configuration.userContentController.add(self, name: "gcLocation")
        configuration.userContentController.addUserScript(
            WKUserScript(source: Self.locationShim, injectionTime: .atDocumentStart, forMainFrameOnly: true))

        web = WKWebView(frame: UIScreen.main.bounds, configuration: configuration)
        // The app names itself when the page fetches weather and map tiles: map servers refuse a nameless
        // request from a page opened from a file, and their rules ask apps to say who they are.
        let version = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "0"
        web.customUserAgent = "GenerateClouds/\(version) (iOS app)"
        web.navigationDelegate = self
        web.uiDelegate = self
        web.isOpaque = false
        web.backgroundColor = UIColor(red: 0.36, green: 0.56, blue: 0.80, alpha: 1)    // sky blue while the page starts
        web.scrollView.backgroundColor = .clear
        web.scrollView.bounces = false
        web.scrollView.contentInsetAdjustmentBehavior = .never    // full screen; the page keeps clear of the notch itself
        view = web
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        location.delegate = self
        location.desiredAccuracy = kCLLocationAccuracyNearestTenMeters
        openPage()
#if SMOKE
        Smoke.start(self, web)
#endif
    }

    private func openPage(_ address: URL? = nil) {
        guard let folder = Bundle.main.url(forResource: "web", withExtension: nil) else { return }
        web.loadFileURL(address ?? folder.appendingPathComponent("index.html"), allowingReadAccessTo: folder)
    }

    // iOS may end the page's process to free memory: start it again rather than leave a blank screen.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        openPage(webView.url)
    }

    // MARK: links and saved files

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
#if SMOKE
        Smoke.say("navigate \(action.request.url?.absoluteString.prefix(60) ?? "nil") download=\(action.shouldPerformDownload)")
#endif
        if action.shouldPerformDownload { return .download }    // the page's "save picture" and "save video"
        if let url = action.request.url, ["http", "https", "mailto"].contains(url.scheme ?? "") {
            if action.targetFrame == nil || action.targetFrame?.isMainFrame == true {
                await UIApplication.shared.open(url)            // credits and data links open in Safari
                return .cancel
            }
        }
        return .allow
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String) async -> URL? {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let file = folder.appendingPathComponent(suggestedFilename)
        saving[ObjectIdentifier(download)] = file
#if SMOKE
        Smoke.say("download starts \(suggestedFilename)")
#endif
        return file
    }

    func downloadDidFinish(_ download: WKDownload) {
        guard let file = saving.removeValue(forKey: ObjectIdentifier(download)) else { return }
#if SMOKE
        Smoke.say("download finished, already showing \(String(describing: presentedViewController))")
#endif
        let share = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        share.popoverPresentationController?.sourceView = view    // iPad needs a place to point at
        share.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
        present(share, animated: true)
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
#if SMOKE
        Smoke.say("download failed \(error)")
#endif
        saving.removeValue(forKey: ObjectIdentifier(download))
    }

    // MARK: motion sensors (the night sky page)

    // The person has already tapped "Point my phone" in the page: no second question.
    // This one has no async form: written that way it compiles but is never called.
    func webView(_ webView: WKWebView, requestDeviceOrientationAndMotionPermissionFor origin: WKSecurityOrigin,
                 initiatedByFrame frame: WKFrameInfo,
                 decisionHandler: @escaping @MainActor @Sendable (WKPermissionDecision) -> Void) {
#if SMOKE
        Smoke.say("motion delegate called")
#endif
        if location.authorizationStatus == .notDetermined { location.requestWhenInUseAuthorization() }    // the compass needs it
        decisionHandler(.grant)
    }

    // MARK: location

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "gcLocation", let id = message.body as? Int else { return }
        waiting.append(id)
        switch location.authorizationStatus {
        case .notDetermined: location.requestWhenInUseAuthorization()    // answered in locationManagerDidChangeAuthorization
        case .denied, .restricted: answer(nil)
        default: location.requestLocation()
        }
    }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        if waiting.isEmpty { return }
        switch manager.authorizationStatus {
        case .notDetermined: return
        case .denied, .restricted: answer(nil)
        default: manager.requestLocation()
        }
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        answer(locations.last)
    }

    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
#if SMOKE
        Smoke.say("location error \(error.localizedDescription) cached=\(String(describing: manager.location?.coordinate.latitude))")
#endif
        answer(nil)
    }

    private func answer(_ found: CLLocation?) {
        for id in waiting {
            let call: String
            if let place = found {
                call = "window.__gcLocation(\(id), true, \(place.coordinate.latitude), \(place.coordinate.longitude), \(place.horizontalAccuracy))"
            } else {
                call = "window.__gcLocation(\(id), false)"
            }
            web.evaluateJavaScript(call, completionHandler: nil)
        }
        waiting = []
    }
}

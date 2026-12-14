import UIKit
import WebKit

@main
final class App: UIResponder, UIApplicationDelegate {
    var window: UIWindow?

    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let main = UIWindow(frame: UIScreen.main.bounds)
        main.rootViewController = GameController()
        main.makeKeyAndVisible()
        window = main
        return true
    }
}

final class GameController: UIViewController, WKNavigationDelegate, WKUIDelegate {
    private let entry = URL(string: "https://boardforge.duckdns.org/mobile.html")!
    private var game: WKWebView!
    private let retry = UIButton(type: .system)
    private let spinner = UIActivityIndicatorView(style: .large)
    private var deadline: DispatchWorkItem?

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.067, green: 0.067, blue: 0.106, alpha: 1)
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.limitsNavigationsToAppBoundDomains = true
        config.applicationNameForUserAgent = "BoardForgeApp/1 iPhone"
        // The HTML shell supplies only the first-party HTTPS origin. The executable
        // client is a signed resource. Never install it into a frame or another page.
        let file = Bundle.main.url(forResource: "player", withExtension: "js")!
        let script = try! String(contentsOf: file, encoding: .utf8)
        let source = "if(location.href === '\(entry.absoluteString)'){\n" + script + "\n}"
        config.userContentController.addUserScript(WKUserScript(
            source: source, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        game = WKWebView(frame: .zero, configuration: config)
        game.isOpaque = false
        game.scrollView.contentInsetAdjustmentBehavior = .never
        game.scrollView.bounces = false
        game.navigationDelegate = self
        game.uiDelegate = self
        game.allowsLinkPreview = false

        retry.configuration = .filled()
        retry.configuration?.title = NSLocalizedString("Connection unavailable · Try again", comment: "Offline retry button")
        retry.configuration?.baseBackgroundColor = .systemPurple
        retry.addTarget(self, action: #selector(start), for: .touchUpInside)
        for item in [game!, retry, spinner] as [UIView] {
            item.translatesAutoresizingMaskIntoConstraints = false
            view.addSubview(item)
        }
        let safe = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            game.topAnchor.constraint(equalTo: safe.topAnchor),
            game.bottomAnchor.constraint(equalTo: view.keyboardLayoutGuide.topAnchor),
            game.leadingAnchor.constraint(equalTo: safe.leadingAnchor),
            game.trailingAnchor.constraint(equalTo: safe.trailingAnchor),
            spinner.centerXAnchor.constraint(equalTo: safe.centerXAnchor),
            spinner.centerYAnchor.constraint(equalTo: safe.centerYAnchor),
            retry.centerXAnchor.constraint(equalTo: safe.centerXAnchor),
            retry.centerYAnchor.constraint(equalTo: safe.centerYAnchor),
            retry.heightAnchor.constraint(greaterThanOrEqualToConstant: 48),
            retry.widthAnchor.constraint(lessThanOrEqualTo: safe.widthAnchor, constant: -24)
        ])
        start()
    }

    @objc private func start() {
        deadline?.cancel()
        retry.isHidden = true
        game.isHidden = true
        spinner.startAnimating()
        game.load(URLRequest(url: entry, cachePolicy: .reloadRevalidatingCacheData, timeoutInterval: 18))
        let work = DispatchWorkItem { [weak self] in self?.finished(false) }
        deadline = work
        DispatchQueue.main.asyncAfter(deadline: .now() + 26, execute: work)
    }

    private func finished(_ ok: Bool) {
        deadline?.cancel()
        spinner.stopAnimating()
        game.isHidden = !ok
        retry.isHidden = ok
        #if targetEnvironment(simulator)
        if ok { verifyHome(20) }
        #endif
    }

    #if targetEnvironment(simulator)
    private func verifyHome(_ remaining: Int) {
        game.evaluateJavaScript("document.querySelectorAll('.community .welcome button').length >= 2") {
            [weak self] result, _ in
            if result as? Bool == true {
                let marker = FileManager.default.temporaryDirectory.appendingPathComponent("boardforge-home-ready")
                try? Data().write(to: marker)
            } else if remaining > 0 {
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { [weak self] in
                    self?.verifyHome(remaining - 1)
                }
            }
        }
    }
    #endif

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        webView.evaluateJavaScript("document.getElementById('root')?.dataset.loaded === '1'") {
            [weak self] result, _ in self?.finished(result as? Bool == true)
        }
    }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!,
                 withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled { finished(false) }
    }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled { finished(false) }
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { finished(false) }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url, let frame = action.targetFrame else {
            decisionHandler(.cancel)
            return
        }
        if !frame.isMainFrame {
            decisionHandler(url.scheme == "https" || url.absoluteString == "about:blank" ? .allow : .cancel)
            return
        }
        if url == entry { decisionHandler(.allow); return }
        decisionHandler(.cancel)
        guard action.sourceFrame.isMainFrame, webView.url == entry else { return }
        if action.navigationType == .linkActivated,
           ["conditions.html", "confidentialite.html"].contains(where: {
               url == entry.deletingLastPathComponent().appendingPathComponent($0)
           }) {
            UIApplication.shared.open(url)
            return
        }
        guard
              url.scheme == "boardforge-action", url.host == "share",
              url.path.range(of: "^/[a-zA-Z0-9_-]{4,64}$", options: .regularExpression) != nil,
              let link = URL(string: "https://boardforge.duckdns.org/?room=" + url.lastPathComponent),
              presentedViewController == nil else { return }
        let sheet = UIActivityViewController(activityItems: ["BoardForge", link], applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = view
        sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: 64, width: 1, height: 1)
        present(sheet, animated: true)
    }

    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin,
                 initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType,
                 decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        let trusted = frame.isMainFrame && origin.protocol == "https" && origin.host == entry.host
        decisionHandler(trusted && type == .microphone ? .prompt : .deny)
    }
}

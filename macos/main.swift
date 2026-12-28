import AppKit

final class Dashboard: NSObject, NSApplicationDelegate {
    private let server = Process()
    private let item = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
    private let base = URL(string: "http://127.0.0.1:47831/")!
    private var quitting = false

    func applicationDidFinishLaunching(_ notification: Notification) {
        item.button?.image = NSApp.applicationIconImage.copy() as? NSImage
        item.button?.image?.size = NSSize(width: 18, height: 18)
        item.button?.toolTip = "RE:VIEW"
        let menu = NSMenu()
        menu.addItem(withTitle: "打开 RE:VIEW", action: #selector(showDashboard), keyEquivalent: "").target = self
        menu.addItem(.separator())
        menu.addItem(withTitle: "退出看板（ActivityWatch 继续运行）", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        item.menu = menu

        let files = FileManager.default
        guard let node = ["/opt/homebrew/bin/node", "/usr/local/bin/node"].first(where: files.isExecutableFile) else {
            return fail("请先安装 Node.js 22.14 或更新版本。")
        }
        guard let watch = NSWorkspace.shared.urlForApplication(withBundleIdentifier: "net.activitywatch.ActivityWatch") else {
            return fail("请先安装 ActivityWatch。")
        }
        let config = NSWorkspace.OpenConfiguration()
        config.activates = false
        NSWorkspace.shared.openApplication(at: watch, configuration: config) { _, error in
            if let error = error { self.fail(error.localizedDescription) }
        }

        do {
            let home = try files.url(for: .applicationSupportDirectory, in: .userDomainMask,
                                     appropriateFor: nil, create: true).appendingPathComponent("RE-VIEW")
            try files.createDirectory(at: home, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
            let log = home.appendingPathComponent("server.log")
            if !files.fileExists(atPath: log.path) { files.createFile(atPath: log.path, contents: nil) }
            let output = try FileHandle(forWritingTo: log)
            try output.seekToEnd()
            server.standardInput = Pipe()
            server.standardOutput = output
            server.standardError = output
            server.executableURL = URL(fileURLWithPath: node)
            server.currentDirectoryURL = home
            server.arguments = [Bundle.main.resourceURL!.appendingPathComponent("server.js").path]
            server.environment = ["HOME": NSHomeDirectory(), "RE_VIEW_HOME": home.path, "RE_VIEW_APP": "1", "PATH": "/usr/bin:/bin"]
            server.terminationHandler = { _ in
                DispatchQueue.main.async {
                    self.fail("看板服务已停止。请检查 Node.js 版本、端口 47831 和日志。\n" + log.path)
                }
            }
            try server.run()
            waitForServer(40)
        } catch { fail(error.localizedDescription) }
    }

    private func waitForServer(_ attempts: Int) {
        var request = URLRequest(url: base.appendingPathComponent("api/state"), timeoutInterval: 1)
        request.setValue("1", forHTTPHeaderField: "X-RE-View")
        URLSession.shared.dataTask(with: request) { _, response, _ in
            DispatchQueue.main.async {
                guard self.server.isRunning else { return }
                if (response as? HTTPURLResponse)?.statusCode == 200 {
                    self.waitForWatcher(20)
                } else if attempts > 0 {
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) { self.waitForServer(attempts - 1) }
                } else { self.fail("无法连接到本机看板。") }
            }
        }.resume()
    }

    // A cold ActivityWatch launch can take longer than the Node server.
    private func waitForWatcher(_ attempts: Int) {
        let url = URL(string: "http://127.0.0.1:5600/api/0/buckets/")!
        URLSession.shared.dataTask(with: URLRequest(url: url, timeoutInterval: 1)) { data, _, _ in
            let ready = data.flatMap { String(data: $0, encoding: .utf8) }?.contains("currentwindow") == true
            DispatchQueue.main.async {
                if ready || attempts == 0 { self.showDashboard() }
                else { DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { self.waitForWatcher(attempts - 1) } }
            }
        }.resume()
    }

    @objc private func showDashboard() {
        NSWorkspace.shared.open(URL(string: "?mode=live", relativeTo: base)!.absoluteURL)
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        showDashboard()
        return true
    }

    private func fail(_ message: String) {
        guard !quitting else { return }
        quitting = true
        let alert = NSAlert()
        alert.messageText = "RE:VIEW"
        alert.informativeText = message
        alert.runModal()
        NSApp.terminate(nil)
    }

    func applicationWillTerminate(_ notification: Notification) {
        quitting = true
        if server.isRunning { server.terminate() }
    }
}

let app = NSApplication.shared
let dashboard = Dashboard()
app.delegate = dashboard
app.run()

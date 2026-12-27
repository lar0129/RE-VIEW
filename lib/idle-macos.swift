import AppKit
import CoreGraphics
import ScreenCaptureKit

final class Presence {
    var saver = false
    var locked = false
    var previous = [UInt8]()
    var sampling = false
    var moved = false

    @available(macOS 14.0, *)
    func sample() async {
        defer { sampling = false }
        guard let content = try? await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: true) else { return }
        var pixels = [UInt8]()
        for display in content.displays {
            let filter = SCContentFilter(display: display, excludingWindows: [])
            let config = SCStreamConfiguration()
            config.width = 64
            config.height = 36
            config.showsCursor = false
            guard let image = try? await SCScreenshotManager.captureImage(contentFilter: filter, configuration: config),
                  let context = CGContext(data: nil, width: 64, height: 36, bitsPerComponent: 8, bytesPerRow: 64, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: 0),
                  let buffer = context.data else { continue }
            context.draw(image, in: CGRect(x: 0, y: 0, width: 64, height: 36))
            pixels.append(contentsOf: UnsafeBufferPointer(start: buffer.assumingMemoryBound(to: UInt8.self), count: 2304))
        }
        if pixels.count == previous.count {
            moved = zip(pixels, previous).filter { abs(Int($0.0) - Int($0.1)) >= 12 }.count >= 12
        }
        previous = pixels
    }

    func tick() {
        let types: [CGEventType] = [.mouseMoved, .keyDown, .leftMouseDown, .rightMouseDown, .scrollWheel, .leftMouseDragged]
        let seconds = types.map { CGEventSource.secondsSinceLastEventType(.combinedSessionState, eventType: $0) }.min() ?? 0
        let idle = Int(min(4294967, max(0,seconds)) * 1000)
        let session = CGSessionCopyCurrentDictionary() as? [String:Any]
        let blocked = saver || locked || session?["CGSSessionScreenIsLocked"] as? Bool == true ||
            NSWorkspace.shared.runningApplications.contains { $0.bundleIdentifier == "com.apple.ScreenSaver.Engine" }
        if blocked || idle < 3000 { previous.removeAll(); moved = false }
        else if #available(macOS 14.0, *), CGPreflightScreenCaptureAccess(), !sampling {
            sampling = true
            Task { @MainActor in await self.sample() }
        }
        print("\(idle),\(blocked ? 1 : 0),\(moved ? 1 : 0)")
        fflush(stdout)
        moved = false
    }
}

DispatchQueue.global().async {
    _ = readLine()
    exit(0)
}
let monitor = Presence()
let center = DistributedNotificationCenter.default()
for event in ["screensaver.didstart", "screensaver.didstop", "screenIsLocked", "screenIsUnlocked"] {
    center.addObserver(forName: Notification.Name("com.apple." + event), object: nil, queue: .main) { _ in
        if event.contains("screensaver") { monitor.saver = event.hasSuffix("didstart") }
        else { monitor.locked = event.hasSuffix("IsLocked") }
        monitor.tick()
    }
}
monitor.tick()
Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { _ in monitor.tick() }
RunLoop.main.run()

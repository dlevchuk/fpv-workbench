import SwiftUI
import Capacitor

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        QuadlogBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

import UIKit
import UniformTypeIdentifiers

final class QuadlogBridgeViewController: CAPBridgeViewController {
    private enum BackPhase: String { case tracking, cancelled, finished }

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        QuadlogCanvas.apply(
            light: UserDefaults.standard.bool(forKey: QuadlogCanvas.lightKey),
            to: self
        )
        bridge?.registerPluginInstance(WorkbenchAppearance())
        bridge?.registerPluginInstance(WorkbenchZip())
        let back = UIScreenEdgePanGestureRecognizer(target: self, action: #selector(handleBackSwipe(_:)))
        back.edges = .left
        view.addGestureRecognizer(back)
    }

    @objc private func handleBackSwipe(_ pan: UIScreenEdgePanGestureRecognizer) {
        let width = max(view.bounds.width, 1)
        let translation = pan.translation(in: view)
        let fraction = Double(min(max(translation.x / width, 0), 1))
        let phase: BackPhase
        switch pan.state {
        case .began, .changed:
            phase = .tracking
        case .ended:
            let velocity = pan.velocity(in: view)
            let horizontal = translation.x > abs(translation.y)
            let enoughDistance = fraction >= 0.32
            let fast = translation.x >= 30 && velocity.x >= 480 && velocity.x > abs(velocity.y)
            phase = horizontal && (enoughDistance || fast) ? .finished : .cancelled
        case .cancelled, .failed:
            phase = .cancelled
        default:
            return
        }
        let js = "window.dispatchEvent(new CustomEvent('fpv:ios-edge-back', {detail:{phase:'\(phase.rawValue)',progress:\(fraction)}}))"
        webView?.evaluateJavaScript(js, completionHandler: nil)
    }
}

enum QuadlogCanvas {
    static let lightKey = "QuadlogIOSCanvasLight"

    static func color(light: Bool) -> UIColor {
        light
            ? UIColor(red: 248 / 255.0, green: 247 / 255.0, blue: 1, alpha: 1)
            : UIColor(red: 24 / 255.0, green: 27 / 255.0, blue: 40 / 255.0, alpha: 1)
    }

    static func apply(light: Bool, to controller: CAPBridgeViewController) {
        let color = color(light: light)
        controller.view.backgroundColor = color
        controller.webView?.backgroundColor = color
        controller.webView?.underPageBackgroundColor = color
        controller.webView?.scrollView.backgroundColor = color
    }
}

@objc(WorkbenchAppearance)
final class WorkbenchAppearance: CAPPlugin, CAPBridgedPlugin {
    let identifier = "WorkbenchAppearance"
    let jsName = "WorkbenchAppearance"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "setTheme", returnType: CAPPluginReturnPromise)
    ]

    @objc func setTheme(_ call: CAPPluginCall) {
        guard let name = call.getString("theme"), name == "light" || name == "dark" else {
            call.reject("Unsupported appearance")
            return
        }
        DispatchQueue.main.async {
            guard let controller = self.bridge?.viewController as? CAPBridgeViewController else {
                call.reject("View unavailable")
                return
            }
            let light = name == "light"
            UserDefaults.standard.set(light, forKey: QuadlogCanvas.lightKey)
            QuadlogCanvas.apply(light: light, to: controller)
            call.resolve()
        }
    }
}

@objc(WorkbenchZip)
final class WorkbenchZip: CAPPlugin, CAPBridgedPlugin, UIDocumentPickerDelegate {
    let identifier = "WorkbenchZip"
    let jsName = "WorkbenchZip"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "open", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "share", returnType: CAPPluginReturnPromise),
    ]
    private static let limit = 25 * 1024 * 1024
    private enum Action { case opening, saving, sharing }
    private var pending: (call: CAPPluginCall, action: Action, folder: URL?)?

    @objc func open(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let presenter = self.presentingController(call) else { return }
            let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.zip], asCopy: false)
            picker.delegate = self
            self.pending = (call, .opening, nil)
            presenter.present(picker, animated: true)
        }
    }

    @objc func save(_ call: CAPPluginCall) { export(call, share: false) }
    @objc func share(_ call: CAPPluginCall) { export(call, share: true) }

    private func presentingController(_ call: CAPPluginCall) -> UIViewController? {
        guard pending == nil, let controller = bridge?.viewController,
              controller.viewIfLoaded?.window != nil, controller.presentedViewController == nil else {
            call.reject("File operation unavailable", "FILE_ACTIVITY")
            return nil
        }
        return controller
    }

    private func export(_ call: CAPPluginCall, share: Bool) {
        DispatchQueue.main.async {
            guard let presenter = self.presentingController(call) else { return }
            guard let name = call.getString("name"), name.range(of: #"^[A-Za-z0-9_-]{1,100}\.zip$"#, options: .regularExpression) != nil,
                  let encoded = call.getString("base64"), encoded.utf8.count <= ((Self.limit + 2) / 3) * 4 else {
                call.reject("Invalid ZIP export", "INVALID_INPUT")
                return
            }
            let folder = FileManager.default.temporaryDirectory.appendingPathComponent("quadlog-zip-" + UUID().uuidString, isDirectory: true)
            let file = folder.appendingPathComponent(name)
            self.pending = (call, share ? .sharing : .saving, folder)
            DispatchQueue.global(qos: .userInitiated).async {
                do {
                    guard let bytes = Data(base64Encoded: encoded), (1...Self.limit).contains(bytes.count) else {
                        throw CocoaError(.fileWriteUnknown)
                    }
                    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: false)
                    try bytes.write(to: file, options: [.atomic, .completeFileProtection])
                } catch {
                    DispatchQueue.main.async { self.finish(error: share ? "FILE_SHARE" : "FILE_SAVE") }
                    return
                }
                DispatchQueue.main.async {
                    guard presenter.viewIfLoaded?.window != nil, presenter.presentedViewController == nil else {
                        self.finish(error: "FILE_ACTIVITY"); return
                    }
                    if share {
                        let activity = UIActivityViewController(activityItems: [file], applicationActivities: nil)
                        activity.popoverPresentationController?.sourceView = presenter.view
                        activity.popoverPresentationController?.sourceRect = CGRect(x: presenter.view.bounds.midX, y: presenter.view.bounds.midY, width: 1, height: 1)
                        activity.completionWithItemsHandler = { [weak self] _, completed, _, error in
                            DispatchQueue.main.async {
                                self?.finish(cancelled: !completed, error: error == nil ? nil : "FILE_SHARE")
                            }
                        }
                        presenter.present(activity, animated: true)
                    } else {
                        let picker = UIDocumentPickerViewController(forExporting: [file], asCopy: true)
                        picker.delegate = self
                        presenter.present(picker, animated: true)
                    }
                }
            }
        }
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) { finish(cancelled: true) }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        guard let pending else { return }
        if pending.action == .saving { finish(cancelled: urls.isEmpty); return }
        guard pending.action == .opening, let url = urls.first else { finish(cancelled: true); return }
        DispatchQueue.global(qos: .userInitiated).async {
            let scoped = url.startAccessingSecurityScopedResource()
            defer { if scoped { url.stopAccessingSecurityScopedResource() } }
            var coordinationError: NSError?
            var encoded: String?
            NSFileCoordinator().coordinate(readingItemAt: url, options: [], error: &coordinationError) { file in
                do {
                    let values = try file.resourceValues(forKeys: [.isRegularFileKey, .fileSizeKey])
                    guard values.isRegularFile == true, let size = values.fileSize, (1...Self.limit).contains(size) else { return }
                    let reader = try FileHandle(forReadingFrom: file)
                    defer { try? reader.close() }
                    var bytes = Data()
                    while bytes.count <= Self.limit {
                        guard let next = try reader.read(upToCount: min(1024 * 1024, Self.limit + 1 - bytes.count)), !next.isEmpty else { break }
                        bytes.append(next)
                    }
                    if (1...Self.limit).contains(bytes.count) { encoded = bytes.base64EncodedString() }
                } catch { /* Reject via the bridge without leaking a private path. */ }
            }
            let result = coordinationError == nil ? encoded : nil
            DispatchQueue.main.async {
                guard let result else { self.finish(error: "FILE_READ"); return }
                self.finish(base64: result)
            }
        }
    }

    private func finish(cancelled: Bool = false, base64: String? = nil, error: String? = nil) {
        guard let pending else { return }
        self.pending = nil
        if let folder = pending.folder { try? FileManager.default.removeItem(at: folder) }
        if let error { pending.call.reject("ZIP operation failed", error) }
        else if let base64 { pending.call.resolve(["cancelled": false, "base64": base64]) }
        else { pending.call.resolve(["cancelled": cancelled]) }
    }
}

import SwiftUI
import Capacitor
import AppIntents

@main
struct CapacitorApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var appDelegate
    @AppStorage(QuadlogCanvas.lightKey) private var lightCanvas = false

    var body: some Scene {
        WindowGroup {
            CapacitorView()
                .ignoresSafeArea(.container)
                .background(Color(uiColor: QuadlogCanvas.color(light: lightCanvas)).ignoresSafeArea())
                .onOpenURL { url in
                    SceneDelegateProxy.shared.handle(openURL: url)
                }
                .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
                    SceneDelegateProxy.shared.handle(userActivity: activity)
                }
        }
    }
}

// Internal-only bridge. No URL scheme is registered with iOS. Each invocation
// gets its own ID so a WebView reload never replays a previously used command.
private enum QuadlogShortcut: String {
    case flight = "record-flight"
    case simulator = "record-simulator"
    case lastDrone = "last-drone"

    @MainActor func open() {
        let request = UUID().uuidString.lowercased()
        guard let url = URL(string: "com.dlevchuk.fpvworkbench://shortcut/\(rawValue)?id=\(request)") else { return }
        SceneDelegateProxy.shared.handle(openURL: url)
    }
}

struct QuadlogRecordFlightIntent: AppIntent {
    static let title: LocalizedStringResource = "Записати політ"
    static let openAppWhenRun = true
    static let authenticationPolicy: IntentAuthenticationPolicy = .requiresAuthentication
    @available(iOS 26.0, *) static var supportedModes: IntentModes { .foreground(.immediate) }

    @MainActor func perform() async throws -> some IntentResult {
        QuadlogShortcut.flight.open()
        return .result()
    }
}

struct QuadlogSimulatorIntent: AppIntent {
    static let title: LocalizedStringResource = "Додати сим-тренування"
    static let openAppWhenRun = true
    static let authenticationPolicy: IntentAuthenticationPolicy = .requiresAuthentication
    @available(iOS 26.0, *) static var supportedModes: IntentModes { .foreground(.immediate) }

    @MainActor func perform() async throws -> some IntentResult {
        QuadlogShortcut.simulator.open()
        return .result()
    }
}

struct QuadlogOpenLastDroneIntent: AppIntent {
    static let title: LocalizedStringResource = "Відкрити останню картку"
    static let openAppWhenRun = true
    static let authenticationPolicy: IntentAuthenticationPolicy = .requiresAuthentication
    @available(iOS 26.0, *) static var supportedModes: IntentModes { .foreground(.immediate) }

    @MainActor func perform() async throws -> some IntentResult {
        QuadlogShortcut.lastDrone.open()
        return .result()
    }
}

struct QuadlogAppShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: QuadlogRecordFlightIntent(),
            phrases: ["Log a flight with \(.applicationName)"],
            shortTitle: "Записати політ",
            systemImageName: "square.and.pencil"
        )
        AppShortcut(
            intent: QuadlogSimulatorIntent(),
            phrases: ["Log a simulator session with \(.applicationName)"],
            shortTitle: "Сим-тренування",
            systemImageName: "gamecontroller"
        )
        AppShortcut(
            intent: QuadlogOpenLastDroneIntent(),
            phrases: ["Open my last card in \(.applicationName)"],
            shortTitle: "Остання картка",
            systemImageName: "clock"
        )
    }
}

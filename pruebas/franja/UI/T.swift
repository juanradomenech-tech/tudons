import XCTest
final class T: XCTestCase {
  @MainActor func testFranja() throws {
    let s = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari"); s.launch(); sleep(3)
    for b in ["Continue", "Continuar", "Not Now", "Close"] where s.buttons[b].exists { s.buttons[b].tap(); sleep(1) }
    for v in ["a", "b", "c", "d", "e", "f", "g"] {
      s.open(URL(string: "http://localhost:4173/\(v).html\(v < "f" ? "#/legal" : "")")!); sleep(6)
      foto("\(v)0"); s.swipeUp(velocity: .slow); sleep(1); s.swipeUp(velocity: .slow); sleep(3); foto("\(v)1")
    }
  }
  @MainActor func foto(_ n: String) { let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.name = n; a.lifetime = .keepAlways; add(a)
    try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "/tmp/c/\(n).png")) }
}

import XCTest
final class T: XCTestCase {
  override func setUp() { continueAfterFailure = true }
  @MainActor func foto(_ n: String) { try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "/tmp/c/\(n).png")) }
  @MainActor func suave(_ f: () -> Void) { let o = XCTExpectedFailure.Options(); o.isStrict = false; XCTExpectFailure("puede fallar", options: o) { f() } }
  @MainActor func test0() {
    let s = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari"); s.launch(); sleep(3)
    for b in ["Continue", "Not Now", "Close"] where s.buttons[b].exists { s.buttons[b].tap(); sleep(1) }
    for v in ["viejo", "nuevo"] {
      suave { s.open(URL(string: "http://localhost:4173/\(v == "viejo" ? "viejo/" : "")?\(v)#/salidas")!) }; sleep(14); foto("\(v)-0")
      suave {
        let q = s.buttons["Cambiar nombre"].firstMatch; for _ in 0..<14 { if q.exists && q.isHittable { break }; s.swipeUp(); sleep(1) }
        q.tap(); sleep(2); foto("\(v)-1")
        s.textFields.element(boundBy: 0).exists ? () : (); let campo = s.webViews.textFields.firstMatch; if campo.exists { campo.tap() }; sleep(2); foto("\(v)-2")
        let c = s.buttons["Cancelar"].firstMatch, f = c.frame; s.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: f.midX, dy: f.midY)).tap(); sleep(2); foto("\(v)-3")
        try? "\(v): dialogo sigue abierto tras un toque = \(s.buttons["Cancelar"].exists)".write(toFile: "/tmp/c/\(v).txt", atomically: true, encoding: .utf8)
      }
    }
  }
}

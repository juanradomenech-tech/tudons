import XCTest
final class T: XCTestCase {
  override func setUp() { continueAfterFailure = true }
  @MainActor func foto(_ n: String) { try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "/tmp/c/\(n).png")) }
  @MainActor func suave(_ f: () -> Void) { let o = XCTExpectedFailure.Options(); o.isStrict = false; XCTExpectFailure("puede fallar", options: o) { f() } }
  @MainActor func prueba(_ n: String) {
    let s = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari"); s.terminate(); s.launch(); sleep(3)
    for b in ["Continue", "Not Now", "Close", "Try"] where s.buttons[b].exists { s.buttons[b].tap(); sleep(1) }
    for (v, r) in [("f", ""), ("a", "#/legal"), ("a", "#/eventos")] {
      let k = r.contains("eventos") ? "ev" : v
      suave { s.open(URL(string: "http://localhost:4173/\(v).html?\(n)\(k)\(r)")!) }; sleep(5)
      if k == "ev" { suave { let e = s.buttons["Ver con recorridos de ejemplo"].firstMatch; if e.waitForExistence(timeout: 4) { e.tap() } }; sleep(2); foto("\(n)-evarriba"); for t in ["Salidas", "Eventos"] { let e = s.links[t].firstMatch; if e.exists { e.tap() } else { let q = s.staticTexts[t].firstMatch; if q.exists { q.tap() } }; sleep(2) } }
      s.swipeUp(velocity: .slow); sleep(1); s.swipeUp(velocity: .slow); sleep(3); foto("\(n)-\(k)")
    }
    try? s.debugDescription.write(toFile: "/tmp/c/\(n)-safari.txt", atomically: true, encoding: .utf8)
  }
  @MainActor func test0() { prueba("0") }
  @MainActor func test1() { prueba("1") }
  @MainActor func test2() { prueba("2") }
}

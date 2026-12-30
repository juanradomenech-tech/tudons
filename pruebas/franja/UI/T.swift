import XCTest
final class T: XCTestCase {
  override func setUp() { continueAfterFailure = true }
  @MainActor func foto(_ n: String) { try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "/tmp/c/\(n).png")) }
  @MainActor func suave(_ f: () -> Void) { let o = XCTExpectedFailure.Options(); o.isStrict = false; XCTExpectFailure("puede fallar", options: o) { f() } }
  @MainActor func busca(_ a: XCUIApplication, _ e: XCUIElement) -> Bool { for _ in 0..<14 { if e.exists && e.isHittable { return true }; a.swipeUp(velocity: .slow); sleep(1) }; return e.exists }
  @MainActor func ajuste(_ palabra: String?, _ valor: String, _ n: String) {
    let a = XCUIApplication(bundleIdentifier: "com.apple.Preferences"); a.terminate(); a.launch(); sleep(2)
    suave { for t in ["Apps", "Safari"] { let e = a.staticTexts[t].firstMatch; _ = busca(a, e); if e.exists { e.tap() }; sleep(2) } }
    foto("\(n)-safari")
    var visto = ""
    for k in 0..<12 {
      for s in a.switches.allElementsBoundByIndex { let l = s.label; if !l.isEmpty { visto += "\(k) \(l) = \(s.value ?? "")\n" }
        if let p = palabra, l.localizedCaseInsensitiveContains(p), s.isHittable, "\(s.value ?? "")" != valor { suave { s.coordinate(withNormalizedOffset: CGVector(dx: 0.92, dy: 0.5)).tap() }; sleep(1); visto += "-> \(l) = \(s.value ?? "")\n"; foto("\(n)-puesto") } }
      if palabra == nil { visto += a.staticTexts.allElementsBoundByIndex.map { $0.label }.joined(separator: " | ") + "\n" }
      a.swipeUp(velocity: .slow); sleep(1)
    }
    try? visto.write(toFile: "/tmp/c/\(n)-ajustes.txt", atomically: true, encoding: .utf8)
  }
  @MainActor func prueba(_ n: String) {
    let s = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari"); s.terminate(); s.launch(); sleep(3)
    for b in ["Continue", "Not Now", "Close", "Try"] where s.buttons[b].exists { s.buttons[b].tap(); sleep(1) }
    for (v, r) in [("f", ""), ("a", "#/legal"), ("a", "#/eventos")] {
      let k = r.contains("eventos") ? "ev" : v
      suave { s.open(URL(string: "http://localhost:4173/\(v).html?\(n)\(k)\(r)")!) }; sleep(5)
      if k == "ev" { suave { let e = s.buttons["Ver con recorridos de ejemplo"].firstMatch; if e.waitForExistence(timeout: 4) { e.tap() } }; sleep(2); suave { s.links["Salidas"].firstMatch.tap(); sleep(2); s.links["Eventos"].firstMatch.tap() }; sleep(2) }
      s.swipeUp(velocity: .slow); sleep(1); s.swipeUp(velocity: .slow); sleep(3); foto("\(n)-\(k)")
    }
    try? s.debugDescription.write(toFile: "/tmp/c/\(n)-safari.txt", atomically: true, encoding: .utf8)
  }
  @MainActor func testFranja() throws {
    ajuste(nil, "", "0"); prueba("0")
    ajuste("tint", "0", "1"); prueba("1")
    ajuste("tint", "1", "2"); ajuste("dark", "1", "3"); prueba("3")
  }
}

import XCTest
final class T: XCTestCase {
  override func setUp() { continueAfterFailure = true }
  @MainActor func foto(_ n: String) { try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "/tmp/c/\(n).png")) }
  @MainActor func suave(_ f: () -> Void) { let o = XCTExpectedFailure.Options(); o.isStrict = false; XCTExpectFailure("puede fallar", options: o) { f() } }
  @MainActor func test0() {
    let s = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari"); s.launch(); sleep(3)
    for b in ["Continue", "Not Now", "Close"] where s.buttons[b].exists { s.buttons[b].tap(); sleep(1) }
    for v in ["ad","bd","cd","dd","ed","fd","gd","hd","an","dn","en","fn"] {
      suave { s.open(URL(string: "http://localhost:4173/\(v).html#/legal")!) }; sleep(5)
      s.swipeUp(velocity: .slow); sleep(2); foto("\(v)-1"); s.swipeUp(velocity: .slow); sleep(2); foto("\(v)-2")
    }
  }
}

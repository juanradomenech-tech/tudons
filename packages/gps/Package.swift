// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "TudonsGps",
    platforms: [.iOS(.v16)],
    products: [.library(name: "TudonsGps", targets: ["TudonsGps"])],
    dependencies: [.package(name: "capacitor-ios", path: "../../ios/App/CapApp-SPM/symlinks/capacitor-ios")],
    targets: [.target(name: "TudonsGps", dependencies: [.product(name: "Capacitor", package: "capacitor-ios")], path: "ios/Sources/TudonsGps")]
)

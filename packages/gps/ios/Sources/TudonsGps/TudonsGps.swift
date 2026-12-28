import Capacitor
import CoreLocation
import Foundation

/// Lee el GPS también en segundo plano. Basta con el permiso «Mientras se usa»: la lectura empieza siempre con la app
/// abierta, y iOS enseña el indicador azul mientras dura. No guarda nada: cada lectura se entrega a la app.
@objc(TudonsGpsPlugin)
public class TudonsGpsPlugin: CAPPlugin, CAPBridgedPlugin, CLLocationManagerDelegate {
    public let identifier = "TudonsGpsPlugin"
    public let jsName = "TudonsGps"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "empezar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "parar", returnType: CAPPluginReturnPromise)
    ]
    private var gestor: CLLocationManager?
    private var espera: CAPPluginCall?
    private var ultima: CLLocation?

    @objc func empezar(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let g = self.gestor ?? CLLocationManager()
            self.gestor = g
            g.delegate = self
            g.desiredAccuracy = kCLLocationAccuracyBest
            // Sin filtro del sistema: parado no llegaría nada y quien sigue vería «Sin señal» en vez de «Parado».
            g.distanceFilter = kCLDistanceFilterNone
            self.ultima = nil
            g.activityType = .fitness
            g.pausesLocationUpdatesAutomatically = false
            switch g.authorizationStatus {
            case .notDetermined:
                self.espera?.reject("Cancelado", "DENEGADO")
                self.espera = call
                g.requestWhenInUseAuthorization()
            case .authorizedWhenInUse, .authorizedAlways:
                self.arranca()
                call.resolve()
            default:
                call.reject("Sin permiso de ubicación", "DENEGADO")
            }
        }
    }

    @objc func parar(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.gestor?.stopUpdatingLocation()
            self.gestor?.allowsBackgroundLocationUpdates = false
            self.gestor = nil
            call.resolve()
        }
    }

    private func arranca() {
        gestor?.allowsBackgroundLocationUpdates = true
        gestor?.showsBackgroundLocationIndicator = true
        gestor?.startUpdatingLocation()
    }

    public func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        switch manager.authorizationStatus {
        case .notDetermined:
            return
        case .authorizedWhenInUse, .authorizedAlways:
            guard let call = espera else { return }
            espera = nil
            arranca()
            call.resolve()
        default:
            if let call = espera {
                espera = nil
                call.reject("Sin permiso de ubicación", "DENEGADO")
            } else {
                notifyListeners("fallo", data: ["codigo": "DENEGADO"])
            }
        }
    }

    public func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        for l in locations where l.horizontalAccuracy >= 0 && abs(l.timestamp.timeIntervalSinceNow) < 60 {
            // En marcha, cada 5 m; parado, cada 10 s.
            if let u = ultima, l.distance(from: u) < 5, l.timestamp.timeIntervalSince(u.timestamp) < 10 { continue }
            ultima = l
            notifyListeners("posicion", data: [
                "lat": l.coordinate.latitude, "lon": l.coordinate.longitude,
                "precision": l.horizontalAccuracy, "t": (l.timestamp.timeIntervalSince1970 * 1000).rounded()
            ])
        }
    }

    public func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        let denegado = (error as? CLError)?.code == .denied
        notifyListeners("fallo", data: ["codigo": denegado ? "DENEGADO" : "SIN_SENAL"])
    }
}

import Capacitor
import Foundation
import HealthKit
import HealthKitUI
import UIKit

/// Lee de Apple Salud las fases del sueño y las medidas diarias del reloj o la pulsera. Solo lectura: no escribe ni guarda nada.
@objc(TudonsSaludPlugin)
public class TudonsSaludPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "TudonsSaludPlugin"
    public let jsName = "TudonsSalud"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "pedir", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "sueno", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "medidas", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "anillos", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pulso", returnType: CAPPluginReturnPromise)
    ]
    private let almacen = HKHealthStore()
    private let tipo = HKCategoryType(.sleepAnalysis)
    private let latido = HKQuantityType(.heartRate)

    private struct Medida {
        let clave: String
        let tipo: HKQuantityType
        let unidad: HKUnit
        let suma: Bool
        let factor: Double
    }
    private let lista: [Medida] = [
        Medida(clave: "vo2", tipo: HKQuantityType(.vo2Max), unidad: HKUnit(from: "ml/kg*min"), suma: false, factor: 1),
        Medida(clave: "rep", tipo: HKQuantityType(.restingHeartRate), unidad: HKUnit(from: "count/min"), suma: false, factor: 1),
        Medida(clave: "vfc", tipo: HKQuantityType(.heartRateVariabilitySDNN), unidad: .secondUnit(with: .milli), suma: false, factor: 1),
        Medida(clave: "resp", tipo: HKQuantityType(.respiratoryRate), unidad: HKUnit(from: "count/min"), suma: false, factor: 1),
        Medida(clave: "o2", tipo: HKQuantityType(.oxygenSaturation), unidad: .percent(), suma: false, factor: 100),
        Medida(clave: "temp", tipo: HKQuantityType(.appleSleepingWristTemperature), unidad: .degreeCelsius(), suma: false, factor: 1),
        Medida(clave: "pas", tipo: HKQuantityType(.stepCount), unidad: .count(), suma: true, factor: 1),
        Medida(clave: "kcal", tipo: HKQuantityType(.activeEnergyBurned), unidad: .kilocalorie(), suma: true, factor: 1)
    ]

    /// iOS no dice si la persona ha negado la lectura: en ese caso, simplemente no hay datos.
    @objc func pedir(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else { call.reject("Sin Apple Salud", "NO_HAY"); return }
        almacen.requestAuthorization(toShare: [], read: Set<HKObjectType>([tipo, latido, HKObjectType.activitySummaryType()] + lista.map { $0.tipo })) { bien, error in
            if bien { call.resolve() } else { call.reject(error?.localizedDescription ?? "Sin permiso", "FALLO") }
        }
    }

    @objc func sueno(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else { call.reject("Sin Apple Salud", "NO_HAY"); return }
        let desde = Date().addingTimeInterval(-Double(call.getInt("dias") ?? 30) * 86400)
        let consulta = HKSampleQuery(
            sampleType: tipo,
            predicate: HKQuery.predicateForSamples(withStart: desde, end: nil, options: []),
            limit: HKObjectQueryNoLimit,
            sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)]
        ) { _, muestras, error in
            guard let muestras = muestras as? [HKCategorySample] else {
                call.reject(error?.localizedDescription ?? "Sin datos", "FALLO")
                return
            }
            var res: [[String: Any]] = []
            for m in muestras {
                let fase: String
                switch HKCategoryValueSleepAnalysis(rawValue: m.value) {
                case .awake: fase = "des"
                case .asleepREM: fase = "rem"
                case .asleepCore: fase = "lig"
                case .asleepDeep: fase = "prof"
                case .asleepUnspecified: fase = "dor"
                default: continue
                }
                res.append([
                    "ini": m.startDate.timeIntervalSince1970 * 1000,
                    "fin": m.endDate.timeIntervalSince1970 * 1000,
                    "fase": fase,
                    "fuente": m.sourceRevision.source.name
                ])
            }
            call.resolve(["tramos": res])
        }
        almacen.execute(consulta)
    }

    /// Las pulsaciones entre dos horas, por aparato: [hora en ms, latidos por minuto].
    @objc func pulso(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else { call.reject("Sin Apple Salud", "NO_HAY"); return }
        guard let ini = call.getDouble("ini"), let fin = call.getDouble("fin"), fin > ini else { call.reject("Faltan las horas", "FALLO"); return }
        let consulta = HKSampleQuery(
            sampleType: latido,
            predicate: HKQuery.predicateForSamples(withStart: Date(timeIntervalSince1970: ini / 1000), end: Date(timeIntervalSince1970: fin / 1000), options: []),
            limit: HKObjectQueryNoLimit,
            sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)]
        ) { _, muestras, error in
            guard let muestras = muestras as? [HKQuantitySample] else {
                call.reject(error?.localizedDescription ?? "Sin datos", "FALLO")
                return
            }
            let unidad = HKUnit(from: "count/min")
            var porFuente: [String: (nombre: String, apple: Bool, puntos: [[Double]])] = [:]
            for m in muestras {
                let f = m.sourceRevision.source
                let punto = [m.startDate.timeIntervalSince1970 * 1000, m.quantity.doubleValue(for: unidad)]
                porFuente[f.bundleIdentifier, default: (f.name, f.bundleIdentifier.lowercased().hasPrefix("com.apple.health"), [])].puntos.append(punto)
            }
            let series: [[String: Any]] = porFuente.values.map { ["fuente": $0.nombre, "apple": $0.apple, "puntos": $0.puntos] }
            call.resolve(["series": series])
        }
        almacen.execute(consulta)
    }

    /// Un valor por día, medida y aparato. Los de Apple van juntos, porque HealthKit no suma dos veces los pasos del iPhone
    /// y del reloj; los de cada otra app (WHOOP, Garmin, Oura…) van aparte, para no mezclar medidas de aparatos distintos.
    @objc func medidas(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else { call.reject("Sin Apple Salud", "NO_HAY"); return }
        let hoy = Calendar.current.startOfDay(for: Date())
        let desde = Calendar.current.date(byAdding: .day, value: -(call.getInt("dias") ?? 365), to: hoy) ?? hoy
        let periodo = HKQuery.predicateForSamples(withStart: desde, end: nil, options: [])
        let grupo = DispatchGroup()
        let cola = DispatchQueue(label: "tudons.salud")
        var res: [String: [[String: Any]]] = [:]
        for m in lista {
            grupo.enter()
            almacen.execute(HKSourceQuery(sampleType: m.tipo, samplePredicate: periodo) { [weak self] _, fuentes, _ in
                guard let self else { grupo.leave(); return }
                let todas = fuentes ?? []
                let deApple = todas.filter { $0.bundleIdentifier.lowercased().hasPrefix("com.apple.health") }
                if !deApple.isEmpty {
                    let nombres = deApple.map { $0.name }.sorted()
                    grupo.enter()
                    self.porDia(m, deApple, desde, hoy, periodo) { l in
                        cola.async {
                            res[m.clave, default: []].append(["fuente": nombres.joined(separator: ", "), "apple": true, "dias": l])
                            grupo.leave()
                        }
                    }
                }
                for f in todas where !deApple.contains(f) {
                    grupo.enter()
                    self.porDia(m, [f], desde, hoy, periodo) { l in
                        cola.async {
                            res[m.clave, default: []].append(["fuente": f.name, "apple": false, "dias": l])
                            grupo.leave()
                        }
                    }
                }
                grupo.leave()
            })
        }
        grupo.notify(queue: cola) { call.resolve(["medidas": res]) }
    }

    /// Los anillos de hoy: calorías, minutos y horas con sus objetivos, y el dibujo hecho con el componente oficial de Apple.
    @objc func anillos(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else { call.reject("Sin Apple Salud", "NO_HAY"); return }
        let lado = CGFloat(call.getInt("lado") ?? 150)
        let calendario = Calendar.current
        var dia = calendario.dateComponents([.era, .year, .month, .day], from: Date())
        dia.calendar = calendario
        let consulta = HKActivitySummaryQuery(predicate: HKQuery.predicateForActivitySummary(with: dia)) { [weak self] _, resumenes, _ in
            guard let self, let r = resumenes?.first else { call.resolve([:]); return }
            let kcal = HKUnit.kilocalorie(), min = HKUnit.minute(), veces = HKUnit.count()
            var hoy: [String: Any] = [
                "mov": r.activeEnergyBurned.doubleValue(for: kcal), "movMeta": r.activeEnergyBurnedGoal.doubleValue(for: kcal),
                "eje": r.appleExerciseTime.doubleValue(for: min), "ejeMeta": r.appleExerciseTimeGoal.doubleValue(for: min),
                "pie": r.appleStandHours.doubleValue(for: veces), "pieMeta": r.appleStandHoursGoal.doubleValue(for: veces)
            ]
            DispatchQueue.main.async {
                self.dibuja(r, lado) { png in
                    if let png { hoy["dibujo"] = png }
                    call.resolve(["hoy": hoy])
                }
            }
        }
        almacen.execute(consulta)
    }

    /// Pone los anillos detrás de la web un momento, los fotografía y los quita. Si la foto sale vacía, no se manda.
    private func dibuja(_ r: HKActivitySummary, _ lado: CGFloat, _ fin: @escaping (String?) -> Void) {
        guard let web = bridge?.webView, let padre = web.superview ?? bridge?.viewController?.view else { fin(nil); return }
        let v = HKActivityRingView(frame: CGRect(x: 0, y: 0, width: lado, height: lado))
        v.backgroundColor = .black
        padre.insertSubview(v, at: 0)
        v.setActivitySummary(r, animated: false)
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) {
            let foto = UIGraphicsImageRenderer(bounds: v.bounds).image { _ in v.drawHierarchy(in: v.bounds, afterScreenUpdates: true) }
            v.removeFromSuperview()
            fin(Self.tieneColor(foto) ? foto.pngData()?.base64EncodedString() : nil)
        }
    }

    private static func tieneColor(_ foto: UIImage) -> Bool {
        guard let cg = foto.cgImage else { return false }
        let n = 24
        var px = [UInt8](repeating: 0, count: n * n * 4)
        guard let c = CGContext(data: &px, width: n, height: n, bitsPerComponent: 8, bytesPerRow: n * 4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return false }
        c.draw(cg, in: CGRect(x: 0, y: 0, width: n, height: n))
        return stride(from: 0, to: px.count, by: 4).contains { i in max(px[i], px[i + 1], px[i + 2]) > 60 }
    }

    private func porDia(_ m: Medida, _ fuentes: Set<HKSource>, _ desde: Date, _ hoy: Date, _ periodo: NSPredicate, _ fin: @escaping ([[Double]]) -> Void) {
        let c = HKStatisticsCollectionQuery(
            quantityType: m.tipo,
            quantitySamplePredicate: NSCompoundPredicate(andPredicateWithSubpredicates: [HKQuery.predicateForObjects(from: fuentes), periodo]),
            options: m.suma ? .cumulativeSum : .discreteAverage,
            anchorDate: hoy,
            intervalComponents: DateComponents(day: 1)
        )
        c.initialResultsHandler = { _, datos, _ in
            var l: [[Double]] = []
            datos?.enumerateStatistics(from: desde, to: Date()) { e, _ in
                if let q = m.suma ? e.sumQuantity() : e.averageQuantity() {
                    l.append([e.startDate.timeIntervalSince1970 * 1000, q.doubleValue(for: m.unidad) * m.factor])
                }
            }
            fin(l)
        }
        almacen.execute(c)
    }
}

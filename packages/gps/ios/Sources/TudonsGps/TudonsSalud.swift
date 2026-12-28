import Capacitor
import Foundation
import HealthKit

/// Lee de Apple Salud las fases del sueño y las medidas diarias del reloj o la pulsera. Solo lectura: no escribe ni guarda nada.
@objc(TudonsSaludPlugin)
public class TudonsSaludPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "TudonsSaludPlugin"
    public let jsName = "TudonsSalud"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "pedir", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "sueno", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "medidas", returnType: CAPPluginReturnPromise)
    ]
    private let almacen = HKHealthStore()
    private let tipo = HKCategoryType(.sleepAnalysis)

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
        almacen.requestAuthorization(toShare: [], read: Set<HKObjectType>([tipo] + lista.map { $0.tipo })) { bien, error in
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

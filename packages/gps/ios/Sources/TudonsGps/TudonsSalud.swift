import Capacitor
import Foundation
import HealthKit

/// Lee de Apple Salud las fases del sueño. Solo lectura: no escribe ni guarda nada.
@objc(TudonsSaludPlugin)
public class TudonsSaludPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "TudonsSaludPlugin"
    public let jsName = "TudonsSalud"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "pedir", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "sueno", returnType: CAPPluginReturnPromise)
    ]
    private let almacen = HKHealthStore()
    private let tipo = HKCategoryType(.sleepAnalysis)

    /// iOS no dice si la persona ha negado la lectura: en ese caso, simplemente no hay datos.
    @objc func pedir(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else { call.reject("Sin Apple Salud", "NO_HAY"); return }
        almacen.requestAuthorization(toShare: [], read: [tipo]) { bien, error in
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
}

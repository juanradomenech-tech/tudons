import Capacitor
import Foundation
#if canImport(FoundationModels)
import FoundationModels
#endif

/// La IA de Apple que va dentro del iPhone (Apple Intelligence). Nada sale del aparato: ni la pregunta ni los datos.
/// Los números los calcula Tudons; el modelo entiende la frase y cuenta la respuesta.
@objc(TudonsIAPlugin)
public class TudonsIAPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "TudonsIAPlugin"
    public let jsName = "TudonsIA"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "estado", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "responder", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "entender", returnType: CAPPluginReturnPromise)
    ]

    /// «si», o por qué no se puede usar: version, aparato, apagada, descargando o idioma.
    private func situacion() -> String {
        #if canImport(FoundationModels)
        if #available(iOS 26.0, *) {
            let modelo = SystemLanguageModel.default
            switch modelo.availability {
            case .available:
                return modelo.supportsLocale(Locale(identifier: "es_ES")) ? "si" : "idioma"
            case .unavailable(.appleIntelligenceNotEnabled):
                return "apagada"
            case .unavailable(.modelNotReady):
                return "descargando"
            default:
                return "aparato"
            }
        }
        #endif
        return "version"
    }

    @objc func estado(_ call: CAPPluginCall) {
        call.resolve(["hay": situacion()])
    }

    @objc func responder(_ call: CAPPluginCall) {
        guard let instrucciones = call.getString("instrucciones"), let pregunta = call.getString("pregunta") else { call.reject("Falta el texto", "FALTA"); return }
        guard situacion() == "si" else { call.reject("Sin IA", "NO_HAY"); return }
        #if canImport(FoundationModels)
        if #available(iOS 26.0, *) {
            Task {
                do {
                    let sesion = LanguageModelSession(instructions: instrucciones)
                    let r = try await sesion.respond(to: pregunta, options: GenerationOptions(temperature: 0.3, maximumResponseTokens: 400))
                    call.resolve(["texto": r.content])
                } catch {
                    call.reject("La IA no ha respondido", "FALLO")
                }
            }
            return
        }
        #endif
        call.reject("Sin IA", "NO_HAY")
    }

    /// Una frase, en días. Solo se usa cuando el lector de frases de Tudons no la entiende.
    @objc func entender(_ call: CAPPluginCall) {
        guard let instrucciones = call.getString("instrucciones"), let frase = call.getString("frase") else { call.reject("Falta el texto", "FALTA"); return }
        guard situacion() == "si" else { call.reject("Sin IA", "NO_HAY"); return }
        #if canImport(FoundationModels)
        if #available(iOS 26.0, *) {
            Task {
                do {
                    let sesion = LanguageModelSession(instructions: instrucciones)
                    let p = try await sesion.respond(to: frase, generating: PlanDicho.self, options: GenerationOptions(sampling: .greedy)).content
                    let dias: [[String: Any]] = !p.esPlan ? [] : p.dias.map { d in
                        ["dia": d.fecha, "deporte": d.deporte, "km": d.kilometros, "m": d.metrosDeSubida, "min": d.minutos, "ritmo": d.ritmo, "descanso": d.descanso]
                    }
                    call.resolve(["dias": dias])
                } catch {
                    call.reject("La IA no ha respondido", "FALLO")
                }
            }
            return
        }
        #endif
        call.reject("Sin IA", "NO_HAY")
    }
}

#if canImport(FoundationModels)
@available(iOS 26.0, *)
@Generable
struct PlanDicho {
    @Guide(description: "true solo si la persona cuenta qué va a hacer en los próximos días; false si pregunta otra cosa o habla del pasado")
    var esPlan: Bool
    @Guide(description: "Un elemento por día y actividad", .maximumCount(10))
    var dias: [DiaDicho]
}

@available(iOS 26.0, *)
@Generable
struct DiaDicho {
    @Guide(description: "Fecha, en formato AAAA-MM-DD")
    var fecha: String
    @Guide(.anyOf(["bici", "andar", "monte", "correr", "fuerza", "raqueta", "nadar"]))
    var deporte: String
    @Guide(description: "Kilómetros, o 0 si no los dice")
    var kilometros: Double
    @Guide(description: "Metros de subida, o 0 si no los dice")
    var metrosDeSubida: Double
    @Guide(description: "Duración en minutos, o 0 si no la dice")
    var minutos: Double
    @Guide(.anyOf(["suave", "normal", "fuerte"]))
    var ritmo: String
    @Guide(description: "true si ese día descansa")
    var descanso: Bool
}
#endif

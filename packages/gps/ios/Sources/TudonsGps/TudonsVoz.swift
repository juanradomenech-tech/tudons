import AudioToolbox
import AVFoundation
import Capacitor
import Foundation

/// Dice en voz alta los avisos de la ruta, también con la pantalla apagada. Baja la música mientras habla y la devuelve al acabar.
@objc(TudonsVozPlugin)
public class TudonsVozPlugin: CAPPlugin, CAPBridgedPlugin, AVSpeechSynthesizerDelegate {
    public let identifier = "TudonsVozPlugin"
    public let jsName = "TudonsVoz"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "decir", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "callar", returnType: CAPPluginReturnPromise)
    ]
    private var sintetizador: AVSpeechSynthesizer?
    private var pendientes = 0

    @objc func decir(_ call: CAPPluginCall) {
        guard let texto = call.getString("texto"), !texto.isEmpty else { call.reject("Falta el texto", "FALLO"); return }
        let golpes = min(3, max(0, call.getInt("golpes") ?? 0))
        let espera = min(3, max(0, call.getDouble("espera") ?? 0))
        DispatchQueue.main.async {
            let s = self.sintetizador ?? AVSpeechSynthesizer()
            s.delegate = self
            self.sintetizador = s
            do {
                let sesion = AVAudioSession.sharedInstance()
                // Suena aunque el iPhone esté en silencio, como un navegador.
                try sesion.setCategory(.playback, mode: .voicePrompt, options: [.duckOthers, .interruptSpokenAudioAndMixWithOthers])
                try sesion.setActive(true)
            } catch {
                call.reject(error.localizedDescription, "FALLO")
                return
            }
            for i in 0..<golpes {
                DispatchQueue.main.asyncAfter(deadline: .now() + Double(i) * 0.7) { AudioServicesPlaySystemSound(kSystemSoundID_Vibrate) }
            }
            let frase = AVSpeechUtterance(string: texto)
            // La mejor voz de España que tenga instalada.
            frase.voice = AVSpeechSynthesisVoice.speechVoices().filter { $0.language == "es-ES" }.max { $0.quality.rawValue < $1.quality.rawValue } ?? AVSpeechSynthesisVoice(language: "es-ES")
            frase.rate = AVSpeechUtteranceDefaultSpeechRate * 0.94
            frase.volume = 1
            frase.preUtteranceDelay = espera
            self.pendientes += 1
            s.speak(frase)
            call.resolve()
        }
    }

    @objc func callar(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.sintetizador?.stopSpeaking(at: .immediate)
            call.resolve()
        }
    }

    private func acaba() {
        DispatchQueue.main.async {
            self.pendientes = max(0, self.pendientes - 1)
            if self.pendientes == 0 { try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation) }
        }
    }

    public func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) { acaba() }
    public func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) { acaba() }
}

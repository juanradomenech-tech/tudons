import AVFoundation
import Capacitor
import Foundation
import Speech

/// Pasa a texto lo que se dice, dentro del iPhone: la voz no se guarda ni sale del aparato. Para solo, tras un silencio, o a los 60 segundos.
@objc(TudonsOidoPlugin)
public class TudonsOidoPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "TudonsOidoPlugin"
    public let jsName = "TudonsOido"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "empezar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "parar", returnType: CAPPluginReturnPromise)
    ]
    private let motor = AVAudioEngine()
    private var peticion: SFSpeechAudioBufferRecognitionRequest?
    private var tarea: SFSpeechRecognitionTask?
    private var silencio: Timer?
    private var tope: Timer?
    private var turno = 0
    private var conToma = false

    @objc func empezar(_ call: CAPPluginCall) {
        let palabras = (call.getArray("palabras") as? [String]) ?? []
        SFSpeechRecognizer.requestAuthorization { estado in
            guard estado == .authorized else { call.reject("Sin permiso de dictado", "DENEGADO"); return }
            AVAudioSession.sharedInstance().requestRecordPermission { si in
                guard si else { call.reject("Sin permiso de micrófono", "DENEGADO"); return }
                DispatchQueue.main.async { self.escucha(call, palabras) }
            }
        }
    }

    @objc func parar(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.acaba(self.turno)
            call.resolve()
        }
    }

    private func escucha(_ call: CAPPluginCall, _ palabras: [String]) {
        limpia()
        guard let oido = SFSpeechRecognizer(locale: Locale(identifier: "es-ES")), oido.isAvailable, oido.supportsOnDeviceRecognition else {
            call.reject("Este iPhone no dicta en español sin conexión", "NO_HAY")
            return
        }
        turno += 1
        let este = turno
        let p = SFSpeechAudioBufferRecognitionRequest()
        p.shouldReportPartialResults = true
        p.requiresOnDeviceRecognition = true
        p.taskHint = .dictation
        p.contextualStrings = Array(palabras.prefix(60))
        do {
            let sesion = AVAudioSession.sharedInstance()
            try sesion.setCategory(.record, mode: .measurement, options: [.duckOthers])
            try sesion.setActive(true, options: .notifyOthersOnDeactivation)
            let entrada = motor.inputNode
            let formato = entrada.outputFormat(forBus: 0)
            guard formato.sampleRate > 0, formato.channelCount > 0 else {
                limpia()
                call.reject("No hay micrófono", "FALLO")
                return
            }
            entrada.installTap(onBus: 0, bufferSize: 1024, format: formato) { trozo, _ in p.append(trozo) }
            conToma = true
            motor.prepare()
            try motor.start()
        } catch {
            limpia()
            call.reject(error.localizedDescription, "FALLO")
            return
        }
        peticion = p
        tarea = oido.recognitionTask(with: p) { resultado, error in
            let texto = resultado?.bestTranscription.formattedString
            let fin = resultado?.isFinal ?? false
            DispatchQueue.main.async {
                guard este == self.turno else { return }
                if let texto, !texto.isEmpty {
                    self.notifyListeners("texto", data: ["texto": texto])
                    self.espera(este, 2)
                }
                if fin || error != nil { self.termina(este) }
            }
        }
        // Si no dice nada, se cierra a los ocho segundos.
        espera(este, 8)
        tope = Timer.scheduledTimer(withTimeInterval: 60, repeats: false) { _ in self.acaba(este) }
        call.resolve()
    }

    private func espera(_ este: Int, _ segundos: TimeInterval) {
        silencio?.invalidate()
        silencio = Timer.scheduledTimer(withTimeInterval: segundos, repeats: false) { _ in self.acaba(este) }
    }

    /// Deja de grabar y espera un momento a la última versión del texto.
    private func acaba(_ este: Int) {
        guard este == turno, peticion != nil else { return }
        silencio?.invalidate()
        cierraMicro()
        peticion?.endAudio()
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.2) { self.termina(este) }
    }

    private func termina(_ este: Int) {
        guard este == turno, peticion != nil else { return }
        limpia()
        notifyListeners("fin", data: [:])
    }

    private func cierraMicro() {
        if motor.isRunning { motor.stop() }
        if conToma {
            motor.inputNode.removeTap(onBus: 0)
            conToma = false
        }
    }

    private func limpia() {
        silencio?.invalidate()
        tope?.invalidate()
        silencio = nil
        tope = nil
        cierraMicro()
        tarea?.cancel()
        tarea = nil
        peticion = nil
        turno += 1
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }
}

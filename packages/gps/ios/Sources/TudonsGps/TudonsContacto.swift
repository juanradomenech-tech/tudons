import Capacitor
import ContactsUI
import Foundation

/// Abre la agenda del iPhone para elegir un teléfono. No hace falta permiso: iOS solo entrega el número que se toca.
@objc(TudonsContactoPlugin)
public class TudonsContactoPlugin: CAPPlugin, CAPBridgedPlugin, CNContactPickerDelegate {
    public let identifier = "TudonsContactoPlugin"
    public let jsName = "TudonsContacto"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "elegir", returnType: CAPPluginReturnPromise)]
    private var espera: CAPPluginCall?

    @objc func elegir(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.espera?.resolve([:])
            self.espera = call
            let v = CNContactPickerViewController()
            v.delegate = self
            v.displayedPropertyKeys = [CNContactPhoneNumbersKey]
            v.predicateForEnablingContact = NSPredicate(format: "phoneNumbers.@count > 0")
            v.predicateForSelectionOfContact = NSPredicate(value: false)
            self.bridge?.viewController?.present(v, animated: true)
        }
    }

    public func contactPicker(_ picker: CNContactPickerViewController, didSelect p: CNContactProperty) {
        var r: PluginCallResultData = [:]
        if let n = p.value as? CNPhoneNumber {
            r = ["numero": n.stringValue, "nombre": p.contact.givenName]
        }
        espera?.resolve(r)
        espera = nil
    }

    public func contactPickerDidCancel(_ picker: CNContactPickerViewController) {
        espera?.resolve([:])
        espera = nil
    }
}

import Capacitor
import UIKit

/// El pont de Capacitor amb els connectors propis de l'App, que no són paquets
/// npm i per això cap `cap sync` no els llista (261026). SceneDelegate el munta
/// en lloc de CAPBridgeViewController.
class ControladorSdp: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(CompartirNatiuPlugin())
        bridge?.registerPluginInstance(OrigenInstallacioPlugin())
        bridge?.registerPluginInstance(EnllacEntrantPlugin())
        bridge?.registerPluginInstance(MagatzemProtegitPlugin())
    }
}

/// Onada v1.2.7 · P0-123 (ordre directa del Mestre, 17-11-2026: actualització
/// automàtica real als mòbils de prova) · D'on ve l'App instal·lada: el nom
/// del rebut de la botiga. «sandboxReceipt» és TestFlight (o un build d'Xcode)
/// i «receipt», l'App Store. La classificació la fa la pàgina
/// (src/natiu/origenInstallacio.js); ací només es llig, sense xarxa, sense
/// StoreKit i sense obrir el fitxer (que pot no existir encara: el nom basta).
/// Viu en este fitxer, que ja és del target App, per no tocar el projecte.
@objc(OrigenInstallacioPlugin)
public class OrigenInstallacioPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "OrigenInstallacioPlugin"
    public let jsName = "OrigenInstallacio"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "consulta", returnType: CAPPluginReturnPromise),
    ]

    @objc func consulta(_ call: CAPPluginCall) {
        let rebut = Bundle.main.appStoreReceiptURL?.lastPathComponent ?? ""
        call.resolve(["llegit": true, "rebut": rebut])
    }
}

/// Carril 1 (r31, 261201) · Universal Links: preparat per a applinks:socdepoble.org; l'entitlement
/// com.apple.developer.associated-domains l'afig activa_associated_domains.patch només amb la conformitat
/// del Mestre (arbitratge de MarIA q_a8c478ed). Fins aleshores el sistema no lliura cap enllaç i este connector calla.
/// Carril 1 (r31, T19, 261202) · DEROGA l'adormit: amb la conformitat del Mestre (Guió e_d1e50bc8), App.entitlements
/// ja porta applinks:socdepoble.org i el sistema lliura els enllaços a este connector.
/// El mateix contracte que EnllacEntrantPlugin.java a Android: el connector «EnllacEntrant»
/// avisa amb «enllac» i { url }, una URL https://socdepoble.org ja validada, i el web
/// (src/natiu/enllacEntrant.js) la torna a validar i hi navega amb el router de l'SPA.
/// Capacitor 8.5.3 (SceneDelegateProxy) publica .capacitorSceneOpenUniversalLink en calent
/// i, en fred, en el primer capacitorViewDidAppear, quan este connector ja escolta (es
/// registra a capacitorDidLoad). Només esta notificació: mai lastURL ni les d'obrir URL,
/// per on passa el retorn de Google amb el codi. L'avís es reté fins que el web s'hi
/// subscriu. Viu en este fitxer, que ja és del target App, per no tocar el projecte.
@objc(EnllacEntrantPlugin)
public class EnllacEntrantPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "EnllacEntrantPlugin"
    public let jsName = "EnllacEntrant"
    public let pluginMethods: [CAPPluginMethod] = []
    static let esdeveniment = "enllac"
    static let domini = "socdepoble.org"
    static let arrels = ["/mur", "/notes", "/pobles", "/mercat"]
    static let maxCaracters = 2048

    override public func load() {
        NotificationCenter.default.addObserver(self, selector: #selector(rep(_:)), name: .capacitorSceneOpenUniversalLink, object: nil)
    }

    deinit {
        NotificationCenter.default.removeObserver(self)
    }

    @objc private func rep(_ avis: Notification) {
        guard let url = avis.userInfo?["url"] as? URL, let net = Self.enllacNet(url) else { return }
        notifyListeners(Self.esdeveniment, data: ["url": net], retainUntilConsumed: true)
    }

    /// L'enllaç net (https://socdepoble.org + camí + consulta, sense fragment), o nil si no és
    /// nostre: esquema https, host exacte, sense usuari, contrasenya ni port, el camí d'un dels
    /// quatre eixos (sol o amb «/» darrere) sense «..», «//», «\», separadors codificats ni
    /// caràcters de control, i 2048 caràcters com a molt.
    static func enllacNet(_ url: URL) -> String? {
        guard var parts = URLComponents(url: url, resolvingAgainstBaseURL: false),
              parts.scheme?.lowercased() == "https",
              parts.host?.lowercased() == domini,
              parts.user == nil, parts.password == nil, parts.port == nil else { return nil }
        let cami = parts.path
        guard arrels.contains(where: { cami == $0 || cami.hasPrefix($0 + "/") }),
              !cami.contains(".."), !cami.contains("//"), !cami.contains("\\"),
              !cami.unicodeScalars.contains(where: { $0.value < 0x20 || $0.value == 0x7f }),
              parts.percentEncodedPath.range(of: "%2[eEfF]|%5[cC]", options: .regularExpression) == nil else { return nil }
        parts.scheme = "https"
        parts.host = domini
        parts.fragment = nil
        guard let net = parts.url?.absoluteString, net.count <= maxCaracters,
              !net.unicodeScalars.contains(where: { $0.value <= 0x20 || $0.value == 0x7f }) else { return nil }
        return net
    }
}

/// Onada v1.2.30 (build 33, Carril 1, T2.3) · El magatzem natiu protegit de l'estat de l'OTA
/// (src/natiu/magatzemOtaProtegit.js; contract.capawesome.v2.json, «restoration»). El mateix contracte que
/// MagatzemProtegitPlugin.java: «llig» amb { claus } torna { valors }, i «desa» amb { clau, valor } (text o null)
/// torna { desat: true }; només les tres claus de `claus`, cadascuna de 16 KiB com a molt. Cada clau és un fitxer
/// d'Application Support/sdp-ota, escrit amb .atomic (fitxer nou i rename) i protecció
/// .completeUntilFirstUserAuthentication, exclòs de la còpia d'iCloud (un diari restaurat en un altre iPhone
/// parlaria d'un paquet que no hi és). Una cua sèrie fa d'únic escriptor. Viu en este fitxer, que ja és del
/// target App, per no tocar el projecte. Res a la consola.
@objc(MagatzemProtegitPlugin)
public class MagatzemProtegitPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "MagatzemProtegitPlugin"
    public let jsName = "MagatzemProtegit"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "llig", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "desa", returnType: CAPPluginReturnPromise),
    ]
    static let claus: [String: String] = [
        "sdp.ota.estat.v2": "estat-v2.json",
        "sdp.ota.marca.v1": "marca-v1.json",
        "sdp.ota.fallades-baixada.v1": "fallades-baixada-v1.json",
    ]
    static let midaMaxima = 16384
    private let cua = DispatchQueue(label: "org.socdepoble.app.magatzem-protegit")

    private func carpeta() throws -> URL {
        var dir = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
            .appendingPathComponent("sdp-ota", isDirectory: true)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true,
                                                attributes: [.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication])
        var valors = URLResourceValues()
        valors.isExcludedFromBackup = true
        try dir.setResourceValues(valors)
        return dir
    }

    @objc func llig(_ call: CAPPluginCall) {
        guard let demanades = call.getArray("claus", String.self) else { call.reject("claus"); return }
        cua.async {
            var valors: [String: Any] = [:]
            do {
                let dir = try self.carpeta()
                for clau in demanades {
                    guard let nom = MagatzemProtegitPlugin.claus[clau] else { call.reject("clau"); return }
                    let fitxer = dir.appendingPathComponent(nom)
                    guard FileManager.default.fileExists(atPath: fitxer.path) else { valors[clau] = NSNull(); continue }
                    let dades = try Data(contentsOf: fitxer)
                    guard dades.count <= MagatzemProtegitPlugin.midaMaxima, let text = String(data: dades, encoding: .utf8) else {
                        call.reject("lectura"); return
                    }
                    valors[clau] = text
                }
            } catch {
                call.reject("lectura"); return
            }
            call.resolve(["valors": valors])
        }
    }

    @objc func desa(_ call: CAPPluginCall) {
        guard let clau = call.getString("clau"), let nom = MagatzemProtegitPlugin.claus[clau] else { call.reject("clau"); return }
        let valor = call.getString("valor")
        cua.async {
            do {
                let fitxer = try self.carpeta().appendingPathComponent(nom)
                if let valor = valor {
                    let dades = Data(valor.utf8)
                    guard dades.count <= MagatzemProtegitPlugin.midaMaxima else { call.reject("mida"); return }
                    try dades.write(to: fitxer, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
                } else if FileManager.default.fileExists(atPath: fitxer.path) {
                    try FileManager.default.removeItem(at: fitxer)
                }
            } catch {
                call.reject("escriptura"); return
            }
            call.resolve(["desat": true])
        }
    }
}

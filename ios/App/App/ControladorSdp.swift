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

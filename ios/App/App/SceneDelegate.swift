import UIKit
import Capacitor
import GoogleSignIn

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        // ControladorSdp registra els connectors propis de l'App (261026).
        window?.rootViewController = ControladorSdp()
        window?.makeKeyAndVisible()

        passaRetornsGoogle(connectionOptions.urlContexts)
        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        passaRetornsGoogle(URLContexts)
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }

    // C27-9: el pin Capgo8.5.12 no escolta capacitorOpenURL. El SDK valida
    // l'esquema; el Proxy conserva també els URL que Google no consumix.
    // Revisar este pont si s'actualitza el connector i incorpora observador.
    private func passaRetornsGoogle(_ URLContexts: Set<UIOpenURLContext>) {
        for context in URLContexts {
            _ = GIDSignIn.sharedInstance.handle(context.url)
        }
    }
}

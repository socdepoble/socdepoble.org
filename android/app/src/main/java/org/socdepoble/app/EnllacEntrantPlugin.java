package org.socdepoble.app;

import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.JSObject;
import com.getcapacitor.Logger;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Carril 1 (r31, 261201) · Android App Links de socdepoble.org (l'àlies .EnllacWeb
 * d'AndroidManifest.xml, adormit fins que scripts/botigues/associacio-apps.json porta
 * l'empremta de Play App Signing).
 *
 * El mateix contracte que EnllacEntrantPlugin a ControladorSdp.swift (iOS): el
 * connector «EnllacEntrant» avisa amb «enllac» i { url }, una URL https://socdepoble.org
 * ja validada, i el web (src/natiu/enllacEntrant.js) la torna a validar i hi navega
 * amb el router de l'SPA.
 *
 * BridgeActivity crida onNewIntent(getIntent()) al final del seu onCreate i reenvia
 * cada onNewIntent als connectors: handleOnNewIntent rep l'arrencada en fred i l'App
 * que ja estava oberta (singleTask). Només ACTION_VIEW, i mai dues vegades el mateix
 * intent: ni des de «Recents» ni d'una activitat restaurada (MainActivity hi posa la
 * marca). Sense oients, l'enllaç es reté (només el darrer) fins que el web s'hi
 * subscriu, amb el patró de CompartirNatiuPlugin.java: la retenció i addListener
 * corren al fil dels connectors. No es fa servir la retenció del SDK.
 */
@CapacitorPlugin(name = "EnllacEntrant")
public class EnllacEntrantPlugin extends Plugin {

    static final String ESDEVENIMENT = "enllac";
    static final String MARCA_CONSUMIT = "org.socdepoble.app.ENLLAC_CONSUMIT";
    static final String ESQUEMA = "https";
    static final String HOST = "socdepoble.org";
    static final String[] ARRELS = {"/mur", "/notes", "/pobles", "/mercat"};
    static final int MAX_CARACTERS = 2048;
    // Separadors i punts codificats: el web els rebutja igual (enllacEntrant.js).
    private static final Pattern CODIFICATS = Pattern.compile("%2[eEfF]|%5[cC]");

    // Només al fil dels connectors (getBridge().execute), on també corre addListener.
    private String pendent;

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction())) return;
        // Des de «Recents» Android torna a lliurar l'últim intent: no el repetim.
        if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        final String url;
        try {
            // Llegir els extres desempaqueta el Bundle: un extra desconegut d'una
            // app hostil hi llança (BadParcelableException) i tombaria l'App.
            if (intent.getBooleanExtra(MARCA_CONSUMIT, false)) return;
            intent.putExtra(MARCA_CONSUMIT, true);
            url = enllacNet(intent.getData());
        } catch (RuntimeException e) {
            Logger.error("EnllacEntrant", "Enllaç entrant il·legible", e);
            return;
        }
        if (url == null) return;
        // Al fil dels connectors, on també corre addListener: el camp no està sincronitzat.
        getBridge().execute(() -> publica(url));
    }

    @Override
    @PluginMethod(returnType = PluginMethod.RETURN_NONE)
    public void addListener(PluginCall call) {
        super.addListener(call);
        if (ESDEVENIMENT.equals(call.getString("eventName")) && pendent != null) {
            String url = pendent;
            pendent = null;
            emet(url);
        }
    }

    private void publica(String url) {
        if (hasListeners(ESDEVENIMENT)) emet(url);
        else pendent = url;
    }

    private void emet(String url) {
        JSObject dades = new JSObject();
        dades.put("url", url);
        notifyListeners(ESDEVENIMENT, dades, false);
    }

    /**
     * L'enllaç net (https://socdepoble.org + camí + consulta, sense fragment), o null si no
     * és nostre: esquema https, host exacte, sense usuari ni port, el camí d'un dels quatre
     * eixos (sol o amb «/» darrere) sense «..», «//», «\», separadors codificats ni caràcters
     * de control, i MAX_CARACTERS com a molt.
     */
    static String enllacNet(Uri uri) {
        if (uri == null || !ESQUEMA.equalsIgnoreCase(uri.getScheme())) return null;
        String host = uri.getHost();
        if (host == null || !HOST.equals(host.toLowerCase(Locale.ROOT))) return null;
        if (uri.getPort() != -1 || uri.getEncodedUserInfo() != null) return null;
        String cami = uri.getPath();
        String camiCodificat = uri.getEncodedPath();
        if (cami == null || camiCodificat == null || !esDUnEix(cami)) return null;
        if (cami.contains("..") || cami.contains("//") || cami.contains("\\") || teControls(cami)) return null;
        if (CODIFICATS.matcher(camiCodificat).find()) return null;
        String consulta = uri.getEncodedQuery();
        String net = "https://" + HOST + camiCodificat + (consulta == null ? "" : "?" + consulta);
        if (net.length() > MAX_CARACTERS || teControlsOEspais(net)) return null;
        return net;
    }

    private static boolean esDUnEix(String cami) {
        for (String arrel : ARRELS) {
            if (cami.equals(arrel) || cami.startsWith(arrel + "/")) return true;
        }
        return false;
    }

    private static boolean teControls(String text) {
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (c < 0x20 || c == 0x7f) return true;
        }
        return false;
    }

    private static boolean teControlsOEspais(String text) {
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (c <= 0x20 || c == 0x7f) return true;
        }
        return false;
    }
}

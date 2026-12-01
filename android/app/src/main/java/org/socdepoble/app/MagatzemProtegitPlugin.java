package org.socdepoble.app;

import android.util.AtomicFile;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.json.JSONException;

/* Onada v1.2.30 (build 33, Carril 1, T2.3) · El magatzem natiu protegit de l'estat de l'OTA
   (src/natiu/magatzemOtaProtegit.js; tooling/ota/contract.capawesome.v2.json, «restoration»).
   · llig({ claus }) → { valors: { clau: text | null } } · només les claus de CLAUS;
   · desa({ clau, valor }) → { desat: true } · valor text (≤ 16 KiB) o null per a esborrar-la.
   Cada clau és un fitxer de noBackupFilesDir/sdp-ota (privat de l'App i fora d'Auto Backup: un
   diari restaurat en un altre telèfon parlaria d'un paquet que no hi és) escrit amb AtomicFile, que
   escriu a un fitxer nou, fa fsync i el renomena: un tall de corrent deixa l'anterior o el nou, mai
   mig. Els mètodes són síncrons dins del fil del connector, de manera que les escriptures d'un mateix
   procés no es creuen (un sol escriptor). Cap permís nou i res a la consola. */
@CapacitorPlugin(name = "MagatzemProtegit")
public class MagatzemProtegitPlugin extends Plugin {

    static final List<String> CLAUS = Collections.unmodifiableList(Arrays.asList(
        "sdp.ota.estat.v2", "sdp.ota.marca.v1", "sdp.ota.fallades-baixada.v1"));
    static final int MIDA_MAXIMA = 16384;
    private static final Map<String, String> FITXERS = new HashMap<>();
    static {
        FITXERS.put("sdp.ota.estat.v2", "estat-v2.json");
        FITXERS.put("sdp.ota.marca.v1", "marca-v1.json");
        FITXERS.put("sdp.ota.fallades-baixada.v1", "fallades-baixada-v1.json");
    }

    private File carpeta() throws IOException {
        File dir = new File(getContext().getNoBackupFilesDir(), "sdp-ota");
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("sense carpeta");
        return dir;
    }

    private AtomicFile fitxer(String clau) throws IOException {
        return new AtomicFile(new File(carpeta(), FITXERS.get(clau)));
    }

    @PluginMethod
    public synchronized void llig(PluginCall call) {
        JSArray claus = call.getArray("claus");
        if (claus == null) { call.reject("claus"); return; }
        JSObject valors = new JSObject();
        try {
            for (int i = 0; i < claus.length(); i++) {
                String clau = claus.getString(i);
                if (!CLAUS.contains(clau)) { call.reject("clau"); return; }
                String valor = null;
                try {
                    byte[] bytes = fitxer(clau).readFully();
                    if (bytes.length > MIDA_MAXIMA) { call.reject("mida"); return; }
                    valor = new String(bytes, StandardCharsets.UTF_8);
                } catch (FileNotFoundException absent) {
                    valor = null;
                }
                valors.put(clau, valor == null ? JSObject.NULL : valor);
            }
        } catch (IOException | JSONException e) {
            call.reject("lectura");
            return;
        }
        JSObject resposta = new JSObject();
        resposta.put("valors", valors);
        call.resolve(resposta);
    }

    @PluginMethod
    public synchronized void desa(PluginCall call) {
        String clau = call.getString("clau");
        if (clau == null || !CLAUS.contains(clau)) { call.reject("clau"); return; }
        Object brut = call.getData().opt("valor");
        try {
            AtomicFile desti = fitxer(clau);
            if (brut == null || brut == JSObject.NULL) {
                desti.delete();
            } else {
                if (!(brut instanceof String)) { call.reject("valor"); return; }
                byte[] bytes = ((String) brut).getBytes(StandardCharsets.UTF_8);
                if (bytes.length > MIDA_MAXIMA) { call.reject("mida"); return; }
                FileOutputStream eixida = desti.startWrite();
                try {
                    eixida.write(bytes);
                    desti.finishWrite(eixida);
                } catch (IOException e) {
                    desti.failWrite(eixida);
                    throw e;
                }
            }
        } catch (IOException e) {
            call.reject("escriptura");
            return;
        }
        JSObject resposta = new JSObject();
        resposta.put("desat", true);
        call.resolve(resposta);
    }
}

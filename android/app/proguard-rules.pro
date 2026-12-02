# S17 · Prepared for a controlled R8 trial. Release minifyEnabled remains false.
# Library consumer rules remain additive; do not replace them with this file.
# Capacitor reads annotations and JS bridge method names through reflection.
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod

# Capacitor 8.5.3 reads these annotation interfaces at runtime (PluginHandle /
# Plugin). Keeping annotation attributes alone does not keep their definitions
# in R8 full mode. Finite backport of upstream Capacitor PR #8646; no SDK bump.
-keep @interface com.getcapacitor.annotation.CapacitorPlugin { *; }
-keep @interface com.getcapacitor.annotation.Permission { *; }
-keep @interface com.getcapacitor.annotation.PermissionCallback { *; }
-keep @interface com.getcapacitor.annotation.ActivityCallback { *; }
-keep @interface com.getcapacitor.PluginMethod { *; }
-keep @interface com.getcapacitor.NativePlugin { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# App plugins are explicitly registered before BridgeActivity.onCreate.
# Preserve both constructors and bridge names, including the two build-33 plugins.
-keep class org.socdepoble.app.CompartirNatiuPlugin { *; }
-keep class org.socdepoble.app.EnrereNatiuPlugin { *; }
-keep class org.socdepoble.app.CiclePushNatiuPlugin { *; }
-keep class org.socdepoble.app.OrigenInstallacioPlugin { *; }
-keep class org.socdepoble.app.EnllacEntrantPlugin { *; }
-keep class org.socdepoble.app.MagatzemProtegitPlugin { *; }

# Plugin names loaded from capacitor.plugins.json and optional reflective factory.
-keep class io.capawesome.capacitorjs.plugins.liveupdate.LiveUpdatePlugin { *; }
-keep class ee.forgr.capacitor.social.login.SocialLoginPlugin { *; }
-keep class com.capacitorjs.plugins.pushnotifications.PushNotificationsPlugin { *; }
-keep class com.capacitorjs.plugins.pushnotifications.MessagingService { *; }
# Firebase component discovery stores this registrar by name in manifest metadata.
-keep class com.google.firebase.messaging.FirebaseMessagingRegistrar { *; }

# Capacitor and SocialLogin/Google Sign-In also contribute consumer rules.
# Their exact installed inputs are pinned in KIT_S17; a release trial is pending.
# No blanket -dontwarn/-ignorewarnings: unresolved classes must remain visible.

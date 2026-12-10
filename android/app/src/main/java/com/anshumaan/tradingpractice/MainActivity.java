package com.anshumaan.tradingpractice;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.core.content.FileProvider;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import org.json.JSONObject;
import androidx.core.content.ContextCompat;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import androidx.webkit.WebSettingsCompat;
import java.util.Collections;

import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/*
 * Trading Interview Practice, packed into the app. Pages load from a fixed https address inside the app
 * (appassets.androidplatform.net), so saved progress (localStorage, IndexedDB) belongs to the same origin in every
 * version and survives updates installed over the old app.
 */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String PAYWALL_HOST = BuildConfig.PAYWALL_HOST;
    private static final String REMOTE_ORIGIN = "https://" + PAYWALL_HOST;
    private static final String START = BuildConfig.REMOTE_PAYWALL ? "https://" + PAYWALL_HOST + "/" : "https://" + HOST + "/assets/landing/index.html";
    private static final int REQ_FILES = 1, REQ_SAVE = 2;

    private WebView web;
    private ValueCallback<Uri[]> fileCallback;
    private Uri photoUri;
    private String pendingData;
    private boolean googleSignInPending;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        nightMask = getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK;
        // Prevent screenshots, screen recording, casting to non-secure displays,
        // and recent-app snapshots of all OrbiTrading screens.
        getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE);
        web = new WebView(this);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        // The payment screen is server-controlled; never reuse stale cached UI after a release.
        if (BuildConfig.REMOTE_PAYWALL) s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        if (BuildConfig.REMOTE_PAYWALL && WebViewFeature.isFeatureSupported(WebViewFeature.PAYMENT_REQUEST)) {
            WebSettingsCompat.setPaymentRequestEnabled(s, true);
        }
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(Math.round(getResources().getConfiguration().fontScale * 100));

        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .setDomain(HOST)
                .addPathHandler("/assets/", new AssetHandler())
                .build();

        web.setBackgroundColor(android.graphics.Color.rgb(23,24,32));
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                if (BuildConfig.REMOTE_PAYWALL) return null;
                return loader.shouldInterceptRequest(req.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                // Stripe uses cross-origin frames; never give them a native bridge or launch them as top-level pages.
                if (BuildConfig.REMOTE_PAYWALL && !req.isForMainFrame()) return !"https".equals(u.getScheme());
                if (BuildConfig.REMOTE_PAYWALL ? trusted(u, PAYWALL_HOST) : trusted(u, HOST)) return false;
                if (!"https".equals(u.getScheme()) && !"http".equals(u.getScheme()) && !"mailto".equals(u.getScheme())) return true;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException e) { /* nothing to open it with */ }
                return true;
            }
            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                if (BuildConfig.REMOTE_PAYWALL && !trusted(Uri.parse(url), PAYWALL_HOST)) {
                    view.stopLoading();
                    view.loadUrl(START);
                }
            }
            @Override
            public void onPageFinished(WebView view, String url) { sendInsets(); }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = cb;
                return openChooser(params);
            }
        });

        if (BuildConfig.REMOTE_PAYWALL) {
            // Do not expose addJavascriptInterface to third-party payment iframes.
            if (!installScopedBridge()) {
                android.widget.TextView notice = new android.widget.TextView(this);
                notice.setText("Update Android System WebView and Chrome to use OrbiTrading.");
                notice.setPadding(32,64,32,32);
                setContentView(notice);
                return;
            }
        } else web.addJavascriptInterface(new Bridge(), "WBAndroid");
        edgeAll();
        // After a light/dark switch the activity is recreated; reopen the same trusted page instead of the start page.
        String back = state == null ? null : state.getString(KEY_URL);
        if (BuildConfig.REMOTE_PAYWALL && back != null && trusted(Uri.parse(back), PAYWALL_HOST)) web.loadUrl(back);
        else if (BuildConfig.REMOTE_PAYWALL || state == null || web.restoreState(state) == null) web.loadUrl(START);
    }

    private static boolean trusted(Uri uri, String host) {
        return uri != null && "https".equals(uri.getScheme()) && host.equals(uri.getHost())
            && (uri.getPort() == -1 || uri.getPort() == 443) && uri.getUserInfo() == null;
    }

    private boolean installScopedBridge() {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)
                || !WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) return false;
        final Bridge bridge = new Bridge();
        WebViewCompat.addWebMessageListener(web, "OrbiNative", Collections.singleton(REMOTE_ORIGIN),
            (view, message, sourceOrigin, isMainFrame, replyProxy) -> {
                if (!isMainFrame || !trusted(sourceOrigin, PAYWALL_HOST)) return;
                try {
                    String raw = message.getData();
                    if (raw == null || raw.length() > 16 * 1024 * 1024) return;
                    JSONObject d = new JSONObject(raw);
                    switch (d.optString("method")) {
                        case "googleSignIn": bridge.googleSignIn(); break;
                        case "saveFile": bridge.saveFile(d.optString("name", "orbitrading-backup.json"), d.optString("data")); break;
                        case "setBars": case "setEdge": bridge.setBars(d.optBoolean("value")); break;
                        case "openWalletCheckout":
                            Uri checkoutUri = Uri.parse(d.optString("url", ""));
                            if (!"https".equals(checkoutUri.getScheme()) || !"checkout.stripe.com".equals(checkoutUri.getHost()) || checkoutUri.getUserInfo() != null || (checkoutUri.getPort() != -1 && checkoutUri.getPort() != 443) || checkoutUri.getPath() == null || !checkoutUri.getPath().startsWith("/c/pay/")) break;
                            runOnUiThread(() -> {
                                try { startActivity(new Intent(Intent.ACTION_VIEW, checkoutUri)); }
                                catch (ActivityNotFoundException ignored) { Toast.makeText(this, "No browser available", Toast.LENGTH_LONG).show(); }
                            });
                            break;
                        case "openMicrosoftBrowser":
                            runOnUiThread(() -> {
                                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(REMOTE_ORIGIN + "/workspace/?start_microsoft=1"))); }
                                catch (ActivityNotFoundException ignored) { Toast.makeText(this, "No browser available", Toast.LENGTH_LONG).show(); }
                            });
                            break;
                        case "openBillingBrowser":
                            runOnUiThread(() -> {
                                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(REMOTE_ORIGIN + "/workspace/"))); }
                                catch (ActivityNotFoundException ignored) { Toast.makeText(this, "No browser available", Toast.LENGTH_LONG).show(); }
                            });
                            break;
                    }
                } catch (Exception ignored) { /* Ignore malformed messages. */ }
            });
        String script = "(function(){if(window.top!==window||!window.OrbiNative)return;"
            + "const post=(method,args={})=>window.OrbiNative.postMessage(JSON.stringify({method,...args}));"
            + "window.WBAndroid=Object.freeze({googleSignIn:()=>post('googleSignIn'),saveFile:(name,data)=>post('saveFile',{name,data}),"
            + "setBars:value=>post('setBars',{value}),setEdge:value=>post('setEdge',{value}),openMicrosoftBrowser:()=>post('openMicrosoftBrowser'),openBillingBrowser:()=>post('openBillingBrowser'),openWalletCheckout:url=>post('openWalletCheckout',{url})});})();";
        WebViewCompat.addDocumentStartJavaScript(web, script, Collections.singleton(REMOTE_ORIGIN));
        return true;
    }

    /* Files (backups, question packs); the camera is offered too when a page asks for images. */
    private boolean openChooser(WebChromeClient.FileChooserParams params) {
        Intent pick = params.createIntent();
        pick.addCategory(Intent.CATEGORY_OPENABLE);
        if (params.getMode() == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE) pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        List<Intent> extra = new ArrayList<>();
        photoUri = null;
        String[] types = params.getAcceptTypes();
        boolean images = types == null || types.length == 0;
        if (types != null) for (String t : types) if (t == null || t.isEmpty() || t.startsWith("image")) images = true;
        if (images) {
            try {
                File dir = new File(getCacheDir(), "photos");
                if (!dir.exists()) dir.mkdirs();
                File f = File.createTempFile("photo", ".jpg", dir);
                photoUri = FileProvider.getUriForFile(this, "com.anshumaan.tradingpractice.files", f);
                Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                cam.putExtra(MediaStore.EXTRA_OUTPUT, photoUri);
                cam.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                if (cam.resolveActivity(getPackageManager()) != null) extra.add(cam);
            } catch (IOException e) { photoUri = null; }
        }
        Intent chooser;
        if (params.isCaptureEnabled() && !extra.isEmpty()) chooser = extra.get(0);
        else {
            chooser = Intent.createChooser(pick, null);
            if (!extra.isEmpty()) chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, extra.toArray(new Intent[0]));
        }
        try { startActivityForResult(chooser, REQ_FILES); return true; }
        catch (ActivityNotFoundException e) { fileCallback = null; return false; }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req == REQ_FILES) {
            Uri[] out = null;
            if (res == RESULT_OK) {
                if (data != null && data.getClipData() != null) {
                    int n = data.getClipData().getItemCount();
                    out = new Uri[n];
                    for (int i = 0; i < n; i++) out[i] = data.getClipData().getItemAt(i).getUri();
                } else if (data != null && data.getData() != null) out = new Uri[]{data.getData()};
                else if (photoUri != null) out = new Uri[]{photoUri};
            }
            if (fileCallback != null) fileCallback.onReceiveValue(out);
            fileCallback = null;
            return;
        }
        if (req == REQ_SAVE) {
            String d = pendingData;
            pendingData = null;
            if (res != RESULT_OK || data == null || data.getData() == null || d == null) return;
            try (OutputStream o = getContentResolver().openOutputStream(data.getData())) {
                if (o == null) throw new java.io.IOException("No output stream");
                o.write(d.getBytes(StandardCharsets.UTF_8));
                toastWeb("Backup saved");
            } catch (Exception e) {
                toastWeb("Couldn't save the backup");
            }
            return;
        }
        super.onActivityResult(req, res, data);
    }

    private void toastWeb(String msg) {
        web.evaluateJavascript("window.wbToast&&window.wbToast(" + org.json.JSONObject.quote(msg) + ")", null);
    }

    /* Export Backup: the page hands over the JSON, and Android asks where to save it. */
    private class Bridge {
        @JavascriptInterface
        public void saveFile(final String name, final String data) {
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                if (pendingData != null) {
                    Toast.makeText(MainActivity.this, "Finish the current backup export first", Toast.LENGTH_SHORT).show();
                    return;
                }
                pendingData = data;
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("application/json");
                i.putExtra(Intent.EXTRA_TITLE, name);
                try { startActivityForResult(i, REQ_SAVE); }
                catch (ActivityNotFoundException e) { pendingData = null; Toast.makeText(MainActivity.this, "No app can save files", Toast.LENGTH_LONG).show(); }
            });
        }

        /* Google sign-in (27 Nov): Google blocks its sign-in page inside a WebView, so Android's own account picker
           (Credential Manager) gets a Google ID token and hands it to the page, which signs in to Firebase with it. */
        /* sign-in screens (27 Nov): the navy backdrop runs edge to edge, behind the status and button bars */
        @JavascriptInterface
        public void setBars(boolean light) { runOnUiThread(() -> bars(light)); }
        @JavascriptInterface
        public void setEdge(boolean on) { runOnUiThread(() -> bars(on)); }

        @JavascriptInterface
        public void googleSignIn() {
            runOnUiThread(() -> {
                if (googleSignInPending || isFinishing() || isDestroyed()) return;
                googleSignInPending = true;
                try {
                    GetSignInWithGoogleOption opt = new GetSignInWithGoogleOption.Builder(WEB_CLIENT_ID).build();
                    GetCredentialRequest req = new GetCredentialRequest.Builder().addCredentialOption(opt).build();
                    CredentialManager.create(MainActivity.this).getCredentialAsync(MainActivity.this, req, null, ContextCompat.getMainExecutor(MainActivity.this),
                        new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                            @Override public void onResult(GetCredentialResponse r) {
                                googleSignInPending = false;
                                if (isFinishing() || isDestroyed()) return;
                                try {
                                    Credential c = r.getCredential();
                                    if (c instanceof CustomCredential && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) {
                                        String tok = GoogleIdTokenCredential.createFrom(c.getData()).getIdToken();
                                        toPage("wbGoogleIdToken", tok);
                                    } else toPage("wbGoogleError", "Google sign-in didn't return an account.");
                                } catch (RuntimeException e) {
                                    toPage("wbGoogleError", "Google sign-in returned an invalid account. Please try again.");
                                }
                            }
                            @Override public void onError(GetCredentialException e) {
                                googleSignInPending = false;
                                if (isFinishing() || isDestroyed()) return;
                                toPage("wbGoogleError", e instanceof GetCredentialCancellationException ? "" : "Google sign-in failed. Check you have a Google account on this phone, or use email.");
                            }
                        });
                } catch (RuntimeException e) {
                    googleSignInPending = false;
                    toPage("wbGoogleError", "Google sign-in could not start. Please try again or use email.");
                }
            });
        }
    }

    private static final String WEB_CLIENT_ID = "671680895091-olrct43e9ui7sc9o27qd0278t8v420tc.apps.googleusercontent.com";

    private void toPage(String fn, String arg) {
        final String js = "window." + fn + "&&window." + fn + "(" + JSONObject.quote(arg) + ")";
        runOnUiThread(() -> { if (!BuildConfig.REMOTE_PAYWALL || trusted(Uri.parse(web.getUrl() == null ? "" : web.getUrl()), PAYWALL_HOST)) web.evaluateJavascript(js, null); });
    }

    /* Serves the packed site from assets/site with the right content types (.wasm for the C++ compiler and Python). */
    /* edge to edge everywhere (27 Nov): the page draws behind the status and button bars; the bars are see-through
       and the page gets their heights as --sat / --sab. The page picks light or dark bar icons (setBars). */
    private boolean lightIcons = true;
    private int nightMask;
    private static final String KEY_URL = "orbi-url";
    private void edgeAll() {
        android.view.Window w = getWindow();
        w.setStatusBarColor(android.graphics.Color.TRANSPARENT); w.setNavigationBarColor(android.graphics.Color.TRANSPARENT);
        if (android.os.Build.VERSION.SDK_INT >= 29) { w.setStatusBarContrastEnforced(false); w.setNavigationBarContrastEnforced(false); }
        if (android.os.Build.VERSION.SDK_INT >= 28) w.getAttributes().layoutInDisplayCutoutMode = android.view.WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        flags();
        w.getDecorView().setOnApplyWindowInsetsListener((v, in) -> { web.post(this::sendInsets); return v.onApplyWindowInsets(in); });
    }
    private void flags() {
        int f = View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;
        if (!lightIcons) f |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | (android.os.Build.VERSION.SDK_INT >= 26 ? View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0);
        getWindow().getDecorView().setSystemUiVisibility(f);
    }
    private void bars(boolean light) { lightIcons = light; flags(); sendInsets(); }
    /* the bars' heights, in CSS pixels */
    private void sendInsets() {
        android.view.WindowInsets in = getWindow().getDecorView().getRootWindowInsets(); if (in == null || web == null) return;
        float dp = getResources().getDisplayMetrics().density;
        int top = Math.max(in.getStableInsetTop(), in.getSystemWindowInsetTop());
        int bottom = in.getStableInsetBottom();
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            android.graphics.Insets safe = in.getInsetsIgnoringVisibility(android.view.WindowInsets.Type.systemBars() | android.view.WindowInsets.Type.displayCutout());
            top = safe.top; bottom = safe.bottom;
        } else if (android.os.Build.VERSION.SDK_INT >= 28 && in.getDisplayCutout() != null) {
            top = Math.max(top, in.getDisplayCutout().getSafeInsetTop());
            bottom = Math.max(bottom, in.getDisplayCutout().getSafeInsetBottom());
        }
        web.evaluateJavascript("document.documentElement.style.setProperty('--sat','" + Math.ceil(top / dp) + "px');"
            + "document.documentElement.style.setProperty('--sab','" + Math.ceil(bottom / dp) + "px')", null);
    }

    private class AssetHandler implements WebViewAssetLoader.PathHandler {
        @Override
        public WebResourceResponse handle(String path) {
            try {
                String file = path.isEmpty() ? "index.html" : path.endsWith("/") ? path + "index.html" : path;
                InputStream in = getAssets().open("site/" + file);
                return new WebResourceResponse(mime(file), mime(file).startsWith("text") || mime(file).endsWith("json") || mime(file).endsWith("javascript") ? "utf-8" : null, in);
            } catch (IOException e) {
                return null;
            }
        }
    }

    private static String mime(String p) {
        String l = p.toLowerCase();
        if (l.endsWith(".html") || l.isEmpty()) return "text/html";
        if (l.endsWith(".js") || l.endsWith(".mjs")) return "text/javascript";
        if (l.endsWith(".css")) return "text/css";
        if (l.endsWith(".json") || l.endsWith(".webmanifest")) return "application/json";
        if (l.endsWith(".png")) return "image/png";
        if (l.endsWith(".svg")) return "image/svg+xml";
        if (l.endsWith(".woff2")) return "font/woff2";
        if (l.endsWith(".wasm")) return "application/wasm";
        if (l.endsWith(".jpg") || l.endsWith(".jpeg")) return "image/jpeg";
        if (l.endsWith(".md")) return "text/plain";
        return "application/octet-stream";
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
        String url = web.getUrl();
        if (BuildConfig.REMOTE_PAYWALL && url != null && trusted(Uri.parse(url), PAYWALL_HOST)) out.putString(KEY_URL, url);
    }

    /* System dark mode (10 Dec): the WebView takes prefers-color-scheme from the activity theme, so a
       light/dark switch while the app is open needs the activity rebuilt with the values-night theme. */
    @Override
    public void onConfigurationChanged(android.content.res.Configuration c) {
        super.onConfigurationChanged(c);
        int night = c.uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK;
        if (night != nightMask) { nightMask = night; recreate(); }
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        if (BuildConfig.REMOTE_PAYWALL && web.getUrl() != null && trusted(Uri.parse(web.getUrl()), PAYWALL_HOST))
            web.evaluateJavascript("window.dispatchEvent(new Event('orbi-app-resume'))", null);
    }
}

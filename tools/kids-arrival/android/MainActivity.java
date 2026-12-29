package org.championlife.kids;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.webkit.WebMessage;
import android.webkit.WebMessagePort;
import android.webkit.WebView;
import android.webkit.WebResourceRequest;
import org.json.JSONException;
import org.json.JSONObject;

/** A TEST app pinned to one Netlify draft. Only the parent page gets a message port. */
public final class MainActivity extends Activity {
    private static final String ORIGIN = Preview.ORIGIN;
    private static final String FAMILY = "/classroom-check-in.html";
    private WebView web;
    private WebMessagePort device;
    private SharedPreferences settings;
    private boolean awaitingSettings;
    private boolean consent;
    private JSONObject tap;

    private boolean familyPage(String url) {
        if (url == null || !url.startsWith(ORIGIN + "/")) return false;
        String path = Uri.parse(url).getPath();
        return FAMILY.equals(path) || "/classroom-check-in".equals(path) || "/classroom-check-in/".equals(path);
    }

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        settings = getSharedPreferences("arrival-opt-in", MODE_PRIVATE);
        web = new WebView(this);
        setContentView(web);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.setWebViewClient(new Preview.Client(this) {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !request.getUrl().toString().startsWith(ORIGIN + "/");
            }
            @Override public void onPageStarted(WebView view, String url, android.graphics.Bitmap icon) {
                disconnect();
            }
            @Override public void onPageFinished(WebView view, String url) {
                if (!familyPage(url) || !url.equals(web.getUrl()) || device != null) return;
                WebMessagePort[] ports = web.createWebMessageChannel();
                device = ports[0];
                device.setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
                    @Override public void onMessage(WebMessagePort from, WebMessage message) {
                        if (from == device && familyPage(web.getUrl())) receive(message.getData());
                    }
                });
                web.postWebMessage(new WebMessage("kids-arrival-1", new WebMessagePort[]{ports[1]}), Uri.parse(ORIGIN));
            }
        });
        open(getIntent());
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (intent.hasExtra("session")) open(intent);
    }

    private void open(Intent intent) {
        String url = ORIGIN + FAMILY;
        String owner = intent.getStringExtra("owner");
        String org = intent.getStringExtra("organization");
        // Never treat a launch as permission to see or check in a family.
        if (owner != null && owner.equals(settings.getString("owner", null))
                && org != null && org.equals(settings.getString("organization", null))) {
            try {
                tap = new JSONObject().put("owner", owner).put("organization", org)
                    .put("session", intent.getStringExtra("session"));
                url += "?organization=" + Uri.encode(org);
            } catch (JSONException ignored) { tap = null; }
        }
        setIntent(new Intent());
        disconnect();
        web.loadUrl(url);
    }

    private void disconnect() {
        if (device != null) device.close();
        device = null;
    }

    private void send(String type, String detail) {
        if (device == null) return;
        try {
            JSONObject message = new JSONObject().put("type", type).put("detail", detail)
                .put("owner", settings.getString("owner", null))
                .put("organization", settings.getString("organization", null));
            if ("ready".equals(type)) message.put("tap", tap);
            device.postMessage(new WebMessage(message.toString()));
        } catch (JSONException ignored) { disconnect(); }
    }

    private boolean granted(String permission) {
        return checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED;
    }

    private void ask(int stage) {
        if (!granted(Manifest.permission.ACCESS_FINE_LOCATION)) {
            if (stage == 0) requestPermissions(new String[]{Manifest.permission.ACCESS_COARSE_LOCATION,
                Manifest.permission.ACCESS_FINE_LOCATION}, 1);
            else send("error", "Allow precise location to use arrival alerts.");
        } else if (Build.VERSION.SDK_INT >= 33 && !granted(Manifest.permission.POST_NOTIFICATIONS)) {
            if (stage < 2) requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 2);
            else send("error", "Allow notifications in Settings to use arrival alerts.");
        } else if (!granted(Manifest.permission.ACCESS_BACKGROUND_LOCATION)) {
            if (stage >= 3) {
                send("error", "Allow location all the time to get alerts when the app is closed.");
            } else if (Build.VERSION.SDK_INT == 29) {
                requestPermissions(new String[]{Manifest.permission.ACCESS_BACKGROUND_LOCATION}, 3);
            } else {
                new AlertDialog.Builder(this).setTitle("Arrival alerts")
                    .setMessage("In Permissions, choose Location, then Allow all the time. Android checks when you arrive, even while this app is closed. Your location stays on the phone.")
                    .setNegativeButton("Not now", (d,w) -> send("off", null))
                    .setOnCancelListener(d -> send("off", null))
                    .setPositiveButton("Open settings", (d,w) -> {
                        awaitingSettings = true;
                        startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
                    }).show();
            }
        } else {
            consent = true;
            send("permitted", null);
        }
    }

    @Override public void onRequestPermissionsResult(int id, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(id, permissions, results);
        ask(id);
    }
    @Override protected void onResume() {
        super.onResume();
        if (awaitingSettings) { awaitingSettings = false; ask(3); }
    }

    private void disable() {
        tap = null;
        consent = false;
        settings.edit().clear().commit();
        ArrivalAlerts.clear(this);
    }

    private void receive(String text) {
        try {
            JSONObject request = new JSONObject(text);
            switch (request.getString("type")) {
                case "connect": send("ready", null); break;
                case "enable": ask(0); break;
                case "clear": disable(); send("off", null); break;
                case "opened": tap = null; break;
                case "sync":
                    JSONObject plan = request.getJSONObject("plan");
                    if (!consent && (!plan.getString("owner").equals(settings.getString("owner", null))
                            || !plan.getString("organization").equals(settings.getString("organization", null)))) {
                        send("error", "Choose Turn on arrival alerts to get reminders.");
                        break;
                    }
                    consent = false;
                    if (!getSystemService(LocationManager.class).isLocationEnabled()) {
                        disable();
                        send("error", "Turn on Location in Android settings and try again.");
                        break;
                    }
                    ArrivalAlerts.sync(this, plan.toString());
                    settings.edit().putString("owner", plan.getString("owner"))
                        .putString("organization", plan.getString("organization")).commit();
                    send("on", null);
                    break;
            }
        } catch (Exception unavailable) {
            disable();
            send("error", "Alerts are off. Check location and notification permissions, then try again.");
        }
    }

    @Override protected void onDestroy() {
        disconnect();
        web.destroy();
        super.onDestroy();
    }
}

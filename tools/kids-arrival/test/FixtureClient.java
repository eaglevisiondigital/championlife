package org.championlife.kids;

import android.content.Context;
import android.net.LocalSocket;
import android.net.LocalSocketAddress;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.IOException;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;

/** Test APK only. The runner relays hosted assets and serves the disposable account over ADB. */
class FixtureClient extends WebViewClient {
    FixtureClient(Context context) {}

    @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        String path = request.getUrl().getEncodedPath();
        String query = request.getUrl().getEncodedQuery();
        if (request.getUrl().toString().equals("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2")) path = "/test-sdk.js";
        else if (!request.getUrl().toString().startsWith(Preview.ORIGIN + "/")) path = "";
        String type = path.endsWith(".html") ? "text/html" : path.endsWith(".css") ? "text/css"
            : path.endsWith(".js") ? "application/javascript" : "application/json";
        if (path.equals("/test-rpc") && query != null) path += "?" + query;
        if (!path.isEmpty()) try (LocalSocket socket = new LocalSocket()) {
            socket.connect(new LocalSocketAddress("kids-arrival"));
            socket.setSoTimeout(20000);
            socket.getOutputStream().write((path + "\n").getBytes(StandardCharsets.UTF_8));
            ByteArrayOutputStream response = new ByteArrayOutputStream();
            byte[] buffer = new byte[8192];
            int n;
            while ((n = socket.getInputStream().read(buffer)) != -1) response.write(buffer, 0, n);
            return new WebResourceResponse(type, "UTF-8", new ByteArrayInputStream(response.toByteArray()));
        } catch (IOException unavailable) {
            // The emulator must never fall through to a configured account or use cached test data.
        }
        return new WebResourceResponse("text/plain", "UTF-8", new ByteArrayInputStream(new byte[0]));
    }
}

package com.varunchopra.fourfoldchess;

import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import java.util.HashMap;
import java.util.Map;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(UpdaterPlugin.class);
        super.onCreate(savedInstanceState);
        // The phone's font size setting enlarges the game's text too. Past 130% the buttons no longer fit small screens.
        WebSettings settings = bridge.getWebView().getSettings();
        settings.setTextZoom(Math.min(settings.getTextZoom(), 130));
        // Mark the game's own pages as cross-origin isolated, so the WebView gives them shared memory,
        // which the Fairy-Stockfish engine needs. Without it the game uses its built-in engine.
        bridge.setWebViewClient(new BridgeWebViewClient(bridge) {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                WebResourceResponse response = super.shouldInterceptRequest(view, request);
                if (response != null) {
                    Map<String, String> headers = response.getResponseHeaders() == null ? new HashMap<>() : new HashMap<>(response.getResponseHeaders());
                    headers.put("Cross-Origin-Opener-Policy", "same-origin");
                    headers.put("Cross-Origin-Embedder-Policy", "require-corp");
                    response.setResponseHeaders(headers);
                }
                return response;
            }
        });
    }
}

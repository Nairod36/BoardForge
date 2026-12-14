package org.boardforge.play;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.*;
import android.widget.FrameLayout;
import java.io.IOException;
import java.util.Arrays;

public final class GameActivity extends Activity {
    private static final String ORIGIN = "https://boardforge.duckdns.org";
    private static final String PAGE = ORIGIN + "/mobile.html";
    private WebView game;
    private PermissionRequest microphone;
    private ValueCallback<Uri[]> picker;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout frame = new FrameLayout(this);
        game = new WebView(this);
        game.setBackgroundColor(0xff11111b);
        frame.addView(game);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            frame.setOnApplyWindowInsetsListener((view, insets) -> {
                Insets bounds = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(bounds.left, bounds.top, bounds.right, bounds.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(frame);
        if (Build.VERSION.SDK_INT >= 33)
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::back);

        WebSettings settings = game.getSettings();
        settings.setUserAgentString(settings.getUserAgentString() + " BoardForgeApp/1 Android");
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setDomStorageEnabled(true);
        settings.setJavaScriptEnabled(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(game, false);

        game.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                String asset = PAGE.equals(url) ? "index.html" :
                        (ORIGIN + "/player.js").equals(url) ? "player.js" :
                        (ORIGIN + "/capture.js").equals(url) ? "capture.js" : null;
                if (asset == null) return null;
                try {
                    return new WebResourceResponse(asset.endsWith("js") ? "text/javascript" : "text/html",
                            "UTF-8", getAssets().open(asset));
                } catch (IOException error) {
                    return new WebResourceResponse("text/plain", "UTF-8", null);
                }
            }

            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (!request.isForMainFrame()) return !"https".equals(uri.getScheme());
                if (request.hasGesture() && PAGE.equals(view.getUrl()) &&
                        (uri.toString().equals(ORIGIN + "/conditions.html")
                            || uri.toString().equals(ORIGIN + "/confidentialite.html"))) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
                    catch (android.content.ActivityNotFoundException error) {
                        android.widget.Toast.makeText(GameActivity.this, uri.toString(), android.widget.Toast.LENGTH_LONG).show();
                    }
                    return true;
                }
                if (request.hasGesture() && PAGE.equals(view.getUrl()) && "boardforge-action".equals(uri.getScheme())
                        && "share".equals(uri.getHost()) && uri.getPath() != null && uri.getPath().matches("/[A-Za-z0-9_-]{4,64}")) {
                    Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain");
                    send.putExtra(Intent.EXTRA_TEXT, "BoardForge " + ORIGIN + "/?room=" + uri.getLastPathSegment());
                    startActivity(Intent.createChooser(send, "BoardForge"));
                }
                return !PAGE.equals(uri.toString());
            }

            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                frame.removeView(view);
                view.destroy();
                game = null;
                recreate();
                return true;
            }
        });
        game.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest request) {
                if (!PAGE.equals(game.getUrl()) || !ORIGIN.equals(request.getOrigin().toString().replaceAll("/$", ""))
                        || microphone != null || !Arrays.asList(request.getResources()).contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)) {
                    request.deny();
                    return;
                }
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED)
                    request.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                else {
                    microphone = request;
                    requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, 20);
                }
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest request) {
                if (microphone == request) microphone = null;
            }
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> result, FileChooserParams params) {
                if (!PAGE.equals(view.getUrl()) || picker != null) return false;
                picker = result;
                Intent choose = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("*/*").putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"audio/*", "video/*"});
                try { startActivityForResult(choose, 21); }
                catch (android.content.ActivityNotFoundException error) { result.onReceiveValue(null); picker=null; }
                return true;
            }
        });
        game.loadUrl(PAGE);
    }

    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code == 20 && microphone != null) {
            if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED && PAGE.equals(game.getUrl()))
                microphone.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
            else microphone.deny();
            microphone = null;
        }
    }
    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code == 21 && picker != null) {
            Uri item = result == RESULT_OK && data != null ? data.getData() : null;
            picker.onReceiveValue(item != null && "content".equals(item.getScheme()) ? new Uri[]{item} : null);
            picker = null;
        }
    }
    private void back() {
        if (game != null) game.evaluateJavascript("Boolean(window.boardforgeBack && window.boardforgeBack())",
                handled -> { if (!"true".equals(handled)) moveTaskToBack(true); });
    }
    @Override public void onBackPressed() { back(); }
    @Override protected void onPause() {
        if (game != null) game.onPause();
        CookieManager.getInstance().flush();
        super.onPause();
    }
    @Override protected void onResume() { super.onResume(); if (game != null) game.onResume(); }
    @Override protected void onDestroy() {
        if (picker != null) picker.onReceiveValue(null);
        if (game != null) game.destroy();
        super.onDestroy();
    }
}

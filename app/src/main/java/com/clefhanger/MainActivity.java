package com.clefhanger;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebSettings;
import android.webkit.WebView;

/**
 * The Android side of the app: a full-screen WebView showing assets/index.html, which is
 * bundled in the APK. The app has no internet permission. Data is kept in SharedPreferences.
 */
public class MainActivity extends Activity {
    private WebView web;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        // Follow the phone's font size, up to the point where the practice screen still fits
        s.setTextZoom(Math.min(s.getTextZoom(), 115));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.addJavascriptInterface(new NativeStore(), "NativeStore");
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    /** Back goes to the previous screen of the app, or leaves it from the home screen. */
    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.CH && CH.app ? CH.app.back() : false", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String handled) {
                if (!"true".equals(handled)) finish();
            }
        });
    }

    /** What the page can call as window.NativeStore. */
    private class NativeStore {
        private final SharedPreferences prefs = getSharedPreferences("clefhanger", Context.MODE_PRIVATE);

        @JavascriptInterface
        public String get(String key) {
            return prefs.getString(key, null);
        }

        @JavascriptInterface
        public void set(String key, String value) {
            prefs.edit().putString(key, value).apply();
        }

        /** Colours the system bars to match the theme. */
        @JavascriptInterface
        public void chrome(final String color, final boolean darkIcons) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    int c = Color.parseColor(color);
                    getWindow().setStatusBarColor(c);
                    getWindow().setNavigationBarColor(c);
                    web.setBackgroundColor(c);
                    int navigationIcons = 0x10; // SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR, Android 8+
                    getWindow().getDecorView().setSystemUiVisibility(
                            darkIcons ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | navigationIcons : 0);
                }
            });
        }
    }
}

package com.mirva.arrab

import android.content.Intent
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.view.View
import android.webkit.JavascriptInterface
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.getcapacitor.BridgeActivity
import org.json.JSONObject

class MainActivity : BridgeActivity() {

    @Volatile
    private var pendingSharedText: String? = null

    private inner class MirvaJsBridge {
        @JavascriptInterface
        fun consumePendingText(): String {
            val text = pendingSharedText ?: ""
            pendingSharedText = null
            return text
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.auto(Color.TRANSPARENT, Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.auto(Color.TRANSPARENT, Color.TRANSPARENT)
        )
        super.onCreate(savedInstanceState)

        // Defensively guarantee no native ActionBar ever renders above the WebView.
        supportActionBar?.hide()
        actionBar?.hide()

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.isNavigationBarContrastEnforced = false
            window.isStatusBarContrastEnforced = false
        }

        // Edge-to-edge IME handling: pad the content root strictly by IME bottom inset when visible
        // so the WebView resizes cleanly above the keyboard without double-resizing or blank voids.
        val contentRoot: View? = findViewById(android.R.id.content)
        contentRoot?.let { root ->
            ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
                val imeBottom = insets.getInsets(WindowInsetsCompat.Type.ime()).bottom
                v.setPadding(0, 0, 0, imeBottom)
                insets
            }
            ViewCompat.requestApplyInsets(root)
        }

        extractSharedText(intent)?.let { shared ->
            pendingSharedText = shared
        }

        bridge?.webView?.addJavascriptInterface(MirvaJsBridge(), "MirvaNative")

        val backCallback = object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                val webView = bridge?.webView
                if (webView == null) {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                    isEnabled = true
                    return
                }
                webView.evaluateJavascript(
                    "(function(){try{return window.__MIRVA_BACK__?Boolean(window.__MIRVA_BACK__()):false;}catch(e){return false;}})()"
                ) { result ->
                    if (result != "true") {
                        isEnabled = false
                        onBackPressedDispatcher.onBackPressed()
                        isEnabled = true
                    }
                }
            }
        }
        onBackPressedDispatcher.addCallback(this, backCallback)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)

        val shared = extractSharedText(intent) ?: return
        val webView = bridge?.webView
        if (webView != null) {
            val quoted = JSONObject.quote(shared)
            webView.post {
                webView.evaluateJavascript(
                    "window.__MIRVA_OPEN_TEXT__ && window.__MIRVA_OPEN_TEXT__($quoted);",
                    null
                )
            }
        } else {
            pendingSharedText = shared
        }
    }

    private fun extractSharedText(intent: Intent?): String? {
        if (intent?.action != Intent.ACTION_SEND) return null
        if (intent.type != "text/plain") return null
        return intent.getStringExtra(Intent.EXTRA_TEXT)?.trim()?.takeIf { it.isNotEmpty() }
    }
}

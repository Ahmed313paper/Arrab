package com.mirva.arrab

import android.content.Intent
import android.os.Bundle
import android.webkit.JavascriptInterface
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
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
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)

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

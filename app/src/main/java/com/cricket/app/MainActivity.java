package com.cricket.app;

import android.annotation.SuppressLint;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Log;
import android.view.KeyEvent;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

public class MainActivity extends AppCompatActivity {

    private static final String TAG = "CricketApp";
    private static final String VIRTUAL_HOST = "appassets.androidcache.net";
    private static final String APP_URL = "https://" + VIRTUAL_HOST + "/index.html";

    private static final int FILE_CHOOSER_REQUEST_CODE = 2001;
    private static final int NATIVE_PICKER_REQUEST_CODE = 2002;

    private WebView webView;
    private ValueCallback<Uri[]> mFilePathCallback;
    private String currentImportMode = "merge";

    public class WebAppInterface {
        @JavascriptInterface
        public boolean saveBackupToDownloads(String jsonContent, String filename) {
            return saveJsonToDownloads(jsonContent, filename);
        }

        @JavascriptInterface
        public void pickBackupFile(String mode) {
            currentImportMode = (mode != null && !mode.isEmpty()) ? mode : "merge";
            Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType("*/*");
            intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/json", "text/*"});
            try {
                startActivityForResult(Intent.createChooser(intent, "Select Cricket Backup File"), NATIVE_PICKER_REQUEST_CODE);
            } catch (ActivityNotFoundException e) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "No file browser found", Toast.LENGTH_SHORT).show());
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Open app in true full screen (hide status bar & navigation bars)
        hideSystemBars();

        webView = new WebView(this);
        webView.setBackgroundColor(0xFF0A3622);
        setContentView(webView);

        ViewCompat.setOnApplyWindowInsetsListener(webView, (v, insets) -> {
            Insets systemBars = insets.getInsets(WindowInsetsCompat.Type.systemBars());
            v.setPadding(systemBars.left, 0, systemBars.right, 0);
            return insets;
        });

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setAllowFileAccessFromFileURLs(true);
        settings.setAllowUniversalAccessFromFileURLs(true);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        webView.addJavascriptInterface(new WebAppInterface(), "Android");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (request == null || request.getUrl() == null) {
                    return null;
                }
                String host = request.getUrl().getHost();
                String scheme = request.getUrl().getScheme();
                String urlStr = request.getUrl().toString();

                boolean isVirtual = "https".equalsIgnoreCase(scheme) && VIRTUAL_HOST.equalsIgnoreCase(host);
                boolean isAsset = "file".equalsIgnoreCase(scheme) && urlStr.contains("/android_asset/");

                if (isVirtual || isAsset) {
                    String path = request.getUrl().getPath();
                    if (path != null) {
                        if (path.contains("/android_asset/")) {
                            path = path.substring(path.indexOf("/android_asset/") + "/android_asset/".length());
                        }
                        while (path.startsWith("/")) {
                            path = path.substring(1);
                        }
                        if (path.isEmpty() || path.equals("index.html")) {
                            path = "index.html";
                        }

                        try {
                            InputStream is = getAssets().open(path);
                            String mimeType = getMimeType(path);
                            Map<String, String> headers = new HashMap<>();
                            headers.put("Access-Control-Allow-Origin", "*");
                            headers.put("Access-Control-Allow-Methods", "GET, OPTIONS");
                            headers.put("Access-Control-Allow-Headers", "*");
                            return new WebResourceResponse(mimeType, "UTF-8", 200, "OK", headers, is);
                        } catch (Exception e) {
                            Log.w(TAG, "Asset not found: " + path);
                        }
                    }
                }
                return super.shouldInterceptRequest(view, request);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (request == null || request.getUrl() == null) return false;
                String url = request.getUrl().toString();
                if (url.startsWith("https://" + VIRTUAL_HOST) || url.startsWith("file:///android_asset/")) {
                    return false;
                }
                return false;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage consoleMessage) {
                Log.d(TAG, "[JS Console] " + consoleMessage.message() + " -- Line "
                        + consoleMessage.lineNumber() + " of " + consoleMessage.sourceId());
                return true;
            }

            @Override
            public boolean onShowFileChooser(WebView webView, ValueCallback<Uri[]> filePathCallback, FileChooserParams fileChooserParams) {
                if (mFilePathCallback != null) {
                    mFilePathCallback.onReceiveValue(null);
                    mFilePathCallback = null;
                }
                mFilePathCallback = filePathCallback;

                Intent intent = null;
                if (fileChooserParams != null) {
                    try {
                        intent = fileChooserParams.createIntent();
                    } catch (Exception ignored) {}
                }
                if (intent == null) {
                    intent = new Intent(Intent.ACTION_GET_CONTENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.setType("*/*");
                    intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/json", "text/*"});
                }

                try {
                    startActivityForResult(Intent.createChooser(intent, "Select Backup File"), FILE_CHOOSER_REQUEST_CODE);
                    return true;
                } catch (ActivityNotFoundException e) {
                    if (mFilePathCallback != null) {
                        mFilePathCallback.onReceiveValue(null);
                        mFilePathCallback = null;
                    }
                    Toast.makeText(MainActivity.this, "No file browser found", Toast.LENGTH_SHORT).show();
                    return false;
                }
            }
        });

        webView.loadUrl(APP_URL);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == FILE_CHOOSER_REQUEST_CODE) {
            if (mFilePathCallback != null) {
                Uri[] results = null;
                if (resultCode == RESULT_OK && data != null) {
                    if (data.getData() != null) {
                        results = new Uri[]{ data.getData() };
                    } else if (data.getClipData() != null) {
                        int count = data.getClipData().getItemCount();
                        results = new Uri[count];
                        for (int i = 0; i < count; i++) {
                            results[i] = data.getClipData().getItemAt(i).getUri();
                        }
                    }
                }
                mFilePathCallback.onReceiveValue(results);
                mFilePathCallback = null;
            }
        } else if (requestCode == NATIVE_PICKER_REQUEST_CODE) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                handleNativePickedUri(data.getData());
            }
        } else {
            super.onActivityResult(requestCode, resultCode, data);
        }
    }

    private void handleNativePickedUri(Uri uri) {
        try (InputStream is = getContentResolver().openInputStream(uri);
             BufferedReader reader = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = reader.readLine()) != null) {
                sb.append(line).append('\n');
            }
            String content = sb.toString();
            String escaped = JSONObject.quote(content);
            String modeEscaped = JSONObject.quote(currentImportMode);
            String js = "if (window.onNativeBackupFileLoaded) { window.onNativeBackupFileLoaded(" + escaped + ", " + modeEscaped + "); }";
            runOnUiThread(() -> webView.evaluateJavascript(js, null));
        } catch (Exception e) {
            Log.e(TAG, "Error reading backup file", e);
            runOnUiThread(() -> Toast.makeText(this, "Failed to read backup file: " + e.getMessage(), Toast.LENGTH_SHORT).show());
        }
    }

    public boolean saveJsonToDownloads(String jsonContent, String filename) {
        if (filename == null || filename.trim().isEmpty()) {
            filename = "cricket-backup.json";
        }
        final String finalFilename = filename;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues values = new ContentValues();
                values.put(MediaStore.MediaColumns.DISPLAY_NAME, finalFilename);
                values.put(MediaStore.MediaColumns.MIME_TYPE, "application/json");
                values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);

                ContentResolver resolver = getContentResolver();
                Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (uri != null) {
                    try (OutputStream os = resolver.openOutputStream(uri)) {
                        if (os != null) {
                            os.write(jsonContent.getBytes(StandardCharsets.UTF_8));
                            os.flush();
                        }
                    }
                    runOnUiThread(() -> Toast.makeText(this, "Backup saved to Downloads: " + finalFilename, Toast.LENGTH_LONG).show());
                    return true;
                }
            } else {
                File downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                if (!downloadsDir.exists()) {
                    downloadsDir.mkdirs();
                }
                File outFile = new File(downloadsDir, finalFilename);
                try (FileOutputStream fos = new FileOutputStream(outFile)) {
                    fos.write(jsonContent.getBytes(StandardCharsets.UTF_8));
                    fos.flush();
                }
                MediaScannerConnection.scanFile(this, new String[]{ outFile.getAbsolutePath() }, new String[]{ "application/json" }, null);
                runOnUiThread(() -> Toast.makeText(this, "Backup saved to Downloads: " + finalFilename, Toast.LENGTH_LONG).show());
                return true;
            }
        } catch (Exception e) {
            Log.e(TAG, "Failed to save backup to Downloads", e);
            runOnUiThread(() -> Toast.makeText(this, "Failed to save file: " + e.getMessage(), Toast.LENGTH_LONG).show());
            return false;
        }
        return false;
    }

    private String getMimeType(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".js") || path.endsWith(".mjs")) return "application/javascript";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".png")) return "image/png";
        if (path.endsWith(".jpg") || path.endsWith(".jpeg")) return "image/jpeg";
        if (path.endsWith(".ico")) return "image/x-icon";
        if (path.endsWith(".json")) return "application/json";
        if (path.endsWith(".woff2")) return "font/woff2";
        if (path.endsWith(".woff")) return "font/woff";
        if (path.endsWith(".ttf")) return "font/ttf";
        return "application/octet-stream";
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_BACK && webView.canGoBack()) {
            webView.goBack();
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            hideSystemBars();
        }
    }

    private void hideSystemBars() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (controller != null) {
            controller.hide(WindowInsetsCompat.Type.systemBars());
            controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        }
    }
}

package ir.cinelevel.app;

import android.Manifest;
import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/**
 * CineLevel Android shell: one WebView, the compiled PWA lives in assets/www and is
 * served from a virtual https origin so IndexedDB, WASM and the service worker behave
 * exactly like they do on the web. Everything stays on-device (no INTERNET permission).
 */
public class MainActivity extends Activity {
  private static final String HOST = "appassets.androidplatform.net";
  private static final String START_URL = "https://appassets.androidplatform.net/index.html";
  private static final int FILE_CHOOSER_REQUEST = 1001;
  private static final int STORAGE_PERMISSION_REQUEST = 1002;

  private WebView webView;
  private ValueCallback<Uri[]> filePathCallback;
  private String pendingBackupName;
  private String pendingBackupBase64;

  @Override
  protected void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);
    final Window window = getWindow();
    window.setStatusBarColor(Color.parseColor("#f2e7d3"));
    window.setNavigationBarColor(Color.parseColor("#f2e7d3"));
    if (Build.VERSION.SDK_INT >= 23) {
      int flags = window.getDecorView().getSystemUiVisibility();
      flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
      if (Build.VERSION.SDK_INT >= 26) flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
      window.getDecorView().setSystemUiVisibility(flags);
    }

    webView = new WebView(this);
    webView.setBackgroundColor(Color.parseColor("#f2e7d3"));
    final WebSettings s = webView.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setDatabaseEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setSupportZoom(false);
    s.setBuiltInZoomControls(false);
    s.setDisplayZoomControls(false);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setCacheMode(WebSettings.LOAD_DEFAULT);
    s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    s.setUserAgentString(s.getUserAgentString() + " CineLevelAndroid/1.0");

    webView.addJavascriptInterface(new AndroidBridge(), "CineLevelAndroid");

    webView.setWebViewClient(
        new WebViewClient() {
          @Override
          public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            final Uri uri = request.getUrl();
            if (uri != null && HOST.equals(uri.getHost())) {
              return serveAsset(uri.getPath());
            }
            return super.shouldInterceptRequest(view, request);
          }

          @Override
          public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            final Uri uri = request.getUrl();
            if (uri != null && HOST.equals(uri.getHost())) return false;
            try {
              startActivity(new Intent(Intent.ACTION_VIEW, uri));
            } catch (Exception ignored) {
              // No browser available; stay in the app.
            }
            return true;
          }
        });

    webView.setWebChromeClient(
        new WebChromeClient() {
          @Override
          public boolean onShowFileChooser(
              WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (filePathCallback != null) filePathCallback.onReceiveValue(null);
            filePathCallback = callback;
            final Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            final String[] accept = params != null ? params.getAcceptTypes() : null;
            String mime = "*/*";
            String chooserTitle = "انتخاب فایل";
            if (accept != null && accept.length > 0 && accept[0] != null && !accept[0].trim().isEmpty()) {
              final String a = accept[0].trim().toLowerCase();
              if (a.startsWith("image/")) {
                mime = "image/*";
                chooserTitle = "انتخاب عکس پوستر";
              } else if (a.contains("sqlite") || a.contains(".db")) {
                mime = "*/*";
                chooserTitle = "انتخاب فایل پشتیبان";
              } else {
                mime = a;
              }
            }
            intent.setType(mime);
            intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[] {"image/*", "application/x-sqlite3", "application/octet-stream"});
            if ("image/*".equals(mime)) {
              intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[] {"image/*"});
            }
            try {
              startActivityForResult(Intent.createChooser(intent, chooserTitle), FILE_CHOOSER_REQUEST);
            } catch (Exception e) {
              filePathCallback = null;
              return false;
            }
            return true;
          }
        });

    setContentView(webView);
    if (savedInstanceState == null) {
      webView.loadUrl(START_URL);
    } else {
      webView.restoreState(savedInstanceState);
    }
  }

  /** Serves a file from assets/www for the virtual origin. */
  private WebResourceResponse serveAsset(String rawPath) {
    String path = rawPath == null ? "" : rawPath;
    if (path.isEmpty() || "/".equals(path)) path = "/index.html";
    if (path.startsWith("/")) path = path.substring(1);
    if (path.contains("..") || path.contains("\\")) return notFound();

    final Map<String, String> headers = new HashMap<>();
    headers.put("Cache-Control", path.startsWith("assets/") ? "public, max-age=31536000, immutable" : "no-cache");
    headers.put("X-Content-Type-Options", "nosniff");
    headers.put("Referrer-Policy", "no-referrer");

    final String mime = mimeFor(path);
    final String encoding = needsUtf8(mime) ? "utf-8" : null;
    try {
      final InputStream stream = getAssets().open("www/" + path);
      return new WebResourceResponse(mime, encoding, 200, "OK", headers, stream);
    } catch (IOException e) {
      return new WebResourceResponse(
          "text/plain",
          "utf-8",
          404,
          "Not Found",
          headers,
          new ByteArrayInputStream("Not Found".getBytes(StandardCharsets.UTF_8)));
    }
  }

  private WebResourceResponse notFound() {
    final Map<String, String> headers = new HashMap<>();
    headers.put("Cache-Control", "no-store");
    return new WebResourceResponse(
        "text/plain",
        "utf-8",
        404,
        "Not Found",
        headers,
        new ByteArrayInputStream("Not Found".getBytes(StandardCharsets.UTF_8)));
  }

  private static boolean needsUtf8(String mime) {
    return mime.startsWith("text/")
        || mime.contains("json")
        || mime.contains("javascript")
        || mime.contains("manifest")
        || mime.contains("xml")
        || mime.contains("svg");
  }

  private static String mimeFor(String path) {
    final String lower = path.toLowerCase();
    final int dot = lower.lastIndexOf('.');
    final String ext = dot >= 0 ? lower.substring(dot + 1) : "";
    switch (ext) {
      case "html":
      case "htm":
        return "text/html";
      case "js":
      case "mjs":
        return "application/javascript";
      case "css":
        return "text/css";
      case "json":
        return "application/json";
      case "webmanifest":
        return "application/manifest+json";
      case "wasm":
        return "application/wasm";
      case "ttf":
        return "font/ttf";
      case "woff":
        return "font/woff";
      case "woff2":
        return "font/woff2";
      case "ico":
        return "image/x-icon";
      case "png":
        return "image/png";
      case "jpg":
      case "jpeg":
        return "image/jpeg";
      case "svg":
        return "image/svg+xml";
      case "webp":
        return "image/webp";
      case "sqlite":
        return "application/x-sqlite3";
      default:
        final String guessed = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
        return guessed != null ? guessed : "application/octet-stream";
    }
  }

  private class AndroidBridge {
    /** Called from the web app's "download backup" action (blob downloads don't work in WebView). */
    @JavascriptInterface
    public void saveBackup(final String filename, final String base64) {
      final String safe =
          (filename == null || filename.isEmpty())
              ? "cinelevel-backup.sqlite"
              : filename.replaceAll("[^A-Za-z0-9._-]", "_");
      runOnUiThread(
          new Runnable() {
            @Override
            public void run() {
              if (Build.VERSION.SDK_INT >= 29) {
                Toast.makeText(MainActivity.this, saveViaMediaStore(safe, base64), Toast.LENGTH_LONG).show();
              } else if (checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE)
                  != PackageManager.PERMISSION_GRANTED) {
                pendingBackupName = safe;
                pendingBackupBase64 = base64;
                requestPermissions(
                    new String[] {Manifest.permission.WRITE_EXTERNAL_STORAGE},
                    STORAGE_PERMISSION_REQUEST);
              } else {
                Toast.makeText(MainActivity.this, saveLegacy(safe, base64), Toast.LENGTH_LONG).show();
              }
            }
          });
    }
  }

  private String saveViaMediaStore(String name, String base64) {
    try {
      final byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
      final ContentValues values = new ContentValues();
      values.put(MediaStore.Downloads.DISPLAY_NAME, name);
      values.put(MediaStore.Downloads.MIME_TYPE, "application/x-sqlite3");
      values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/CineLevel");
      values.put(MediaStore.Downloads.IS_PENDING, 1);
      final Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
      if (uri == null) return "ذخیرهٔ فایل پشتیبان ناموفق بود";
      try (OutputStream os = getContentResolver().openOutputStream(uri)) {
        if (os == null) return "ذخیرهٔ فایل پشتیبان ناموفق بود";
        os.write(bytes);
      }
      values.clear();
      values.put(MediaStore.Downloads.IS_PENDING, 0);
      getContentResolver().update(uri, values, null, null);
      return "فایل پشتیبان در Downloads/CineLevel ذخیره شد";
    } catch (Exception e) {
      return "ذخیرهٔ فایل پشتیبان ناموفق بود";
    }
  }

  @SuppressWarnings("deprecation")
  private String saveLegacy(String name, String base64) {
    try {
      final byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
      final File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
      if (!dir.exists()) //noinspection ResultOfMethodCallIgnored
        dir.mkdirs();
      final File out = new File(dir, name);
      try (FileOutputStream fos = new FileOutputStream(out)) {
        fos.write(bytes);
      }
      return "فایل پشتیبان در Downloads ذخیره شد";
    } catch (Exception e) {
      return "ذخیرهٔ فایل پشتیبان ناموفق بود";
    }
  }

  @Override
  public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
    if (requestCode == STORAGE_PERMISSION_REQUEST) {
      if (pendingBackupBase64 != null) {
        final String msg;
        if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
          msg = saveLegacy(pendingBackupName, pendingBackupBase64);
        } else {
          msg = "بدون اجازهٔ حافظه نمی‌شه فایل پشتیبان ذخیره کرد";
        }
        pendingBackupName = null;
        pendingBackupBase64 = null;
        Toast.makeText(this, msg, Toast.LENGTH_LONG).show();
      }
      return;
    }
    super.onRequestPermissionsResult(requestCode, permissions, grantResults);
  }

  @Override
  protected void onActivityResult(int requestCode, int resultCode, Intent data) {
    if (requestCode == FILE_CHOOSER_REQUEST) {
      if (filePathCallback != null) {
        final Uri[] results = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
        filePathCallback.onReceiveValue(results);
        filePathCallback = null;
      }
      return;
    }
    super.onActivityResult(requestCode, resultCode, data);
  }

  @Override
  public void onBackPressed() {
    if (webView != null && webView.canGoBack()) {
      webView.goBack();
    } else {
      super.onBackPressed();
    }
  }

  @Override
  protected void onSaveInstanceState(Bundle outState) {
    super.onSaveInstanceState(outState);
    if (webView != null) webView.saveState(outState);
  }

  @Override
  protected void onDestroy() {
    if (webView != null) {
      webView.destroy();
      webView = null;
    }
    super.onDestroy();
  }
}

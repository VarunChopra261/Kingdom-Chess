package com.varunchopra.fourfoldchess;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Downloads a new version of the game and hands it to Android's installer, which asks the player to confirm.
 * Android itself refuses the file unless it is signed with the same key as the installed game.
 */
@CapacitorPlugin(name = "Updater")
public class UpdaterPlugin extends Plugin {
    private static final String RELEASES = "https://github.com/varunchopra261/kingdom-chess/releases/download/";
    private final ExecutorService worker = Executors.newSingleThreadExecutor();

    @Override
    public void load() {
        // Once a version is installed, its download is only taking up space.
        worker.execute(() -> {
            File apk = file();
            if (!apk.exists()) return;
            PackageInfo next = getContext().getPackageManager().getPackageArchiveInfo(apk.getPath(), 0);
            try {
                PackageInfo now = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
                if (next == null || next.versionCode <= now.versionCode) apk.delete();
            } catch (Exception e) {
                apk.delete();
            }
        });
    }

    @Override
    protected void handleOnDestroy() {
        worker.shutdown();
    }

    // Android 6 can't read the game's private folder during an install, so it gets the shared one.
    private File file() {
        File shared = Build.VERSION.SDK_INT < Build.VERSION_CODES.N ? getContext().getExternalCacheDir() : null;
        return new File(shared != null ? shared : getContext().getCacheDir(), "update.apk");
    }

    /** { url, sha256 }: resolves when Android's installer is on screen. Sends "progress" events: { percent }. */
    @PluginMethod
    public void install(PluginCall call) {
        String url = call.getString("url", ""), sha256 = call.getString("sha256", "");
        if (!url.toLowerCase(java.util.Locale.ROOT).startsWith(RELEASES)) {
            call.reject("Not one of our releases");
            return;
        }
        worker.execute(() -> {
            try {
                File apk = file();
                if (!apk.exists() || !sha256.equals(hash(apk))) {
                    download(url, apk);
                    if (!sha256.equals(hash(apk))) {
                        apk.delete();
                        throw new IOException("The download was damaged");
                    }
                }
                open(apk);
                call.resolve();
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()), e);
            }
        });
    }

    private void download(String url, File to) throws IOException {
        HttpURLConnection web = (HttpURLConnection) new URL(url).openConnection();
        web.setConnectTimeout(20000);
        web.setReadTimeout(30000);
        try {
            if (web.getResponseCode() != 200) throw new IOException("Download failed: " + web.getResponseCode());
            long total = web.getContentLength(), got = 0;
            int shown = -1;
            try (InputStream in = web.getInputStream(); OutputStream out = new FileOutputStream(to)) {
                byte[] part = new byte[65536];
                for (int n; (n = in.read(part)) > 0; ) {
                    out.write(part, 0, n);
                    got += n;
                    int percent = total > 0 ? (int) (got * 100 / total) : 0;
                    if (percent != shown) notifyListeners("progress", new JSObject().put("percent", shown = percent));
                }
            }
        } finally {
            web.disconnect();
        }
    }

    private static String hash(File file) throws Exception {
        MessageDigest sha = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(file)) {
            byte[] part = new byte[65536];
            for (int n; (n = in.read(part)) > 0; ) sha.update(part, 0, n);
        }
        StringBuilder hex = new StringBuilder();
        for (byte b : sha.digest()) hex.append(String.format("%02x", b));
        return hex.toString();
    }

    private void open(File apk) {
        Intent intent = new Intent(Intent.ACTION_VIEW).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
        Uri uri;
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) {
            apk.setReadable(true, false);
            uri = Uri.fromFile(apk);
        } else {
            uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
        }
        getContext().startActivity(intent.setDataAndType(uri, "application/vnd.android.package-archive"));
    }
}

package com.dlevchuk.fpvworkbench;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URI;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.function.LongSupplier;
import java.util.regex.Pattern;

final class UpdateAssets {
    static final String ROOT = "https://github.com/dlevchuk/fpv-workbench/releases/download/";
    static final long APK_MAX = 64L * 1024 * 1024;
    static final int HASH_MAX = 8192;
    private static final Pattern TAG = Pattern.compile("v[0-9]{1,9}\\.[0-9]{1,9}\\.[0-9]{1,9}(?:-[A-Za-z0-9]+(?:[.-][A-Za-z0-9]+)*)?");
    private static final Pattern SHA_LINE = Pattern.compile("([0-9A-Fa-f]{64}) [ *]([A-Za-z0-9_.-]+)");

    private UpdateAssets() {}

    static String apkName(String tag) {
        if (tag == null || tag.length() > 80 || !TAG.matcher(tag).matches()) {
            throw new IllegalArgumentException("Invalid version tag");
        }
        return "fpv-workbench-" + tag.substring(1) + "-android.apk";
    }

    static URI asset(String tag, boolean checksum) {
        String apk = apkName(tag);
        return URI.create(ROOT + tag + "/" + (checksum ? "SHA256SUMS" : apk));
    }

    static URI redirect(String location) throws IOException {
        try {
            URI uri = URI.create(location);
            String host = uri.getHost();
            if (!"https".equals(uri.getScheme()) || uri.getPort() != -1 || uri.getUserInfo() != null
                    || uri.getFragment() != null || !("release-assets.githubusercontent.com".equals(host)
                    || "objects.githubusercontent.com".equals(host))
                    || uri.getRawPath() == null || !uri.getRawPath().startsWith("/github-production-release-asset/")) {
                throw new IOException("Untrusted release redirect");
            }
            return uri;
        } catch (IllegalArgumentException | NullPointerException error) {
            throw new IOException("Invalid release redirect");
        }
    }

    static byte[] checksum(String listing, String filename) throws IOException {
        byte[] digest = null;
        for (String line : listing.split("\\r?\\n")) {
            if (line.isEmpty()) continue;
            var match = SHA_LINE.matcher(line);
            if (!match.matches()) throw new IOException("Invalid checksum file");
            if (!filename.equals(match.group(2))) continue;
            if (digest != null) throw new IOException("Duplicate checksum");
            String hex = match.group(1);
            digest = new byte[32];
            for (int i = 0; i < digest.length; i++) {
                digest[i] = (byte) Integer.parseInt(hex.substring(i * 2, i * 2 + 2), 16);
            }
        }
        if (digest == null) throw new IOException("Missing checksum");
        return digest;
    }

    static long transfer(InputStream input, OutputStream output, long limit, long deadline,
            LongSupplier clock, MessageDigest digest) throws IOException {
        byte[] buffer = new byte[16384];
        long total = 0;
        while (true) {
            if (clock.getAsLong() >= deadline) throw new IOException("Update download timed out");
            int count = input.read(buffer);
            if (clock.getAsLong() >= deadline) throw new IOException("Update download timed out");
            if (count < 0) return total;
            total += count;
            if (total > limit) throw new IOException("Update file too large");
            output.write(buffer, 0, count);
            if (digest != null) digest.update(buffer, 0, count);
        }
    }

    static boolean isNewVersion(String packageName, long installedBuild, String candidatePackage,
            long candidateBuild, String candidateVersion, String tag) {
        return packageName.equals(candidatePackage) && candidateBuild > installedBuild
                && tag.substring(1).equals(candidateVersion);
    }

    static boolean matchingSigners(byte[][] installed, byte[][] archive) {
        if (installed.length == 0 || installed.length != archive.length) return false;
        Set<java.nio.ByteBuffer> expected = new HashSet<>();
        Set<java.nio.ByteBuffer> actual = new HashSet<>();
        Arrays.stream(installed).forEach(cert -> expected.add(java.nio.ByteBuffer.wrap(cert)));
        Arrays.stream(archive).forEach(cert -> actual.add(java.nio.ByteBuffer.wrap(cert)));
        return expected.size() == installed.length && actual.size() == archive.length && expected.equals(actual);
    }
}

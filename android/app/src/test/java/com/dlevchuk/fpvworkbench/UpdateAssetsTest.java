package com.dlevchuk.fpvworkbench;

import static org.junit.Assert.*;
import org.junit.Test;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.concurrent.atomic.AtomicLong;

public class UpdateAssetsTest {
    @Test public void enforcesReleasePathAndKnownGitHubRedirect() throws Exception {
        String tag = "v0.8.2";
        assertEquals(UpdateAssets.ROOT + tag + "/fpv-workbench-0.8.2-android.apk", UpdateAssets.asset(tag, false).toString());
        assertEquals(UpdateAssets.ROOT + tag + "/SHA256SUMS", UpdateAssets.asset(tag, true).toString());
        for (String value : new String[]{"v0.8.2/../", "v0.8.2%2F", "v0.8.2\n", "v0.8.2?file=1", "v0.8.2-..", null}) {
            assertThrows(IllegalArgumentException.class, () -> UpdateAssets.apkName(value));
        }
        assertEquals("release-assets.githubusercontent.com", UpdateAssets.redirect("https://release-assets.githubusercontent.com/github-production-release-asset/123/file?jwt=demo").getHost());
        for (String value : new String[]{"http://release-assets.githubusercontent.com/github-production-release-asset/123/file",
                "https://release-assets.githubusercontent.com.evil.io/github-production-release-asset/123/file",
                "https://objects.githubusercontent.com/anything", "https://a@objects.githubusercontent.com/github-production-release-asset/a",
                "https://objects.githubusercontent.com:443/github-production-release-asset/a", null}) {
            assertThrows(IOException.class, () -> UpdateAssets.redirect(value));
        }
    }

    @Test public void requiresSingleChecksumForExactFilename() throws Exception {
        String filename = UpdateAssets.apkName("v0.8.2");
        String hash = "00".repeat(32);
        String entry = hash + "  " + filename;
        assertArrayEquals(new byte[32], UpdateAssets.checksum(entry + "\r\n", filename));
        assertThrows(IOException.class, () -> UpdateAssets.checksum(entry + "\n" + entry, filename));
        assertThrows(IOException.class, () -> UpdateAssets.checksum(hash + "  " + filename + ".extra", filename));
        assertThrows(IOException.class, () -> UpdateAssets.checksum(hash + "  ../" + filename, filename));
    }

    @Test public void limitsStreamAndMatchesOnlyNewerCanonicalPackageAndSignerSet() throws Exception {
        byte[] bytes = "fixture".getBytes(StandardCharsets.UTF_8);
        var output = new ByteArrayOutputStream();
        var digest = MessageDigest.getInstance("SHA-256");
        assertEquals(bytes.length, UpdateAssets.transfer(new ByteArrayInputStream(bytes), output, bytes.length,
                100, () -> 0, digest));
        assertArrayEquals(bytes, output.toByteArray());
        assertArrayEquals(MessageDigest.getInstance("SHA-256").digest(bytes), digest.digest());
        assertThrows(IOException.class, () -> UpdateAssets.transfer(new ByteArrayInputStream(bytes),
                new ByteArrayOutputStream(), bytes.length - 1, 100, () -> 0, null));
        var clock = new AtomicLong();
        assertThrows(IOException.class, () -> UpdateAssets.transfer(new ByteArrayInputStream(bytes),
                new ByteArrayOutputStream(), bytes.length, 1, clock::getAndIncrement, null));
        String app = "com.dlevchuk.fpvworkbench";
        assertTrue(UpdateAssets.isNewVersion(app, 12, app, 13, "0.8.2", "v0.8.2"));
        assertFalse(UpdateAssets.isNewVersion(app, 12, app, 12, "0.8.2", "v0.8.2"));
        assertFalse(UpdateAssets.isNewVersion(app, 12, app, 11, "0.8.2", "v0.8.2"));
        assertFalse(UpdateAssets.isNewVersion(app, 12, "other", 13, "0.8.2", "v0.8.2"));
        assertFalse(UpdateAssets.isNewVersion(app, 12, app, 13, "0.8.4", "v0.8.2"));
        assertTrue(UpdateAssets.matchingSigners(new byte[][]{{1}, {2}}, new byte[][]{{2}, {1}}));
        assertFalse(UpdateAssets.matchingSigners(new byte[][]{{1}}, new byte[][]{{2}}));
        assertFalse(UpdateAssets.matchingSigners(new byte[][]{{1}, {1}}, new byte[][]{{1}, {1}}));
        assertFalse(UpdateAssets.matchingSigners(new byte[0][], new byte[0][]));
    }
}

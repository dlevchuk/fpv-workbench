package com.dlevchuk.fpvworkbench;

import java.io.IOException;
import java.util.regex.Pattern;

/** The serial boundary takes a mode, never CLI text from the WebView or the controller. */
final class BetaflightRead {
    private static final Pattern BANNER = Pattern.compile("(?im)^#\\s*Betaflight\\s*/.+\\s\\d+\\.\\d+");
    private static final Pattern END = Pattern.compile("(?m)^save(?: noreboot)?[ \\t]*\\r?\\n[\\r\\n]*# $");
    private static final Pattern PROMPT = Pattern.compile("(?m)^# $");

    enum Kind {
        DUMP("dump all"), DIFF("diff all");
        final String command;
        Kind(String command) { this.command = command; }
        static Kind from(String requested) {
            if ("dump".equals(requested)) return DUMP;
            if ("diff".equals(requested)) return DIFF;
            throw new IllegalArgumentException("Unsupported capture mode");
        }
    }

    interface Serial {
        void send(String literal) throws IOException;
        String until(Pattern terminal, int timeoutMs) throws IOException;
    }

    static String capture(Serial serial, Kind kind) throws IOException {
        serial.send("#");
        String hello = serial.until(PROMPT, 4_000);
        if (!hello.contains("Entering CLI Mode")) throw new IOException("Fresh Betaflight CLI expected");
        try {
            serial.send(kind.command + "\r");
            String received=serial.until(END, 20_000);
            int start=received.indexOf("# version");
            if (start<0 || !BANNER.matcher(received).find()
                    || received.contains("###ERROR") || !END.matcher(received).find()) {
                throw new IOException("Incomplete Betaflight capture");
            }
            int end=received.lastIndexOf("# ");
            // Include the command as a comment for later lossless identification in file imports.
            return "# " + kind.command + "\n" + received.substring(start, end);
        } finally {
            // In CLI mode, this fixed command exits without saving (some firmware reboots).
            // Never send any part of the received output back to the controller.
            try { serial.send("exit\r"); } catch (IOException disconnected) { /* already closed */ }
        }
    }
}

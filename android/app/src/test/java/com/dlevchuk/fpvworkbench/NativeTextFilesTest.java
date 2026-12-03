package com.dlevchuk.fpvworkbench;

import static org.junit.Assert.*;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.junit.Test;

public class NativeTextFilesTest {
    @Test public void preservesUtf8BomAndOriginalLineEndings() throws Exception {
        String text = "\uFEFF# Betaflight\r\n# Україна 🚁\r\nset x = 1\r\n";
        byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
        assertEquals(text, NativeTextFiles.read(new ByteArrayInputStream(bytes), bytes.length));
        assertArrayEquals(bytes, NativeTextFiles.bytes(text));
    }
    @Test public void rejectsOversizeAndInvalidEncodingBeforeImport() {
        assertThrows(IOException.class, () -> NativeTextFiles.read(new ByteArrayInputStream(new byte[]{1, 2, 3}), 2));
        assertThrows(IOException.class, () -> NativeTextFiles.read(new ByteArrayInputStream(new byte[]{(byte)0xc3, 0x28}), 10));
        assertThrows(IllegalArgumentException.class, () -> NativeTextFiles.bytes("\uD800"));
    }
    @Test public void rejectsUnsafeExportNamesAndUnknownKinds() {
        for (String name : new String[]{"../file", "a/b", "a\\b", "..", "", "a\0b"}) assertThrows(IllegalArgumentException.class, () -> NativeTextFiles.name(name));
        assertEquals("config.txt", NativeTextFiles.name("config.txt"));
        assertEquals(524288, NativeTextFiles.limit("cli"));
        assertThrows(IllegalArgumentException.class, () -> NativeTextFiles.limit("unknown"));
    }
}

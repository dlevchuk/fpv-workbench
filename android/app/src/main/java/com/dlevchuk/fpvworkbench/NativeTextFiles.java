package com.dlevchuk.fpvworkbench;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.CharBuffer;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;

final class NativeTextFiles {
    static int limit(String kind) {
        if ("archive".equals(kind)) return 25 * 1024 * 1024;
        if ("photo".equals(kind)) return 2 * 1024 * 1024;
        if ("cli".equals(kind)) return 524288;
        if ("cabinet".equals(kind)) return 10 * 1024 * 1024;
        throw new IllegalArgumentException("Unknown file kind");
    }
    static String read(InputStream stream,int maxBytes) throws IOException {return StandardCharsets.UTF_8.newDecoder().onMalformedInput(CodingErrorAction.REPORT).onUnmappableCharacter(CodingErrorAction.REPORT).decode(ByteBuffer.wrap(readBytes(stream,maxBytes))).toString();}
    static byte[] readBytes(InputStream stream, int maxBytes) throws IOException {
        if (stream == null) throw new IOException("Файл недоступний.");
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192]; int count;
        while ((count = stream.read(buffer)) != -1) {
            if (output.size() + count > maxBytes) throw new IOException("Файл перевищує дозволений розмір.");
            output.write(buffer, 0, count);
        }
        return output.toByteArray();
    }
    static byte[] bytes(String text) {
        if (text == null) throw new IllegalArgumentException("Відсутній вміст файлу.");
        byte[] bytes;
        try {
            ByteBuffer encoded = StandardCharsets.UTF_8.newEncoder().onMalformedInput(CodingErrorAction.REPORT).onUnmappableCharacter(CodingErrorAction.REPORT).encode(CharBuffer.wrap(text));
            bytes = new byte[encoded.remaining()]; encoded.get(bytes);
        } catch (java.nio.charset.CharacterCodingException error) { throw new IllegalArgumentException("Текст містить некоректний Unicode.", error); }
        if (bytes.length > 10 * 1024 * 1024) throw new IllegalArgumentException("Ліміт експорту — 10 MiB.");
        return bytes;
    }
    static String name(String value) {
        if (value == null || value.trim().isEmpty() || value.length() > 200 || value.contains("/") || value.contains("\\") || value.contains("\0") || value.equals(".") || value.equals("..")) throw new IllegalArgumentException("Некоректна назва файлу.");
        return value;
    }
    static String mime(String value) {
        if ("application/zip".equals(value)) return value;
        if ("text/plain".equals(value) || "application/json".equals(value)) return value;
        throw new IllegalArgumentException("Unsupported file type");
    }
}

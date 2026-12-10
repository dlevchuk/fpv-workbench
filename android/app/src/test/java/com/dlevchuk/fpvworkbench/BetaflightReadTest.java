package com.dlevchuk.fpvworkbench;

import static org.junit.Assert.*;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.regex.Pattern;
import org.junit.Test;

public class BetaflightReadTest {
    private static final String HELLO="\r\nEntering CLI Mode, type 'exit' to return, or 'help'\r\n\r\n# ";
    private static final String CONFIG="dump all\r\n\r\n# version\r\n# Betaflight / TEST (TEST) 4.5.2\r\nset craft_name = Demo\r\n\r\n# save configuration\r\nsave\r\n# ";

    private static final class Fake implements BetaflightRead.Serial {
        final List<String> outbound=new ArrayList<>();
        final String first, second;
        int reads;
        Fake(String first,String second){this.first=first;this.second=second;}
        public void send(String value){outbound.add(value);}
        public String until(Pattern terminal,int timeout)throws IOException {
            String value=reads++==0?first:second;
            if(!terminal.matcher(value).find())throw new IOException("Incomplete");
            return value;
        }
    }

    @Test public void bothModesCaptureRawOutputWithoutExecutingIt()throws IOException {
        for(BetaflightRead.Kind kind:BetaflightRead.Kind.values()){
            Fake io=new Fake(HELLO,CONFIG);
            String result=BetaflightRead.capture(io,kind);
            assertTrue(result.startsWith("# "+kind.command+"\n# version"));
            assertTrue(result.endsWith("save\r\n"));
            assertEquals(Arrays.asList("#",kind.command+"\r","exit\r"),io.outbound);
        }
    }

    @Test public void truncatedResponsesFailAndExitWithoutSaving() {
        Fake io=new Fake(HELLO,"# version\r\n# Betaflight / TEST (TEST) 4.5.2\r\n# ");
        assertThrows(IOException.class,()->BetaflightRead.capture(io,BetaflightRead.Kind.DUMP));
        assertEquals(Arrays.asList("#","dump all\r","exit\r"),io.outbound);
    }

    @Test public void refusesUnknownModesAndExistingCliPrompts() {
        assertThrows(IllegalArgumentException.class,()->BetaflightRead.Kind.from("save"));
        Fake io=new Fake("# ",CONFIG);
        assertThrows(IOException.class,()->BetaflightRead.capture(io,BetaflightRead.Kind.DIFF));
        assertEquals(Arrays.asList("#"),io.outbound);
    }
}

package com.dlevchuk.fpvworkbench;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.hardware.usb.UsbConstants;
import android.hardware.usb.UsbDevice;
import android.hardware.usb.UsbDeviceConnection;
import android.hardware.usb.UsbEndpoint;
import android.hardware.usb.UsbInterface;
import android.hardware.usb.UsbManager;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Pattern;

@CapacitorPlugin(name="WorkbenchUsb")
public class WorkbenchUsbPlugin extends Plugin {
    private final Handler main = new Handler(Looper.getMainLooper());
    private final AtomicBoolean busy = new AtomicBoolean();

    @PluginMethod
    public void read(PluginCall call) {
        final BetaflightRead.Kind kind;
        try { kind=BetaflightRead.Kind.from(call.getString("kind")); }
        catch (IllegalArgumentException invalid) { call.reject("Unsupported capture mode", "USB_MODE"); return; }
        if (!busy.compareAndSet(false,true)) { call.reject("Capture in progress","USB_BUSY"); return; }

        Context context=getContext().getApplicationContext();
        UsbManager manager=(UsbManager)context.getSystemService(Context.USB_SERVICE);
        UsbDevice selected=null;
        if(manager!=null) for(UsbDevice item:manager.getDeviceList().values()) {
            // First cut: only STM32's known virtual COM ID, never DFU or arbitrary peripherals.
            if(item.getVendorId()!=0x0483||item.getProductId()!=0x5740)continue;
            if(selected!=null) { selected=null; break; }
            selected=item;
        }
        if(selected==null) { fail(call,"USB_DEVICE"); return; }
        final UsbDevice device=selected;
        if(manager.hasPermission(device)) { capture(call,manager,device,kind); return; }

        final String action=context.getPackageName()+".USB_CAPTURE."+UUID.randomUUID();
        AtomicBoolean waiting=new AtomicBoolean(true);
        final class PermissionReceiver extends BroadcastReceiver {
            private void finish(boolean granted) {
                if(!waiting.compareAndSet(true,false))return;
                main.removeCallbacks(timeout);
                context.unregisterReceiver(this);
                if(granted && manager.hasPermission(device))capture(call,manager,device,kind);
                else fail(call,"USB_PERMISSION");
            }
            private final Runnable timeout=()->finish(false);
            @Override public void onReceive(Context receiverContext,Intent intent) {
                if(action.equals(intent.getAction()))finish(intent.getBooleanExtra(UsbManager.EXTRA_PERMISSION_GRANTED,false));
            }
        }
        PermissionReceiver receiver=new PermissionReceiver();
        try {
            ContextCompat.registerReceiver(context,receiver,new IntentFilter(action),ContextCompat.RECEIVER_NOT_EXPORTED);
        } catch (RuntimeException unavailable) {
            fail(call,"USB_PERMISSION"); return;
        }
        main.postDelayed(receiver.timeout,60_000);
        try {
            PendingIntent intent=PendingIntent.getBroadcast(context,0,new Intent(action).setPackage(context.getPackageName()),
                PendingIntent.FLAG_ONE_SHOT | PendingIntent.FLAG_MUTABLE);
            manager.requestPermission(device,intent);
        } catch (RuntimeException unavailable) {
            receiver.finish(false);
        }
    }

    private void fail(PluginCall call,String code) {
        busy.set(false);
        call.reject("USB capture unavailable",code);
    }

    private void capture(PluginCall call,UsbManager manager,UsbDevice device,BetaflightRead.Kind kind) {
        getBridge().execute(()->{
            String result;
            UsbDeviceConnection connection=null;
            try {
                connection=manager.openDevice(device);
                if(connection==null)throw new IOException("Device unavailable");
                UsbInterface control=null, data=null;
                for(int i=0;i<device.getInterfaceCount();i++) {
                    UsbInterface iface=device.getInterface(i);
                    if(iface.getInterfaceClass()==UsbConstants.USB_CLASS_COMM && iface.getInterfaceSubclass()==2)control=iface;
                    if(iface.getInterfaceClass()==UsbConstants.USB_CLASS_CDC_DATA)data=iface;
                }
                if(control==null||data==null||!connection.claimInterface(control,false)||!connection.claimInterface(data,false))
                    throw new IOException("CDC interface unavailable");
                UsbEndpoint in=null,out=null;
                for(int i=0;i<data.getEndpointCount();i++) {
                    UsbEndpoint endpoint=data.getEndpoint(i);
                    if(endpoint.getType()!=UsbConstants.USB_ENDPOINT_XFER_BULK)continue;
                    if(endpoint.getDirection()==UsbConstants.USB_DIR_IN)in=endpoint;else out=endpoint;
                }
                if(in==null||out==null)throw new IOException("USB endpoints unavailable");
                byte[] lineCoding={0x00,(byte)0xc2,0x01,0,0,0,8}; // 115200 8N1; virtual serial link only.
                if(connection.controlTransfer(0x21,0x20,0,control.getId(),lineCoding,lineCoding.length,1000)!=lineCoding.length
                        || connection.controlTransfer(0x21,0x22,3,control.getId(),null,0,1000)<0)
                    throw new IOException("CDC setup failed");
                result=BetaflightRead.capture(serial(connection,in,out),kind);
            } catch(IOException|RuntimeException unavailable) {
                fail(call,"USB_READ");return;
            } finally {
                if(connection!=null)connection.close();
            }
            busy.set(false);
            JSObject response=new JSObject();response.put("cli",result);call.resolve(response);
        });
    }

    private static BetaflightRead.Serial serial(UsbDeviceConnection connection,UsbEndpoint in,UsbEndpoint out) {
        return new BetaflightRead.Serial() {
            @Override public void send(String literal) throws IOException {
                byte[] bytes=literal.getBytes(StandardCharsets.US_ASCII);
                if(connection.bulkTransfer(out,bytes,bytes.length,1000)!=bytes.length)
                    throw new IOException("Incomplete USB transfer");
            }
            @Override public String until(Pattern terminal,int timeoutMs) throws IOException {
                long deadline=SystemClock.elapsedRealtime()+timeoutMs;
                ByteArrayOutputStream received=new ByteArrayOutputStream();
                byte[] buffer=new byte[4096];
                while(SystemClock.elapsedRealtime()<deadline) {
                    int count=connection.bulkTransfer(in,buffer,buffer.length,200);
                    if(count<=0)continue;
                    if(received.size()+count>512*1024-32)throw new IOException("Capture limit");
                    received.write(buffer,0,count);
                    // Both terminators end in the two bytes '# '. Decode only when such a suffix arrives.
                    if(buffer[count-1]!=' ')continue;
                    byte[] complete=received.toByteArray();
                    if(complete.length<2||complete[complete.length-2]!='#')continue;
                    String text=StandardCharsets.UTF_8.newDecoder().onMalformedInput(CodingErrorAction.REPORT)
                        .decode(ByteBuffer.wrap(complete)).toString();
                    if(terminal.matcher(text).find())return text;
                }
                throw new IOException("Timed out awaiting complete capture");
            }
        };
    }
}

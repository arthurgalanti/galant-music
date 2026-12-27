package br.galant.remote;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;

public final class RemoteActivity extends Activity {
    private WebView view;
    private PermissionRequest pending;
    private boolean foreground;
    private AlertDialog error;
    private static boolean local(Uri url){
        return url!=null && "https".equals(url.getScheme()) && Config.HOST.equals(url.getHost())
            && url.getPort()==17533 && url.getUserInfo()==null;
    }
    private void unavailable(){
        if(isFinishing()||isDestroyed()||error!=null)return;
        error=new AlertDialog.Builder(this).setTitle("Galant Remote")
            .setMessage("Não foi possível conectar ao PC "+Config.HOST+". Confira o Wi-Fi e se o Galant Music está aberto. Se o endereço ou o certificado mudou, atualize o APK pelo PC.")
            .setPositiveButton("Tentar de novo",(d,w)->view.loadUrl(Config.URL))
            .setNegativeButton("Fechar",(d,w)->finish()).create();
        error.setOnDismissListener(d->error=null);
        error.show();
    }
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        FrameLayout root=new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        if(Build.VERSION.SDK_INT>=35){
            root.setOnApplyWindowInsetsListener((v,insets)->{
                android.graphics.Insets bars=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(bars.left,bars.top,bars.right,bars.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        view=new WebView(this);
        view.setBackgroundColor(Color.BLACK);
        root.addView(view);
        setContentView(root);
        WebSettings settings=view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setGeolocationEnabled(false);
        settings.setSupportMultipleWindows(false);
        view.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
                return !local(r.getUrl());
            }
            @Override public void onReceivedError(WebView v,WebResourceRequest req,WebResourceError err){
                if(req.isForMainFrame())unavailable();
            }
        });
        view.setWebChromeClient(new WebChromeClient(){
            @Override public void onPermissionRequest(PermissionRequest req){
                String[] resources=req.getResources();
                if(!foreground || !local(req.getOrigin()) || resources.length!=1 ||
                    !PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resources[0]) || pending!=null){
                    req.deny();
                    return;
                }
                if(checkSelfPermission(Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED){
                    req.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                }else{
                    pending=req;
                    requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},7);
                }
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest req){
                if(req==pending)pending=null;
            }
        });
        view.loadUrl(Config.URL);
    }
    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] results){
        super.onRequestPermissionsResult(code,permissions,results);
        if(code!=7)return;
        // A permission sheet interrupts the hold gesture. Never start recording on its dismissal.
        if(pending!=null){pending.deny();pending=null;}
        if(results.length>0 && results[0]==PackageManager.PERMISSION_GRANTED)
            Toast.makeText(this,"Microfone permitido. Segure Falar novamente.",Toast.LENGTH_LONG).show();
    }
    @Override protected void onResume(){
        super.onResume();foreground=true;
        if(view!=null)view.onResume();
    }
    @Override protected void onPause(){
        foreground=false;
        if(view!=null){view.evaluateJavascript("window.dispatchEvent(new Event('pagehide'))",null);view.onPause();}
        super.onPause();
    }
    @Override protected void onDestroy(){
        if(view!=null){view.destroy();view=null;}
        super.onDestroy();
    }
}

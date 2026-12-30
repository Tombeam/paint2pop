package com.tomthetech.paint2pop;

import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import androidx.core.content.FileProvider;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;

@CapacitorPlugin(name = "EmailStl")
public class EmailStlPlugin extends Plugin {

    @PluginMethod
    public void sendEmail(PluginCall call) {
        String to = call.getString("to", "");
        String subject = call.getString("subject", "Paint-to-Pop 3D Toy!");
        String body = call.getString("body", "");
        String filePath = call.getString("filePath", "");

        if (filePath == null || filePath.trim().isEmpty()) {
            call.reject("Missing filePath");
            return;
        }

        Context context = getContext();
        String safeName = new File(filePath).getName();
        File file = new File(context.getCacheDir(), safeName);
        if (!file.exists()) {
            call.reject("Cached STL file not found: " + safeName);
            return;
        }

        try {
            Uri contentUri = FileProvider.getUriForFile(
                context,
                context.getPackageName() + ".fileprovider",
                file
            );

            Intent intent = new Intent(Intent.ACTION_SEND);
            intent.setType("application/octet-stream");
            if (to != null && !to.trim().isEmpty()) {
                intent.putExtra(Intent.EXTRA_EMAIL, new String[] { to.trim() });
            }
            intent.putExtra(Intent.EXTRA_SUBJECT, subject);
            intent.putExtra(Intent.EXTRA_TEXT, body);
            intent.putExtra(Intent.EXTRA_STREAM, contentUri);
            intent.setClipData(ClipData.newUri(context.getContentResolver(), safeName, contentUri));
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

            Intent chooser = Intent.createChooser(intent, subject);
            if (getActivity() != null) {
                getActivity().startActivity(chooser);
            } else {
                chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(chooser);
            }

            call.resolve();
        } catch (Exception ex) {
            call.reject("Unable to launch email intent: " + ex.getMessage(), ex);
        }
    }
}

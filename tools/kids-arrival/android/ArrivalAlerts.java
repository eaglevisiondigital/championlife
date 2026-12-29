package org.championlife.kids;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.location.LocationManager;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

/** Android owns proximity monitoring even after the activity's process exits. */
public final class ArrivalAlerts extends BroadcastReceiver {
    private static final String CHANNEL = "kids-nearby";
    private static final String ENTRY = "org.championlife.kids.ENTER";
    private static final String REGION = "region.";
    private static final String SENT = "sent.";

    private static SharedPreferences storage(Context context) {
        return context.getSharedPreferences(CHANNEL, Context.MODE_PRIVATE);
    }

    private static boolean allowed(Context context) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        NotificationChannel channel = manager.getNotificationChannel(CHANNEL);
        return context.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
            && context.checkSelfPermission(Manifest.permission.ACCESS_BACKGROUND_LOCATION) == PackageManager.PERMISSION_GRANTED
            && (Build.VERSION.SDK_INT < 33 ||
                context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED)
            && manager.areNotificationsEnabled()
            && (channel == null || channel.getImportance() != NotificationManager.IMPORTANCE_NONE);
    }

    private static PendingIntent proximity(Context context, String key, int flags) {
        // Android needs to add KEY_PROXIMITY_ENTERING. Only this component can receive it.
        Intent intent = new Intent(context, ArrivalAlerts.class).setAction(ENTRY).setIdentifier(key);
        if (Build.VERSION.SDK_INT >= 31) flags |= PendingIntent.FLAG_MUTABLE;
        return PendingIntent.getBroadcast(context, 0, intent, flags);
    }

    private static void removeRegions(Context context) {
        SharedPreferences prefs = storage(context);
        SharedPreferences.Editor edit = prefs.edit();
        for (String key : prefs.getAll().keySet()) {
            if (!key.startsWith(REGION)) continue;
            PendingIntent request = proximity(context, key, PendingIntent.FLAG_NO_CREATE);
            if (request != null) {
                try {
                    context.getSystemService(LocationManager.class).removeProximityAlert(request);
                } catch (SecurityException revoked) {
                    // Cancellation below also invalidates a request after permission is revoked.
                }
                request.cancel();
            }
            edit.remove(key);
        }
        edit.commit();
    }

    public static synchronized void clear(Context context) {
        removeRegions(context);
        storage(context).edit().clear().commit();
        context.getSystemService(NotificationManager.class).cancelAll();
    }

    private static String uuid(JSONObject object, String field) throws JSONException {
        String value = object.getString(field);
        if (!UUID.fromString(value).toString().equalsIgnoreCase(value)) throw new IllegalArgumentException(field);
        return value;
    }

    private static final class Campus {
        final String key = REGION + UUID.randomUUID();
        final double lat, lon, radius;
        final JSONArray windows = new JSONArray();
        long expires;

        Campus(double lat, double lon, double radius) {
            this.lat = lat;
            this.lon = lon;
            this.radius = radius;
        }
    }

    public static synchronized void sync(Context context, String planJson) throws Exception {
        JSONObject plan = new JSONObject(planJson);
        String owner = uuid(plan, "owner");
        String org = uuid(plan, "organization");
        SharedPreferences prefs = storage(context);
        if (!owner.equals(prefs.getString("owner", null)) || !org.equals(prefs.getString("organization", null))) {
            clear(context);
        }
        NotificationManager notifications = context.getSystemService(NotificationManager.class);
        notifications.createNotificationChannel(new NotificationChannel(CHANNEL, "Nearby check-in",
            NotificationManager.IMPORTANCE_HIGH));
        if (!allowed(context)) {
            clear(context);
            throw new SecurityException("Allow notifications and background location for nearby alerts.");
        }
        long now = System.currentTimeMillis();
        JSONArray sessions = plan.getJSONArray("sessions");
        if (sessions.length() > 50) throw new IllegalArgumentException("Too many services.");
        Map<String, Campus> campuses = new HashMap<>();
        Set<String> active = new HashSet<>();
        for (int i = 0; i < sessions.length(); i++) {
            JSONObject service = sessions.getJSONObject(i);
            String id = uuid(service, "id");
            long opens = service.getLong("opens");
            long ends = service.getLong("ends");
            if (ends <= now) continue;
            double lat = service.getDouble("latitude");
            double lon = service.getDouble("longitude");
            double radius = service.getDouble("radiusMeters");
            if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && radius > 0 && radius <= 16094)
                || opens >= ends || ends > now + TimeUnit.DAYS.toMillis(15)) {
                throw new IllegalArgumentException("Invalid campus or check-in window.");
            }
            // One fence for overlapping services at the same campus.
            Campus campus = campuses.computeIfAbsent(lat + "/" + lon + "/" + radius, k -> new Campus(lat, lon, radius));
            campus.expires = Math.max(campus.expires, ends);
            campus.windows.put(new JSONObject().put("id", id).put("opens", opens).put("ends", ends));
            if (opens <= now) active.add(id);
        }

        removeRegions(context);
        SharedPreferences.Editor edit = prefs.edit().putString("owner", owner).putString("organization", org);
        for (String key : prefs.getAll().keySet()) {
            if (!key.startsWith(SENT)) continue;
            String id = key.substring(SENT.length());
            if (!active.contains(id)) notifications.cancel(id, 1);
            if (prefs.getLong(key, 0) <= now) edit.remove(key);
        }
        // Store only the service windows. Android receives the campus coordinates.
        for (Campus campus : campuses.values()) edit.putString(campus.key, campus.windows.toString());
        if (!edit.commit()) throw new IllegalStateException("Could not save check-in windows.");
        try {
            LocationManager location = context.getSystemService(LocationManager.class);
            for (Campus campus : campuses.values()) {
                long remaining = campus.expires - System.currentTimeMillis();
                if (remaining > 0) location.addProximityAlert(campus.lat, campus.lon, (float) campus.radius,
                    remaining, proximity(context, campus.key, 0));
            }
        } catch (RuntimeException unavailable) {
            removeRegions(context);
            throw unavailable;
        }
    }

    @Override public void onReceive(Context context, Intent intent) {
        if (!ENTRY.equals(intent.getAction()) || !intent.getBooleanExtra(LocationManager.KEY_PROXIMITY_ENTERING, false)) return;
        String key = intent.getIdentifier();
        if (key == null || !key.startsWith(REGION)) return;
        try {
            entered(context, key);
        } catch (JSONException | SecurityException unavailable) {
            clear(context);
        }
    }

    private static synchronized void entered(Context context, String key) throws JSONException {
        SharedPreferences prefs = storage(context);
        String saved = prefs.getString(key, null);
        if (saved == null || !allowed(context)) return;
        JSONArray windows = new JSONArray(saved);
        long now = System.currentTimeMillis();
        JSONObject first = null;
        SharedPreferences.Editor edit = prefs.edit();
        for (int i = 0; i < windows.length(); i++) {
            JSONObject service = windows.getJSONObject(i);
            long opens = service.getLong("opens");
            long ends = service.getLong("ends");
            if (now < opens || now >= ends) continue;
            String sent = SENT + service.getString("id");
            if (prefs.getLong(sent, 0) > now) return;
            edit.putLong(sent, ends);
            if (first == null || opens < first.getLong("opens")) first = service;
        }
        if (first == null) return;
        String id = first.getString("id");
        Intent target = new Intent(context, MainActivity.class).setIdentifier(id)
            .putExtra("owner", prefs.getString("owner", null))
            .putExtra("organization", prefs.getString("organization", null))
            .putExtra("session", id);
        PendingIntent tap = PendingIntent.getActivity(context, 0, target,
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification notice = new Notification.Builder(context, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_dialog_map)
            .setCategory(Notification.CATEGORY_REMINDER)
            .setVisibility(Notification.VISIBILITY_PRIVATE)
            .setContentTitle("Nearby check-in")
            .setContentText("You’re near campus. Tap to check in.")
            .setContentIntent(tap)
            .setOnlyAlertOnce(true)
            .setAutoCancel(true)
            .setTimeoutAfter(first.getLong("ends") - now)
            .build();
        if (edit.commit()) context.getSystemService(NotificationManager.class).notify(id, 1, notice);
    }
}

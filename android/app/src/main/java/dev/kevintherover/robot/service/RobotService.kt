package dev.kevintherover.robot.service

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import dev.kevintherover.robot.KevinApp
import dev.kevintherover.robot.R

class RobotService : Service() {
    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            (application as KevinApp).runtime.sleep()
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf()
            return START_NOT_STICKY
        }
        val types = foregroundTypes()
        if (Build.VERSION.SDK_INT >= 34 && types == 0) {
            stopSelf()
            return START_NOT_STICKY
        }
        val notification = notification()
        try {
            if (Build.VERSION.SDK_INT >= 34 || (Build.VERSION.SDK_INT >= 29 && types != 0)) {
                startForeground(NOTIFICATION_ID, notification, types)
            } else {
                startForeground(NOTIFICATION_ID, notification)
            }
        } catch (error: Exception) {
            // A restart from the background may not hold camera or microphone access.
            Log.e(TAG, "startForeground refused", error)
            stopSelf()
            return START_NOT_STICKY
        }
        // A null intent is the system restarting the service after it killed the process.
        // The runtime is new then, so wake it instead of showing an empty notification.
        if (intent == null) (application as KevinApp).runtime.wake()
        return START_STICKY
    }

    private fun notification(): Notification {
        val manager = getSystemService(NotificationManager::class.java)
        if (manager.getNotificationChannel(CHANNEL) == null) {
            manager.createNotificationChannel(
                NotificationChannel(CHANNEL, "Kevin", NotificationManager.IMPORTANCE_LOW).apply {
                    description = "Keeps the camera, microphone, and motor board awake."
                },
            )
        }
        val stop = PendingIntent.getService(
            this,
            0,
            Intent(this, RobotService::class.java).setAction(ACTION_STOP),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        return NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_kevin)
            .setContentTitle("Kevin is awake")
            .setContentText("Camera, microphone, and the motor board stay on.")
            .setOngoing(true)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .setContentIntent(
                PendingIntent.getActivity(
                    this,
                    1,
                    Intent(this, dev.kevintherover.robot.MainActivity::class.java)
                        .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP),
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
                ),
            )
            .addAction(0, "Stop", stop)
            .build()
    }

    private fun foregroundTypes(): Int {
        if (Build.VERSION.SDK_INT < 29) return 0
        var types = 0
        if (granted(Manifest.permission.CAMERA)) types = types or ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA
        if (granted(Manifest.permission.RECORD_AUDIO)) types = types or ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
        if (granted(Manifest.permission.ACCESS_FINE_LOCATION)) types = types or ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION
        val bluetoothGranted = if (Build.VERSION.SDK_INT >= 31) {
            granted(Manifest.permission.BLUETOOTH_CONNECT)
        } else {
            granted(Manifest.permission.BLUETOOTH)
        }
        if (bluetoothGranted && Build.VERSION.SDK_INT >= 34) {
            types = types or ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE
        }
        return types
    }

    private fun granted(permission: String): Boolean =
        ContextCompat.checkSelfPermission(this, permission) == PackageManager.PERMISSION_GRANTED

    companion object {
        const val ACTION_STOP = "dev.kevintherover.robot.STOP"
        private const val TAG = "Kevin"
        private const val CHANNEL = "kevin-awake"
        private const val NOTIFICATION_ID = 7
    }
}

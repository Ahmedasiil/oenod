package expo.modules.oenodtap

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.PowerManager
import android.webkit.CookieManager
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import kotlin.math.abs
import kotlin.math.sqrt

/**
 * 4.9 nmv1 safety check: while a covered person is clocked in, a small "Safety check on" notice keeps OENOD
 * running so the app can tell OENOD once a minute whether the phone moved (motion + steps only, no location).
 * Started and stopped by the app (clock in / clock out / break / the check turned off). Reports are sent from here
 * (the app's JavaScript timers pause in the background), with the app's own sign-in cookie and CSRF token.
 */
class SafetyService : Service(), SensorEventListener {
  private var wake: PowerManager.WakeLock? = null
  private var thread: HandlerThread? = null
  private var h: Handler? = null
  private var base = ""; private var csrf = ""; private var lang = "en"
  @Volatile private var samples = 0
  @Volatile private var moved = false
  private var lastMag = -1f
  private var stepsNow = -1f; private var stepsSent = -1f
  private var every = 60_000L
  private var fails = 0

  override fun onSensorChanged(e: SensorEvent) {
    when (e.sensor.type) {
      Sensor.TYPE_ACCELEROMETER -> {
        samples++
        val g = sqrt(e.values[0] * e.values[0] + e.values[1] * e.values[1] + e.values[2] * e.values[2]) / 9.81f
        if (lastMag >= 0 && abs(g - lastMag) > 0.12f) moved = true
        lastMag = g
      }
      Sensor.TYPE_STEP_COUNTER -> { stepsNow = e.values[0]; if (stepsSent < 0) stepsSent = stepsNow }
    }
  }
  override fun onAccuracyChanged(s: Sensor?, a: Int) {}

  private val tick = object : Runnable {
    override fun run() {
      report()
      h?.postDelayed(this, every)
    }
  }

  private fun report() {
    val steps = if (stepsNow >= 0 && stepsSent >= 0) maxOf(0, (stepsNow - stepsSent).toInt()) else 0
    if (stepsNow >= 0) stepsSent = stepsNow
    val body = JSONObject().put("moved", moved).put("steps", steps).put("samples", samples).put("sensor", "app").toString()
    samples = 0; moved = false
    try {
      val c = URL("$base/api/nmv/motion").openConnection() as HttpURLConnection
      c.requestMethod = "POST"; c.connectTimeout = 15000; c.readTimeout = 15000; c.doOutput = true
      c.setRequestProperty("Content-Type", "application/json"); c.setRequestProperty("Accept", "application/json")
      c.setRequestProperty("X-OENOD-Client", "app-android"); c.setRequestProperty("X-OENOD-Page", "app"); c.setRequestProperty("Accept-Language", lang)
      if (csrf.isNotEmpty()) c.setRequestProperty("X-CSRF-Token", csrf)
      CookieManager.getInstance().getCookie(base)?.let { c.setRequestProperty("Cookie", it) }
      c.outputStream.use { it.write(body.toByteArray()) }
      val code = c.responseCode
      if (code == 401 || code == 403) { stopSelf(); return }
      val txt = (if (code < 400) c.inputStream else c.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""
      c.disconnect()
      fails = 0
      val o = try { JSONObject(txt) } catch (e: Throwable) { null } ?: return
      o.optString("csrf").takeIf { it.isNotEmpty() }?.let { csrf = it }
      val st = o.optString("status")
      if (!o.optBoolean("clocked_in", true) || st == "off" || st == "notice" || st == "break") { stopSelf(); return }
      every = if (st == "ask" || st == "alert" || st == "help") 15_000L else 60_000L
    } catch (e: Throwable) { fails++ }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val title = intent?.getStringExtra("title") ?: "OENOD safety check on"
    val body = intent?.getStringExtra("body") ?: "OENOD checks that your phone moves while you are clocked in."
    intent?.getStringExtra("base")?.let { base = it.trimEnd('/') }
    intent?.getStringExtra("csrf")?.let { csrf = it }
    intent?.getStringExtra("lang")?.let { lang = it }
    val n = notice(this, title, body)
    try {
      if (Build.VERSION.SDK_INT >= 34) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH)
      else startForeground(ID, n)
    } catch (e: Throwable) { stopSelf(); return START_NOT_STICKY }
    if (wake == null) {
      val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
      wake = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "oenod:safety").apply { setReferenceCounted(false); acquire(14L * 3600 * 1000) }
    }
    if (thread == null && base.isNotEmpty()) {
      thread = HandlerThread("oenod-safety").also { it.start() }
      h = Handler(thread!!.looper)
      val sm = getSystemService(Context.SENSOR_SERVICE) as SensorManager
      sm.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)?.let { sm.registerListener(this, it, 500_000, h) }
      sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER)?.let { try { sm.registerListener(this, it, SensorManager.SENSOR_DELAY_NORMAL, h) } catch (e: Throwable) { } }
      h?.postDelayed(tick, 10_000L)
    }
    return START_NOT_STICKY
  }

  override fun onDestroy() {
    try { (getSystemService(Context.SENSOR_SERVICE) as SensorManager).unregisterListener(this) } catch (e: Throwable) { }
    h?.removeCallbacksAndMessages(null); thread?.quitSafely(); thread = null; h = null
    try { wake?.release() } catch (e: Throwable) { }
    wake = null
    super.onDestroy()
  }

  companion object {
    private const val ID = 4901
    private const val CHANNEL = "oenod-safety"

    private fun notice(ctx: Context, title: String, body: String): Notification {
      val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CHANNEL) == null) {
        nm.createNotificationChannel(NotificationChannel(CHANNEL, "Safety check", NotificationManager.IMPORTANCE_LOW).apply { setShowBadge(false) })
      }
      val open = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)
      val pi = open?.let { PendingIntent.getActivity(ctx, 0, it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT) }
      var icon = ctx.resources.getIdentifier("notification_icon", "drawable", ctx.packageName)
      if (icon == 0) icon = ctx.applicationInfo.icon
      val b = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(ctx, CHANNEL) else @Suppress("DEPRECATION") Notification.Builder(ctx)
      b.setContentTitle(title).setContentText(body).setStyle(Notification.BigTextStyle().bigText(body))
        .setSmallIcon(icon).setOngoing(true).setColor(0xFF000C58.toInt())
      if (pi != null) b.setContentIntent(pi)
      if (Build.VERSION.SDK_INT >= 31) b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
      return b.build()
    }

    fun start(ctx: Context, title: String, body: String, base: String, csrf: String, lang: String): Boolean = try {
      val i = Intent(ctx, SafetyService::class.java).putExtra("title", title).putExtra("body", body)
        .putExtra("base", base).putExtra("csrf", csrf).putExtra("lang", lang)
      if (Build.VERSION.SDK_INT >= 26) ctx.startForegroundService(i) else ctx.startService(i)
      true
    } catch (e: Throwable) { false }

    fun stop(ctx: Context) { try { ctx.stopService(Intent(ctx, SafetyService::class.java)) } catch (e: Throwable) { } }
  }
}

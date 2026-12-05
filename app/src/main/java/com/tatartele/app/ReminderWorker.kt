package com.tatartele.app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.work.Worker
import androidx.work.WorkerParameters
import java.util.concurrent.TimeUnit

class ReminderWorker(
    private val context: Context,
    workerParams: WorkerParameters
) : Worker(context, workerParams) {

    override fun doWork(): Result {
        val lastOpen = WidgetStorage.getLastOpenTimeMs(context)
        val hoursAway = TimeUnit.MILLISECONDS.toHours(System.currentTimeMillis() - lastOpen)
        val streak = WidgetStorage.getStreak(context)

        val (title, text) = when {
            hoursAway >= 48 -> {
                val days = hoursAway / 24
                "🔥 Огонёк ждёт тебя!" to
                    "Ты не заходил уже $days дн.! Загляни на 2 минуты, чтобы вернуть огонёк (🔥 $streak) и освежить пройденные слова."
            }
            hoursAway >= 20 -> {
                "🔥 Спаси свой огонёк ($streak дн.)!" to
                    "Твой огонёк может скоро погаснуть! Пройди быструю проверку знаний и сохрани ударный темп."
            }
            else -> {
                "Татар теле • Время заниматься" to MESSAGES.random()
            }
        }

        showNotification(context, text, title)
        return Result.success()
    }

    companion object {
        const val CHANNEL_ID = "tatar_daily_reminder"
        const val WORK_NAME = "tatar_daily_reminder_work"

        private val MESSAGES = listOf(
            "Сәлам! Пора повторить пройденные слова и выучить 1 новое правило.",
            "Исәнме! Всего 5 минут татарского сегодня — и твой уровень станет выше!",
            "Әйдә укыйбыз! Загляни в тренажёр, чтобы не потерять ударный темп 🔥",
            "Рәхмәт за старание! Давай повторим старые фразы и заработаем опыт!"
        )

        fun showNotification(
            context: Context,
            customText: String? = null,
            customTitle: String? = null
        ) {
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val channel = NotificationChannel(
                    CHANNEL_ID,
                    "Ежедневные напоминания",
                    NotificationManager.IMPORTANCE_DEFAULT
                ).apply {
                    description = "Напоминания о повторении, огоньке и изучении татарского языка"
                }
                manager.createNotificationChannel(channel)
            }

            val intent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK
            }
            val pendingIntent = PendingIntent.getActivity(
                context,
                0,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            val title = customTitle ?: "Татар теле • Время заниматься"
            val text = customText ?: MESSAGES.random()

            val notification = NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_dialog_info)
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(NotificationCompat.BigTextStyle().bigText(text))
                .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                .setContentIntent(pendingIntent)
                .setAutoCancel(true)
                .build()

            manager.notify(1001, notification)
        }
    }
}

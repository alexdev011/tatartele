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

class ReminderWorker(
    private val context: Context,
    workerParams: WorkerParameters
) : Worker(context, workerParams) {

    override fun doWork(): Result {
        showNotification(context)
        return Result.success()
    }

    companion object {
        const val CHANNEL_ID = "tatar_daily_reminder"
        const val WORK_NAME = "tatar_daily_reminder_work"

        private val MESSAGES = listOf(
            "Сәлам! Пора повторить пройденные слова и выучить 1 новое правило.",
            "Исәнме! Всего 5 минут татарского сегодня — и твой уровень станет выше!",
            "Әйдә укыйбыз! Загляни в тренажёр, чтобы не потерять ударный темп.",
            "Рәхмәт за старание! Давай повторим старые фразы и соберём новые предложения."
        )

        fun showNotification(context: Context, customText: String? = null) {
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val channel = NotificationChannel(
                    CHANNEL_ID,
                    "Ежедневные напоминания",
                    NotificationManager.IMPORTANCE_DEFAULT
                ).apply {
                    description = "Напоминания о повторении и изучении татарского языка"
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

            val text = customText ?: MESSAGES.random()

            val notification = NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_dialog_info)
                .setContentTitle("Татар теле • Время заниматься")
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

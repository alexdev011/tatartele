package com.tatartele.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent

object WidgetStorage {
    private const val PREFS = "tatartele_widget_prefs"

    fun save(
        context: Context,
        cefr: String,
        currentLesson: Int,
        totalLessons: Int,
        completedLessons: Int,
        lessonTitle: String,
        streak: Int,
        studyMinutesTotal: Int,
        xp: Int
    ) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString("cefr", cefr)
            .putInt("currentLesson", currentLesson)
            .putInt("totalLessons", totalLessons)
            .putInt("completedLessons", completedLessons)
            .putString("lessonTitle", lessonTitle)
            .putInt("streak", streak)
            .putInt("studyMinutesTotal", studyMinutesTotal)
            .putInt("xp", xp)
            .apply()
        updateAllWidgets(context)
    }

    fun getCefr(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("cefr", "A0") ?: "A0"
    fun getCurrentLesson(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getInt("currentLesson", 1)
    fun getTotalLessons(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getInt("totalLessons", 75)
    fun getCompletedLessons(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getInt("completedLessons", 0)
    fun getLessonTitle(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("lessonTitle", "6 особых букв алфавита") ?: "Начать обучение"
    fun getStreak(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getInt("streak", 1)
    fun getStudyMinutes(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getInt("studyMinutesTotal", 0)
    fun getXp(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getInt("xp", 0)

    fun markAppOpened(c: Context) {
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putLong("lastOpenTimeMs", System.currentTimeMillis())
            .apply()
    }

    fun getLastOpenTimeMs(c: Context): Long {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getLong("lastOpenTimeMs", System.currentTimeMillis())
    }

    fun formatMinutes(mins: Int): String {
        if (mins < 60) return "$mins мин"
        val h = mins / 60
        val m = mins % 60
        return if (m == 0) "${h} ч" else "${h} ч ${m} мин"
    }

    fun openAppPendingIntent(context: Context): PendingIntent {
        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        return PendingIntent.getActivity(
            context,
            0,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    fun updateAllWidgets(context: Context) {
        val mgr = AppWidgetManager.getInstance(context)
        val pIds = mgr.getAppWidgetIds(ComponentName(context, TatarProgressWidgetProvider::class.java))
        if (pIds.isNotEmpty()) {
            TatarProgressWidgetProvider.updateWidgets(context, mgr, pIds)
        }
        val mIds = mgr.getAppWidgetIds(ComponentName(context, TatarMiniWidgetProvider::class.java))
        if (mIds.isNotEmpty()) {
            TatarMiniWidgetProvider.updateWidgets(context, mgr, mIds)
        }
    }
}

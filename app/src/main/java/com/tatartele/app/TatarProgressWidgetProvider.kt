package com.tatartele.app

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.widget.RemoteViews

class TatarProgressWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        updateWidgets(context, appWidgetManager, appWidgetIds)
    }

    companion object {
        fun updateWidgets(context: Context, manager: AppWidgetManager, appWidgetIds: IntArray) {
            val cefr = WidgetStorage.getCefr(context)
            val cur = WidgetStorage.getCurrentLesson(context)
            val total = WidgetStorage.getTotalLessons(context)
            val done = WidgetStorage.getCompletedLessons(context)
            val title = WidgetStorage.getLessonTitle(context)
            val streak = WidgetStorage.getStreak(context)
            val timeStr = WidgetStorage.formatMinutes(WidgetStorage.getStudyMinutes(context))
            val xp = WidgetStorage.getXp(context)
            val pi = WidgetStorage.openAppPendingIntent(context)

            for (id in appWidgetIds) {
                val views = RemoteViews(context.packageName, R.layout.widget_progress)
                views.setTextViewText(R.id.widget_level_badge, "Уровень $cefr")
                views.setTextViewText(R.id.widget_streak, "🔥 $streak дн.")
                views.setTextViewText(R.id.widget_lesson_num, "Урок $cur из $total")
                views.setTextViewText(R.id.widget_lesson_title, title)
                views.setProgressBar(R.id.widget_progress_bar, total, done, false)
                views.setTextViewText(R.id.widget_study_time, "⏱ Занимался: $timeStr")
                views.setTextViewText(R.id.widget_xp, "$xp XP")
                views.setOnClickPendingIntent(R.id.widget_root, pi)
                manager.updateAppWidget(id, views)
            }
        }
    }
}

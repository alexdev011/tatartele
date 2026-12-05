package com.tatartele.app

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.widget.RemoteViews

class TatarMiniWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        updateWidgets(context, appWidgetManager, appWidgetIds)
    }

    companion object {
        fun updateWidgets(context: Context, manager: AppWidgetManager, appWidgetIds: IntArray) {
            val cefr = WidgetStorage.getCefr(context)
            val cur = WidgetStorage.getCurrentLesson(context)
            val total = WidgetStorage.getTotalLessons(context)
            val streak = WidgetStorage.getStreak(context)
            val timeStr = WidgetStorage.formatMinutes(WidgetStorage.getStudyMinutes(context))
            val pi = WidgetStorage.openAppPendingIntent(context)

            for (id in appWidgetIds) {
                val views = RemoteViews(context.packageName, R.layout.widget_mini)
                views.setTextViewText(R.id.mini_level, cefr)
                views.setTextViewText(R.id.mini_lesson, "Урок $cur/$total")
                views.setTextViewText(R.id.mini_time, "⏱ $timeStr • 🔥 $streak")
                views.setOnClickPendingIntent(R.id.widget_mini_root, pi)
                manager.updateAppWidget(id, views)
            }
        }
    }
}

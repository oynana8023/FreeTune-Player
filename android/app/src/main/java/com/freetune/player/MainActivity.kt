package com.freetune.player
import expo.modules.ReactActivityDelegateWrapper
import expo.modules.splashscreen.SplashScreenManager

import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate
import android.os.Bundle
import android.app.AlertDialog
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import com.freetune.player.crash.CrashCatcher

class MainActivity : ReactActivity() {

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "FreeTune"

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      ReactActivityDelegateWrapper(this, BuildConfig.IS_NEW_ARCHITECTURE_ENABLED, DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled))

  // https://reactnavigation.org/docs/getting-started/#installing-dependencies-into-a-bare-react-native-project
  override fun onCreate(savedInstanceState: Bundle?) {
      SplashScreenManager.registerOnActivity(this)
      super.onCreate(null);
      showCrashReportIfAny()
  }

  /** 诊断：若上次发生崩溃，弹出原生对话框展示堆栈，便于截图定位。 */
  private fun showCrashReportIfAny() {
      val crash = CrashCatcher.readCrash(this)
      if (crash.isBlank()) return
      // 只展示最近一段，避免过长；完整内容可复制
      val shown = if (crash.length > 6000) crash.takeLast(6000) else crash
      val builder = AlertDialog.Builder(this)
          .setTitle("检测到上次崩溃（诊断信息）")
          .setMessage(shown)
          .setPositiveButton("复制全部", { _, _ ->
              val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
              cm.setPrimaryClip(ClipData.newPlainText("FreeTune崩溃日志", crash))
          })
          .setNeutralButton("清除并继续", { _, _ -> CrashCatcher.clearCrash(this) })
          .setCancelable(true)
      val dialog = builder.create()
      dialog.setOnDismissListener { CrashCatcher.clearCrash(this) }
      try {
          dialog.show()
      } catch (_: Exception) {
          // Activity 未就绪时忽略，下次启动仍会显示
      }
  }
}

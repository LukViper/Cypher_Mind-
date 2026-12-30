package expo.modules.cyphernative

import android.app.Activity
import android.content.ClipData
import android.content.ClipDescription
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PersistableBundle
import android.util.Base64
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.ByteArrayOutputStream
import javax.crypto.AEADBadTagException
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec
import org.bouncycastle.crypto.generators.Argon2BytesGenerator
import org.bouncycastle.crypto.params.Argon2Parameters

private const val SAVE_REQUEST = 0x4359
private const val OPEN_REQUEST = 0x435A
private const val MAX_FILE_BYTES = 10 * 1024 * 1024
private const val CLIP_LABEL = "cypher-mind-secret"

class CypherNativeModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.AppContextLost()

  private val handler = Handler(Looper.getMainLooper())
  private var clearClip: Runnable? = null
  private var pending: Promise? = null
  private var pendingContent: String? = null

  private fun decode(value: String): ByteArray = Base64.decode(value, Base64.NO_WRAP)
  private fun encode(value: ByteArray): String = Base64.encodeToString(value, Base64.NO_WRAP)

  private fun gcm(mode: Int, key: String, iv: String, data: String): String {
    val keyBytes = decode(key)
    val ivBytes = decode(iv)
    try {
      if (keyBytes.size != 32 || ivBytes.size != 12) {
        throw CodedException("ERR_CRYPTO", "Invalid key or IV", null)
      }
      val cipher = Cipher.getInstance("AES/GCM/NoPadding")
      cipher.init(mode, SecretKeySpec(keyBytes, "AES"), GCMParameterSpec(128, ivBytes))
      return encode(cipher.doFinal(decode(data)))
    } catch (error: AEADBadTagException) {
      throw CodedException("ERR_DECRYPT", "Decryption failed", null)
    } finally {
      keyBytes.fill(0)
    }
  }

  private fun clipboard(ctx: Context) = ctx.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager

  private fun launch(intent: Intent, request: Int, promise: Promise) {
    val activity = appContext.currentActivity ?: throw Exceptions.MissingActivity()
    pending?.resolve(null)
    pending = promise
    try {
      activity.startActivityForResult(intent, request)
    } catch (error: Exception) {
      pending = null
      pendingContent = null
      promise.reject("ERR_PICKER", "No file picker is available on this device", error)
    }
  }

  override fun definition() = ModuleDefinition {
    Name("CypherNative")

    // params = [memorySizeKiB, iterations, parallelism, hashLength]
    AsyncFunction("argon2id") { password: String, salt: String, params: List<Int> ->
      val passwordBytes = decode(password)
      try {
        val spec = Argon2Parameters.Builder(Argon2Parameters.ARGON2_id)
          .withVersion(Argon2Parameters.ARGON2_VERSION_13)
          .withMemoryAsKB(params[0])
          .withIterations(params[1])
          .withParallelism(params[2])
          .withSalt(decode(salt))
          .build()
        val generator = Argon2BytesGenerator()
        generator.init(spec)
        val output = ByteArray(params[3])
        generator.generateBytes(passwordBytes, output)
        encode(output).also { output.fill(0) }
      } finally {
        passwordBytes.fill(0)
      }
    }

    AsyncFunction("aesGcmEncrypt") { key: String, iv: String, data: String ->
      gcm(Cipher.ENCRYPT_MODE, key, iv, data)
    }

    AsyncFunction("aesGcmDecrypt") { key: String, iv: String, data: String ->
      gcm(Cipher.DECRYPT_MODE, key, iv, data)
    }

    AsyncFunction("copySecret") { value: String, clearAfterMs: Int ->
      val manager = clipboard(context.applicationContext)
      val clip = ClipData.newPlainText(CLIP_LABEL, value)
      clip.description.extras = PersistableBundle().apply {
        putBoolean(
          if (Build.VERSION.SDK_INT >= 33) ClipDescription.EXTRA_IS_SENSITIVE else "android.content.extra.IS_SENSITIVE",
          true
        )
      }
      manager.setPrimaryClip(clip)
      clearClip?.let { handler.removeCallbacks(it) }
      val task = Runnable {
        clearClip = null
        val current = manager.primaryClipDescription
        // Android hides the clipboard from background apps, so an unreadable clip is cleared too.
        if (current == null || current.label == CLIP_LABEL) {
          if (Build.VERSION.SDK_INT >= 28) manager.clearPrimaryClip()
          else manager.setPrimaryClip(ClipData.newPlainText("", ""))
        }
      }
      clearClip = task
      handler.postDelayed(task, clearAfterMs.toLong())
      Unit
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("saveTextFile") { name: String, content: String, promise: Promise ->
      pendingContent = content
      val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
        addCategory(Intent.CATEGORY_OPENABLE)
        type = "application/json"
        putExtra(Intent.EXTRA_TITLE, name)
      }
      launch(intent, SAVE_REQUEST, promise)
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("openTextFile") { promise: Promise ->
      val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
        addCategory(Intent.CATEGORY_OPENABLE)
        type = "*/*"
      }
      launch(intent, OPEN_REQUEST, promise)
    }.runOnQueue(Queues.MAIN)

    OnActivityResult { activity, payload ->
      if (payload.requestCode != SAVE_REQUEST && payload.requestCode != OPEN_REQUEST) return@OnActivityResult
      val promise = pending ?: return@OnActivityResult
      val content = pendingContent
      pending = null
      pendingContent = null
      val uri = payload.data?.data
      if (payload.resultCode != Activity.RESULT_OK || uri == null) {
        promise.resolve(null)
        return@OnActivityResult
      }
      try {
        if (payload.requestCode == SAVE_REQUEST) {
          val stream = activity.contentResolver.openOutputStream(uri, "wt") ?: throw IllegalStateException()
          stream.use { it.write((content ?: "").toByteArray(Charsets.UTF_8)) }
          promise.resolve("saved")
        } else {
          val stream = activity.contentResolver.openInputStream(uri) ?: throw IllegalStateException()
          val buffer = ByteArrayOutputStream()
          stream.use {
            val chunk = ByteArray(8192)
            while (true) {
              val read = it.read(chunk)
              if (read < 0) break
              buffer.write(chunk, 0, read)
              if (buffer.size() > MAX_FILE_BYTES) throw IllegalStateException("File too large")
            }
          }
          promise.resolve(buffer.toString("UTF-8"))
        }
      } catch (error: Exception) {
        promise.reject("ERR_FILE", "Unable to access that file", error)
      }
    }
  }
}

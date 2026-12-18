package dev.kevintherover.robot.ui

import android.content.ClipData
import android.content.Context
import android.content.Intent
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.FileProvider
import dev.kevintherover.robot.R
import dev.kevintherover.robot.log.KevinLog
import dev.kevintherover.robot.log.Log
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import java.io.File

private val SmallFont = FontFamily(Font(R.font.inter))

/** The phone shares a week of logs; mission control can also ask for all of them. */
private const val SHARE_HOURS = 7 * 24

/** A quiet line of text that opens Android's share sheet with the logs. */
@Composable
fun ShareLogs(color: Color, modifier: Modifier = Modifier) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var busy by remember { mutableStateOf(false) }
    var note by remember { mutableStateOf<String?>(null) }
    Text(
        text = if (busy) "Packing logs…" else note ?: "Share logs",
        color = color,
        fontFamily = SmallFont,
        fontSize = 12.sp,
        modifier = modifier
            .clickable(enabled = !busy, role = Role.Button) {
                busy = true
                scope.launch {
                    note = try {
                        val zip = KevinLog.export(SHARE_HOURS)
                        if (zip == null) {
                            "No logs yet"
                        } else {
                            share(context, zip)
                            null
                        }
                    } catch (error: CancellationException) {
                        throw error
                    } catch (error: Exception) {
                        Log.e("Kevin", "share logs failed", error)
                        "Couldn't pack the logs. Tap to try again"
                    } finally {
                        busy = false
                    }
                }
            }
            // Small text, but a full-size place to tap.
            .padding(horizontal = 20.dp, vertical = 16.dp),
    )
}

private fun share(context: Context, zip: File) {
    val uri = FileProvider.getUriForFile(context, "${context.packageName}.logs", zip)
    val send = Intent(Intent.ACTION_SEND)
        .setType("application/zip")
        .putExtra(Intent.EXTRA_STREAM, uri)
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    // Android hands the read permission on through the clip.
    send.clipData = ClipData.newRawUri(zip.name, uri)
    context.startActivity(Intent.createChooser(send, "Kevin's logs (they show where he drove)"))
}

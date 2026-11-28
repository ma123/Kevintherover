package dev.kevintherover.robot.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import dev.kevintherover.robot.R
import dev.kevintherover.robot.runtime.Expression
import dev.kevintherover.robot.runtime.RobotRuntime
import dev.kevintherover.robot.runtime.Screen
import dev.kevintherover.robot.runtime.UiState
import kotlinx.coroutines.delay

private val FieldGreen = Color(0xFF2E5E3E)
private val Cream = Color(0xFFF4EFE4)
private val Ink = Color(0xFF141414)
private val Mint = Color(0xFF9FE3C9)
private val Rust = Color(0xFFC8743A)
private val Grotesk = FontFamily(Font(R.font.space_grotesk, FontWeight.Medium))
private val Body = FontFamily(Font(R.font.inter))

@Composable
fun KevinScreen(runtime: RobotRuntime) {
    val state by runtime.ui.collectAsStateWithLifecycle()
    when (state.screen) {
        Screen.Setup -> SetupScreen()
        Screen.Working -> MessageScreen("One moment.", state.message)
        Screen.Pairing -> PairingScreen(state)
        Screen.Asleep -> AsleepScreen(onWake = runtime::wakeFromTap)
        Screen.Face -> FaceScreen(state, onToggle = runtime::toggleStatus)
    }
}

@Composable
private fun SetupScreen() {
    MessageScreen(
        title = "Hi. I'm an old phone.",
        body = "This build doesn't know where home is. Add SUPABASE_URL, SUPABASE_ANON_KEY, and WEB_BASE_URL to android/local.properties, then build me again.",
    )
}

@Composable
private fun MessageScreen(title: String, body: String? = null) {
    Column(
        modifier = Modifier.fillMaxSize().background(Cream).padding(28.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(title, color = Ink, fontFamily = Grotesk, fontSize = 32.sp, textAlign = TextAlign.Center)
        if (!body.isNullOrBlank()) {
            Text(
                body,
                color = Ink,
                fontFamily = Body,
                fontSize = 16.sp,
                textAlign = TextAlign.Center,
                modifier = Modifier.padding(top = 16.dp),
            )
        }
    }
}

@Composable
private fun PairingScreen(state: UiState) {
    Column(
        modifier = Modifier.fillMaxSize().background(Cream).statusBarsPadding().padding(28.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text("Hi. I'm an old phone.", color = Ink, fontFamily = Grotesk, fontSize = 32.sp, textAlign = TextAlign.Center)
        Text(
            "Type this into mission control.",
            color = Ink,
            fontFamily = Body,
            fontSize = 16.sp,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(top = 12.dp, bottom = 28.dp),
        )
        Text(
            state.code ?: "······",
            color = FieldGreen,
            fontFamily = Grotesk,
            fontSize = 56.sp,
            letterSpacing = 6.sp,
        )
        Text(
            "It lasts 15 minutes. I'll make a new one when it expires.",
            color = Ink,
            fontFamily = Body,
            fontSize = 14.sp,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(top = 20.dp),
        )
        state.message?.let { note ->
            Text(note, color = Rust, fontFamily = Body, fontSize = 14.sp, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 16.dp))
        }
    }
}

@Composable
private fun AsleepScreen(onWake: () -> Unit) {
    Column(
        modifier = Modifier.fillMaxSize().background(Mint).padding(28.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text("I'm asleep.", color = Ink, fontFamily = Grotesk, fontSize = 36.sp)
        Button(
            onClick = onWake,
            modifier = Modifier.padding(top = 24.dp),
            colors = ButtonDefaults.buttonColors(containerColor = FieldGreen, contentColor = Cream),
        ) {
            Text("Wake me", fontFamily = Grotesk, fontSize = 18.sp)
        }
    }
}

@Composable
private fun FaceScreen(state: UiState, onToggle: () -> Unit) {
    var blink by remember { mutableStateOf(false) }
    androidx.compose.runtime.LaunchedEffect(state.expression) {
        while (true) {
            delay((2_000L..6_000L).random())
            if (state.expression == Expression.Happy || state.expression == Expression.Talking) {
                blink = true
                delay(140)
                blink = false
            }
        }
    }
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Mint)
            .clickable(onClick = onToggle),
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val width = size.minDimension * 0.62f
            val height = width * 1.35f
            val left = (size.width - width) / 2f
            val top = (size.height - height) / 2f - 24f
            val phone = androidx.compose.ui.geometry.Rect(left, top, left + width, top + height)
            drawRoundRect(Color.Black, topLeft = Offset(phone.left, phone.top), size = Size(phone.width, phone.height), cornerRadius = CornerRadius(36f, 36f))
            drawCircle(Rust, radius = 14f, center = Offset(phone.center.x, phone.top - 28f))
            drawLine(Color.Black, Offset(phone.center.x, phone.top - 14f), Offset(phone.center.x, phone.top + 8f), strokeWidth = 6f)
            val screen = androidx.compose.ui.geometry.Rect(phone.left + 18f, phone.top + 28f, phone.right - 18f, phone.bottom - 28f)
            drawRoundRect(Mint, topLeft = Offset(screen.left, screen.top), size = Size(screen.width, screen.height), cornerRadius = CornerRadius(18f, 18f))
            val eyeW = screen.width * 0.18f
            val eyeH = if (blink || state.expression == Expression.Sleeping) eyeW * 0.12f else eyeW * if (state.expression == Expression.Scared) 1.15f else 0.72f
            val eyeY = screen.top + screen.height * 0.38f
            drawRoundRect(Ink, topLeft = Offset(screen.left + screen.width * 0.22f, eyeY), size = Size(eyeW, eyeH), cornerRadius = CornerRadius(12f, 12f))
            drawRoundRect(Ink, topLeft = Offset(screen.right - screen.width * 0.22f - eyeW, eyeY), size = Size(eyeW, eyeH), cornerRadius = CornerRadius(12f, 12f))
            val mouthY = screen.top + screen.height * 0.68f
            when (state.expression) {
                Expression.Talking, Expression.Scared -> drawOval(Ink, topLeft = Offset(screen.center.x - eyeW, mouthY), size = Size(eyeW * 2f, if (state.expression == Expression.Scared) eyeW else eyeW * 1.3f))
                else -> {
                    val path = Path().apply {
                        moveTo(screen.center.x - eyeW, mouthY)
                        quadraticTo(screen.center.x, mouthY + eyeW * 0.9f, screen.center.x + eyeW, mouthY)
                    }
                    drawPath(path, Ink, style = Stroke(width = 8f))
                }
            }
            drawRoundRect(Rust, topLeft = Offset(phone.left - 8f, phone.bottom - 18f), size = Size(phone.width + 16f, 36f), cornerRadius = CornerRadius(12f, 12f))
            drawCircle(Color.Black, 22f, Offset(phone.left + 8f, phone.bottom + 8f))
            drawCircle(Color.Black, 22f, Offset(phone.right - 8f, phone.bottom + 8f))
        }
        Column(
            modifier = Modifier.align(Alignment.BottomCenter).padding(16.dp).fillMaxWidth(),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            if (state.statusShown) {
                Row(
                    modifier = Modifier.background(Cream).padding(horizontal = 12.dp, vertical = 8.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Text(state.ble, color = Ink, fontFamily = Body, fontSize = 12.sp)
                    Text(state.net, color = Ink, fontFamily = Body, fontSize = 12.sp)
                    Text(state.operator, color = Ink, fontFamily = Body, fontSize = 12.sp)
                }
            }
            state.message?.let { note ->
                Text(note, color = Rust, fontFamily = Body, fontSize = 13.sp, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 8.dp))
            }
        }
    }
}

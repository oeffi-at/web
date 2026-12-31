// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Erzeugt aus design/tokens/ mit `pnpm tokens`. Nicht von Hand ändern.

package at.oeffi.app.design

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Immutable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp

val OeffiLightColorScheme = lightColorScheme(
    primary = Color(0xFF14181D),
    onPrimary = Color(0xFFFFFFFF),
    primaryContainer = Color(0xFFEEF2F4),
    onPrimaryContainer = Color(0xFF111820),
    inversePrimary = Color(0xFFF7F9FA),
    secondary = Color(0xFF5F6B75),
    onSecondary = Color(0xFFF7F9FA),
    secondaryContainer = Color(0xFFEEF2F4),
    onSecondaryContainer = Color(0xFF111820),
    tertiary = Color(0xFF086B91),
    onTertiary = Color(0xFFF7F9FA),
    tertiaryContainer = Color(0xFFEEF2F4),
    onTertiaryContainer = Color(0xFF111820),
    error = Color(0xFFC40A2D),
    onError = Color(0xFFF7F9FA),
    errorContainer = Color(0xFFF4EDF0),
    onErrorContainer = Color(0xFF111820),
    background = Color(0xFFF7F9FA),
    onBackground = Color(0xFF111820),
    surface = Color(0xFFF7F9FA),
    onSurface = Color(0xFF111820),
    surfaceVariant = Color(0xFFEEF2F4),
    onSurfaceVariant = Color(0xFF5F6B75),
    surfaceTint = Color(0xFFF7F9FA),
    inverseSurface = Color(0xFF111820),
    inverseOnSurface = Color(0xFFF7F9FA),
    outline = Color(0xFF7A858F),
    outlineVariant = Color(0xFFDCE3E8),
    surfaceBright = Color(0xFFFFFFFF),
    surfaceDim = Color(0xFFF7F9FA),
    surfaceContainerLowest = Color(0xFFF7F9FA),
    surfaceContainerLow = Color(0xFFFFFFFF),
    surfaceContainer = Color(0xFFFFFFFF),
    surfaceContainerHigh = Color(0xFFFFFFFF),
    surfaceContainerHighest = Color(0xFFEEF2F4),
    scrim = Color(0xFF000000),
)

val OeffiDarkColorScheme = darkColorScheme(
    primary = Color(0xFFF4F5F6),
    onPrimary = Color(0xFF111317),
    primaryContainer = Color(0xFF20242A),
    onPrimaryContainer = Color(0xFFF4F5F6),
    inversePrimary = Color(0xFF09090B),
    secondary = Color(0xFFA4ABB3),
    onSecondary = Color(0xFF09090B),
    secondaryContainer = Color(0xFF20242A),
    onSecondaryContainer = Color(0xFFF4F5F6),
    tertiary = Color(0xFF69BDE0),
    onTertiary = Color(0xFF09090B),
    tertiaryContainer = Color(0xFF272C32),
    onTertiaryContainer = Color(0xFFF4F5F6),
    error = Color(0xFFFF5268),
    onError = Color(0xFF09090B),
    errorContainer = Color(0xFF221014),
    onErrorContainer = Color(0xFFF4F5F6),
    background = Color(0xFF09090B),
    onBackground = Color(0xFFF4F5F6),
    surface = Color(0xFF09090B),
    onSurface = Color(0xFFF4F5F6),
    surfaceVariant = Color(0xFF20242A),
    onSurfaceVariant = Color(0xFFA4ABB3),
    surfaceTint = Color(0xFF09090B),
    inverseSurface = Color(0xFFF4F5F6),
    inverseOnSurface = Color(0xFF09090B),
    outline = Color(0xFF717982),
    outlineVariant = Color(0xFF30353C),
    surfaceBright = Color(0xFF1B1F25),
    surfaceDim = Color(0xFF09090B),
    surfaceContainerLowest = Color(0xFF09090B),
    surfaceContainerLow = Color(0xFF1B1F25),
    surfaceContainer = Color(0xFF1B1F25),
    surfaceContainerHigh = Color(0xFF181B20),
    surfaceContainerHighest = Color(0xFF262B32),
    scrim = Color(0xFF000000),
)

/** Farben von öffi.at ohne Rolle in Material 3. */
@Immutable
data class OeffiColors(
    val brand: Color,
    val link: Color,
    val success: Color,
    val successForeground: Color,
    val noticeConstruction: Color,
    val noticeElevator: Color,
    val noticeStopChange: Color,
    val noticePlanned: Color,
)

val OeffiLightColors = OeffiColors(
    brand = Color(0xFFE31B36),
    link = Color(0xFF086B91),
    success = Color(0xFF08804A),
    successForeground = Color(0xFFFFFFFF),
    noticeConstruction = Color(0xFFB45309),
    noticeElevator = Color(0xFF0F766E),
    noticeStopChange = Color(0xFF475569),
    noticePlanned = Color(0xFF1D4ED8),
)

val OeffiDarkColors = OeffiColors(
    brand = Color(0xFFE31B36),
    link = Color(0xFF69BDE0),
    success = Color(0xFF43B581),
    successForeground = Color(0xFF06180F),
    noticeConstruction = Color(0xFFF59E0B),
    noticeElevator = Color(0xFF2DD4BF),
    noticeStopChange = Color(0xFF94A3B8),
    noticePlanned = Color(0xFF60A5FA),
)

/** Linienfarben, in hell und dunkel gleich. */
object OeffiLineColors {
    val u1 = Color(0xFFE3000F)
    val u2 = Color(0xFFA862A4)
    val u3 = Color(0xFFEF7C00)
    val u4 = Color(0xFF319F49)
    val u6 = Color(0xFF9D6830)
    /** Badner Bahn, fehlt im GTFS-Fahrplan der Wiener Linien. */
    val wlb = Color(0xFF595E9B)
    val tram = Color(0xFFC00808)
    val bus = Color(0xFF0A295D)
    /** Schrift auf der Linienfarbe. */
    val text = Color(0xFFFFFFFF)
    /** Schrift auf Nachtbussen (Fläche wie Bus). */
    val nightText = Color(0xFFFFED00)
}

/** Textstile. Die Schrift Inter bringt die App selbst mit. */
@Immutable
class OeffiText(fontFamily: FontFamily) {
    /** Seitentitel. */
    val pageTitle = TextStyle(fontFamily = fontFamily, fontSize = 36.sp, fontWeight = FontWeight(800), lineHeight = 1.1.em, letterSpacing = (-0.025).em)
    /** Große Überschrift. */
    val headingLg = TextStyle(fontFamily = fontFamily, fontSize = 24.sp, fontWeight = FontWeight(800), lineHeight = 1.25.em, letterSpacing = 0.em)
    /** Überschrift eines Bereichs. */
    val heading = TextStyle(fontFamily = fontFamily, fontSize = 20.sp, fontWeight = FontWeight(700), lineHeight = 1.25.em, letterSpacing = 0.em)
    /** Kleine Überschrift, Titelleiste. */
    val headingSm = TextStyle(fontFamily = fontFamily, fontSize = 18.sp, fontWeight = FontWeight(600), lineHeight = 1.5556.em, letterSpacing = 0.em)
    /** Titel einer Meldungskarte. */
    val cardTitle = TextStyle(fontFamily = fontFamily, fontSize = 15.sp, fontWeight = FontWeight(500), lineHeight = 1.375.em, letterSpacing = 0.em)
    /** Hervorgehobene Beschriftung. */
    val label = TextStyle(fontFamily = fontFamily, fontSize = 14.sp, fontWeight = FontWeight(600), lineHeight = 1.4286.em, letterSpacing = 0.em)
    /** Fließtext auf Textseiten. */
    val bodyLg = TextStyle(fontFamily = fontFamily, fontSize = 16.sp, fontWeight = FontWeight(400), lineHeight = 1.5.em, letterSpacing = 0.em)
    /** Text in Listen und Karten. */
    val body = TextStyle(fontFamily = fontFamily, fontSize = 14.sp, fontWeight = FontWeight(400), lineHeight = 1.4286.em, letterSpacing = 0.em)
    /** Zeit, Kontext, Hinweise. */
    val caption = TextStyle(fontFamily = fontFamily, fontSize = 12.sp, fontWeight = FontWeight(400), lineHeight = 1.3333.em, letterSpacing = 0.em)
    /** Button. */
    val button = TextStyle(fontFamily = fontFamily, fontSize = 14.sp, fontWeight = FontWeight(500), lineHeight = 1.4286.em, letterSpacing = 0.em)
    /** Filter-Pille. */
    val pill = TextStyle(fontFamily = fontFamily, fontSize = 12.sp, fontWeight = FontWeight(500), lineHeight = 1.3333.em, letterSpacing = 0.em)
    /** Linien-Badge. */
    val lineBadge = TextStyle(fontFamily = fontFamily, fontSize = 12.sp, fontWeight = FontWeight(700), lineHeight = 1.em, letterSpacing = 0.em)
    /** Abschnittstitel in Großbuchstaben. */
    val sectionLabel = TextStyle(fontFamily = fontFamily, fontSize = 12.sp, fontWeight = FontWeight(700), lineHeight = 1.3333.em, letterSpacing = 0.05.em)
    /** Zeile über dem Seitentitel in Großbuchstaben. */
    val eyebrow = TextStyle(fontFamily = fontFamily, fontSize = 12.sp, fontWeight = FontWeight(600), lineHeight = 1.3333.em, letterSpacing = 0.18.em)
}

fun oeffiTypography(text: OeffiText) = Typography(
    displayLarge = text.pageTitle,
    displayMedium = text.pageTitle,
    displaySmall = text.pageTitle,
    headlineLarge = text.pageTitle,
    headlineMedium = text.headingLg,
    headlineSmall = text.heading,
    titleLarge = text.headingSm,
    titleMedium = text.cardTitle,
    titleSmall = text.label,
    bodyLarge = text.bodyLg,
    bodyMedium = text.body,
    bodySmall = text.caption,
    labelLarge = text.button,
    labelMedium = text.pill,
    labelSmall = text.sectionLabel,
)

/** Abstände, benannt nach ihrer Größe. */
object OeffiSpace {
    val dp2 = 2.dp
    val dp4 = 4.dp
    val dp6 = 6.dp
    val dp8 = 8.dp
    val dp10 = 10.dp
    val dp12 = 12.dp
    val dp14 = 14.dp
    val dp16 = 16.dp
    val dp20 = 20.dp
    val dp24 = 24.dp
    val dp32 = 32.dp
}

object OeffiRadius {
    val sm = 4.32.dp
    val md = 5.76.dp
    val lg = 7.2.dp
    val xl = 10.08.dp
    val xl2 = 12.96.dp
    val xl3 = 15.84.dp
    val xl4 = 18.72.dp
}

val OeffiShapes = Shapes(
    extraSmall = RoundedCornerShape(OeffiRadius.sm),
    small = RoundedCornerShape(OeffiRadius.md),
    medium = RoundedCornerShape(OeffiRadius.xl),
    large = RoundedCornerShape(OeffiRadius.xl2),
    extraLarge = RoundedCornerShape(OeffiRadius.xl4),
)

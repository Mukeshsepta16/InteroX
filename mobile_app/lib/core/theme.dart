import 'package:flutter/material.dart';

class InterioXColors {
  static const Color warmIvory = Color(0xFFF7F4EF);
  static const Color charcoal = Color(0xFF242424);
  static const Color mutedGold = Color(0xFFB89B72);
  static const Color surfaceWhite = Color(0xFFFFFFFF);
  static const Color neutralGrey = Color(0xFF777777);
}

ThemeData buildInterioXTheme() {
  return ThemeData(
    useMaterial3: true,
    scaffoldBackgroundColor: InterioXColors.warmIvory,
    colorScheme: ColorScheme.fromSeed(
      seedColor: InterioXColors.mutedGold,
      primary: InterioXColors.charcoal,
      secondary: InterioXColors.mutedGold,
      surface: InterioXColors.surfaceWhite,
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: InterioXColors.warmIvory,
      foregroundColor: InterioXColors.charcoal,
      elevation: 0,
      centerTitle: false,
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: InterioXColors.charcoal,
        foregroundColor: Colors.white,
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 14),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: InterioXColors.surfaceWhite,
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: BorderSide(color: Colors.black.withValues(alpha: 0.12)),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: BorderSide(color: Colors.black.withValues(alpha: 0.12)),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: const BorderSide(color: InterioXColors.mutedGold, width: 1.5),
      ),
    ),
  );
}

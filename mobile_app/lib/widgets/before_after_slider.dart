import 'package:flutter/material.dart';
import '../core/theme.dart';

class BeforeAfterComparisonSlider extends StatefulWidget {
  final String beforeImageUrl;
  final String afterImageUrl;

  const BeforeAfterComparisonSlider({
    super.key,
    required this.beforeImageUrl,
    required this.afterImageUrl,
  });

  @override
  State<BeforeAfterComparisonSlider> createState() => _BeforeAfterComparisonSliderState();
}

class _BeforeAfterComparisonSliderState extends State<BeforeAfterComparisonSlider> {
  double _dividerFraction = 0.5;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final width = constraints.maxWidth;
        const height = 260.0;

        return GestureDetector(
          onHorizontalDragUpdate: (details) {
            setState(() {
              _dividerFraction = (_dividerFraction + details.delta.dx / width).clamp(0.05, 0.95);
            });
          },
          child: ClipRRect(
            borderRadius: BorderRadius.circular(18),
            child: SizedBox(
              width: width,
              height: height,
              child: Stack(
                children: [
                  // After (AI Redesigned) full background
                  Positioned.fill(
                    child: Image.network(widget.afterImageUrl, fit: BoxFit.cover),
                  ),
                  // Before (Original) clipped to slider position
                  ClipRect(
                    child: Align(
                      alignment: Alignment.centerLeft,
                      widthFactor: _dividerFraction,
                      child: SizedBox(
                        width: width,
                        height: height,
                        child: Image.network(widget.beforeImageUrl, fit: BoxFit.cover),
                      ),
                    ),
                  ),
                  // Vertical Gold Divider Handle
                  Positioned(
                    left: width * _dividerFraction - 1.5,
                    top: 0,
                    bottom: 0,
                    child: Container(width: 3, color: InterioXColors.mutedGold),
                  ),
                  Positioned(
                    left: width * _dividerFraction - 16,
                    top: height / 2 - 16,
                    child: Container(
                      width: 32,
                      height: 32,
                      decoration: const BoxDecoration(
                        color: InterioXColors.charcoal,
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(Icons.compare_arrows, color: InterioXColors.mutedGold, size: 18),
                    ),
                  ),
                  Positioned(
                    top: 12,
                    left: 12,
                    child: _badge('BEFORE'),
                  ),
                  Positioned(
                    top: 12,
                    right: 12,
                    child: _badge('AI REDESIGN'),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _badge(String text) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: InterioXColors.charcoal.withValues(alpha: 0.85),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Text(
        text,
        style: const TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.bold),
      ),
    );
  }
}
